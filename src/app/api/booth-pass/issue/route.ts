import { NextResponse } from "next/server";
import { authenticateKioskDevice } from "@/lib/apiAuth";
import {
  boothPassExpiresAt,
  canIssueQrisBoothPass,
  canReuseBoothPass,
  type BoothPassRecord,
} from "@/lib/boothPass";
import { checkRateLimit } from "@/lib/rateLimit";
import { recordDeviceUsageLogOnce } from "@/lib/usageLog";
import type { Transaction } from "@/types/database";

export const runtime = "nodejs";
export const preferredRegion = "sin1";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      deviceId?: string;
      tenantId?: string;
      transactionId?: unknown;
      templateId?: unknown;
    };

    const auth = await authenticateKioskDevice(request, body.deviceId, body.tenantId);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error, code: auth.code },
        { status: auth.status }
      );
    }

    const limit = checkRateLimit(`booth-pass:issue:${auth.device.id}`, 30, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan booth pass", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const transactionId =
      typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    if (!UUID_REGEX.test(transactionId)) {
      return NextResponse.json({ error: "transactionId tidak valid" }, { status: 400 });
    }

    const templateId =
      typeof body.templateId === "string" && body.templateId.trim()
        ? body.templateId.trim().slice(0, 128)
        : null;

    const { data: tx, error: txErr } = await auth.admin
      .from("transactions")
      .select("*")
      .eq("id", transactionId)
      .eq("tenant_id", auth.tenant.id)
      .maybeSingle<Transaction>();

    if (txErr) {
      return NextResponse.json({ error: txErr.message }, { status: 500 });
    }
    if (!canIssueQrisBoothPass(tx, auth.device.id)) {
      return NextResponse.json(
        { error: "Pembayaran sesi belum terkonfirmasi untuk perangkat ini" },
        { status: 403 }
      );
    }

    const { data: existing, error: existingErr } = await auth.admin
      .from("kiosk_booth_passes")
      .select("*")
      .eq("source", "qris")
      .eq("source_ref", transactionId)
      .maybeSingle<BoothPassRecord>();

    if (existingErr) {
      return NextResponse.json({ error: existingErr.message }, { status: 500 });
    }

    const reuse = canReuseBoothPass(existing, auth.device.id);
    if (reuse === "reuse" && existing) {
      return NextResponse.json({
        passId: existing.id,
        expiresAt: existing.expires_at,
        templateId: existing.template_id,
        source: existing.source,
      });
    }
    if (reuse === "spent") {
      return NextResponse.json(
        { error: "Pembayaran ini sudah dipakai untuk sesi sebelumnya" },
        { status: 409 }
      );
    }

    const expiresAt = boothPassExpiresAt();
    const { data: created, error: insertErr } = await auth.admin
      .from("kiosk_booth_passes")
      .insert({
        tenant_id: auth.tenant.id,
        device_id: auth.device.id,
        source: "qris",
        source_ref: transactionId,
        template_id: templateId,
        status: "active",
        expires_at: expiresAt,
      })
      .select("*")
      .maybeSingle<BoothPassRecord>();

    if (insertErr || !created) {
      const { data: raced } = await auth.admin
        .from("kiosk_booth_passes")
        .select("*")
        .eq("source", "qris")
        .eq("source_ref", transactionId)
        .maybeSingle<BoothPassRecord>();
      if (canReuseBoothPass(raced, auth.device.id) === "reuse" && raced) {
        return NextResponse.json({
          passId: raced.id,
          expiresAt: raced.expires_at,
          templateId: raced.template_id,
          source: raced.source,
        });
      }
      return NextResponse.json(
        { error: insertErr?.message || "Gagal menerbitkan booth pass" },
        { status: 500 }
      );
    }

    await recordDeviceUsageLogOnce(
      {
        tenantId: auth.tenant.id,
        deviceId: auth.device.id,
        eventType: "session",
        summary: `${auth.device.device_name} memulai sesi foto`,
        metadata: {
          summaryKey: "sessionStarted",
          deviceName: auth.device.device_name,
          boothPassId: created.id,
          source: created.source,
          transactionId,
        },
      },
      { boothPassId: created.id }
    );

    return NextResponse.json({
      passId: created.id,
      expiresAt: created.expires_at,
      templateId: created.template_id,
      source: created.source,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
