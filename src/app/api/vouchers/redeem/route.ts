import { NextResponse } from "next/server";
import { authenticateKioskDevice } from "@/lib/apiAuth";
import { checkSharedRateLimit } from "@/lib/rateLimit";
import { boothPassExpiresAt, type BoothPassRecord } from "@/lib/boothPass";
import { recordDeviceUsageLogOnce } from "@/lib/usageLog";
import { evaluateVoucher, normalizeVoucherCode } from "@/lib/vouchers";
import type { Voucher } from "@/types/database";

export const runtime = "nodejs";
export const preferredRegion = "sin1";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      deviceId?: string;
      tenantId?: string;
      code?: string;
      dryRun?: boolean;
    };

    const auth = await authenticateKioskDevice(
      request,
      body.deviceId,
      body.tenantId
    );
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error, code: auth.code },
        { status: auth.status }
      );
    }

    const [deviceRate, tenantRate] = await Promise.all([
      checkSharedRateLimit(`voucher:device:${auth.device.id}`, 10, 60_000),
      checkSharedRateLimit(`voucher:tenant:${auth.tenant.id}`, 60, 60_000),
    ]);
    const rate = !deviceRate.allowed ? deviceRate : tenantRate;
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Terlalu banyak percobaan kode voucher, coba lagi sebentar.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const code =
      typeof body.code === "string" ? normalizeVoucherCode(body.code) : "";
    if (!code) {
      return NextResponse.json(
        { error: "Masukkan kode voucher" },
        { status: 400 }
      );
    }

    const { data: voucher, error: vErr } = await auth.admin
      .from("vouchers")
      .select("*")
      .eq("tenant_id", auth.tenant.id)
      .eq("code", code)
      .maybeSingle<Voucher>();

    if (vErr) {
      return NextResponse.json({ error: vErr.message }, { status: 500 });
    }
    if (!voucher) {
      return NextResponse.json(
        { error: "Kode voucher tidak ditemukan" },
        { status: 404 }
      );
    }

    const baseAmountIdr =
      auth.device.price_override_idr ?? auth.tenant.default_price_idr;
    const evaluation = evaluateVoucher({
      voucher,
      baseAmountIdr,
      deviceUuid: auth.device.id,
    });

    if (!evaluation.ok) {
      return NextResponse.json({ error: evaluation.error }, { status: 400 });
    }

    const { count: pendingWithVoucher, error: pendingErr } = await auth.admin
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("voucher_id", voucher.id)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString());
    if (pendingErr) {
      return NextResponse.json({ error: pendingErr.message }, { status: 500 });
    }
    if (voucher.used_count + (pendingWithVoucher ?? 0) >= voucher.max_uses) {
      return NextResponse.json(
        {
          error:
            "Kuota voucher sedang dipakai transaksi lain yang belum selesai, coba lagi sebentar.",
          code: "VOUCHER_RESERVED",
        },
        { status: 409 }
      );
    }

    const dryRun = Boolean(body.dryRun);
    let issuedBoothPassId: string | null = null;
    let issuedBoothPassExpiresAt: string | null = null;
    if (!dryRun) {
      const nextUsedCount = voucher.used_count + 1;
      const { data: updated, error: updateErr } = await auth.admin
        .from("vouchers")
        .update({ used_count: nextUsedCount })
        .eq("id", voucher.id)
        .eq("is_active", true)
        .eq("used_count", voucher.used_count)
        .lt("used_count", voucher.max_uses)
        .select("id")
        .maybeSingle();

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 });
      }
      if (!updated) {
        return NextResponse.json(
          { error: "Voucher baru saja digunakan, silakan coba lagi" },
          { status: 409 }
        );
      }

      if (evaluation.isFree) {
        const expiresAt = boothPassExpiresAt();
        const { data: pass, error: passErr } = await auth.admin
          .from("kiosk_booth_passes")
          .insert({
            tenant_id: auth.tenant.id,
            device_id: auth.device.id,
            source: "voucher",
            source_ref: `${voucher.id}:${nextUsedCount}`,
            template_id: null,
            status: "active",
            expires_at: expiresAt,
          })
          .select("id, expires_at")
          .maybeSingle<Pick<BoothPassRecord, "id" | "expires_at">>();

        if (passErr || !pass) {
          return NextResponse.json(
            { error: passErr?.message || "Gagal menerbitkan booth pass voucher" },
            { status: 500 }
          );
        }
        issuedBoothPassId = pass.id;
        issuedBoothPassExpiresAt = pass.expires_at;
      }

      await recordDeviceUsageLogOnce(
        {
          tenantId: auth.tenant.id,
          deviceId: auth.device.id,
          eventType: "session",
          summary: `Voucher ${voucher.code} digunakan`,
          metadata: {
            summaryKey: "voucherRedeemed",
            voucherId: voucher.id,
            voucherCode: voucher.code,
            usedCount: nextUsedCount,
            isFree: evaluation.isFree,
          },
        },
        { voucherId: voucher.id, usedCount: nextUsedCount }
      );
    }

    return NextResponse.json({
      valid: true,
      redeemed: !dryRun,
      code: voucher.code,
      discountType: voucher.discount_type,
      discountValue: voucher.discount_value,
      baseAmountIdr,
      discountIdr: evaluation.discountIdr,
      finalAmountIdr: evaluation.finalAmountIdr,
      isFree: evaluation.isFree,
      boothPassId: issuedBoothPassId,
      boothPassExpiresAt: issuedBoothPassExpiresAt,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Gagal memvalidasi voucher",
      },
      { status: 500 }
    );
  }
}
