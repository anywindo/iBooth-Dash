import { NextResponse } from "next/server";
import { authenticateKioskDevice } from "@/lib/apiAuth";
import { decryptServerKey } from "@/lib/crypto";
import { resolveEffectiveMaintenance } from "@/lib/deviceSchedule";
import {
  cancelMidtransTransaction,
  chargeMidtransQris,
  generateOrderId,
} from "@/lib/midtrans";
import { resolveQrisChargeAmount } from "@/lib/pricing";
import { cancelPendingQrisForDevice } from "@/lib/qrisCancel";
import { checkRateLimit, checkSharedRateLimit } from "@/lib/rateLimit";
import { evaluateVoucher, normalizeVoucherCode } from "@/lib/vouchers";
import type {
  TenantPaymentConfig,
  Transaction,
  TransactionType,
  Voucher,
} from "@/types/database";

export const runtime = "nodejs";
export const preferredRegion = "sin1";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      deviceId?: string;
      tenantId?: string;
      transactionType?: unknown;
      voucherCode?: string;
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

    const deviceLimit = checkRateLimit(
      `qris:create:${auth.device.id}`,
      20,
      60_000
    );
    if (!deviceLimit.allowed) {
      return NextResponse.json(
        {
          error: "Terlalu banyak permintaan QRIS, coba lagi sebentar lagi.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: { "Retry-After": String(deviceLimit.retryAfterSeconds) },
        }
      );
    }

    if (auth.device.license_status !== "active") {
      return NextResponse.json(
        {
          error: `Lisensi perangkat berstatus ${auth.device.license_status}`,
          code: "LICENSE_INACTIVE",
          licenseStatus: auth.device.license_status,
        },
        { status: 403 }
      );
    }

    const effectiveMaintenance = resolveEffectiveMaintenance({
      maintenanceMode: auth.device.maintenance_mode,
      maintenanceMessage: auth.device.maintenance_message,
      operatingHoursEnabled: auth.device.operating_hours_enabled,
      openTime: auth.device.open_time,
      closeTime: auth.device.close_time,
    });

    if (effectiveMaintenance.effectiveMaintenanceMode) {
      return NextResponse.json(
        {
          error:
            effectiveMaintenance.effectiveMaintenanceMessage ||
            "Mesin sedang dalam mode maintenance",
          code: "MAINTENANCE_MODE",
        },
        { status: 423 }
      );
    }

    const { data: paymentConfig, error: cfgErr } = await auth.admin
      .from("tenant_payment_configs")
      .select("*")
      .eq("tenant_id", auth.tenant.id)
      .maybeSingle<TenantPaymentConfig>();

    if (cfgErr) {
      return NextResponse.json({ error: cfgErr.message }, { status: 500 });
    }

    if (!paymentConfig || !paymentConfig.is_enabled) {
      return NextResponse.json(
        {
          error: "Pembayaran QRIS Midtrans belum diaktifkan oleh pemilik tenant",
          code: "PAYMENT_NOT_CONFIGURED",
        },
        { status: 400 }
      );
    }

    const serverKey = decryptServerKey(
      paymentConfig.server_key_encrypted,
      paymentConfig.server_key_iv
    );

    let transactionType: TransactionType = "session";
    if (body.transactionType !== undefined) {
      if (
        body.transactionType !== "session" &&
        body.transactionType !== "reprint"
      ) {
        return NextResponse.json(
          { error: "transactionType tidak valid" },
          { status: 400 }
        );
      }
      transactionType = body.transactionType;
    }

    const pricing = resolveQrisChargeAmount({
      transactionType,
      defaultPriceIdr: auth.tenant.default_price_idr,
      tenantReprintPriceIdr: auth.tenant.reprint_price_idr,
      devicePriceOverrideIdr: auth.device.price_override_idr,
      deviceReprintPriceOverrideIdr: auth.device.reprint_price_override_idr,
    });
    if (!pricing.ok) {
      return NextResponse.json({ error: pricing.error }, { status: 400 });
    }
    let amountIdr = pricing.amountIdr;

    // A new charge replaces any abandoned QR for this device so the old code cannot still be paid.
    const replaced = await cancelPendingQrisForDevice({
      admin: auth.admin,
      tenantId: auth.tenant.id,
      deviceUuid: auth.device.id,
      transactionType,
    });
    if (replaced.paidTx) {
      return NextResponse.json(
        {
          transactionId: replaced.paidTx.id,
          orderId: replaced.paidTx.order_id,
          amountIdr: replaced.paidTx.amount_idr,
          qrString: replaced.paidTx.qr_string,
          qrImageUrl: null,
          expiresAt: replaced.paidTx.expires_at,
          merchantName: auth.tenant.merchant_name,
          transactionType: replaced.paidTx.transaction_type,
          status: "paid",
        },
        { status: 200 }
      );
    }

    let appliedVoucher: Voucher | null = null;
    if (
      transactionType === "session" &&
      typeof body.voucherCode === "string" &&
      body.voucherCode.trim()
    ) {
      const [deviceRate, tenantRate] = await Promise.all([
        checkSharedRateLimit(`voucher:device:${auth.device.id}`, 10, 60_000),
        checkSharedRateLimit(`voucher:tenant:${auth.tenant.id}`, 60, 60_000),
      ]);
      const voucherRate = !deviceRate.allowed ? deviceRate : tenantRate;
      if (!voucherRate.allowed) {
        return NextResponse.json(
          {
            error: "Terlalu banyak percobaan kode voucher, coba lagi sebentar.",
            code: "RATE_LIMITED",
          },
          {
            status: 429,
            headers: { "Retry-After": String(voucherRate.retryAfterSeconds) },
          }
        );
      }

      const normalizedCode = normalizeVoucherCode(body.voucherCode);
      const { data: voucher } = await auth.admin
        .from("vouchers")
        .select("*")
        .eq("tenant_id", auth.tenant.id)
        .eq("code", normalizedCode)
        .maybeSingle<Voucher>();

      if (!voucher) {
        return NextResponse.json(
          { error: "Kode voucher tidak ditemukan" },
          { status: 404 }
        );
      }

      const evaluation = evaluateVoucher({
        voucher,
        baseAmountIdr: amountIdr,
        deviceUuid: auth.device.id,
      });
      if (!evaluation.ok) {
        return NextResponse.json({ error: evaluation.error }, { status: 400 });
      }
      if (evaluation.isFree) {
        return NextResponse.json(
          {
            error:
              "Voucher gratis tidak memerlukan QRIS; gunakan endpoint redeem",
            code: "VOUCHER_IS_FREE",
          },
          { status: 400 }
        );
      }

      // Usage is counted when the payment is paid, so unpaid QRs must still reserve quota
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

      amountIdr = evaluation.finalAmountIdr;
      appliedVoucher = voucher;
    }

    const orderId = generateOrderId(auth.tenant.id);
    const isReprint = transactionType === "reprint";
    const reservedExpiresAt = new Date(
      Date.now() + auth.tenant.qris_expiry_seconds * 1000
    ).toISOString();

    let reservedTx: Transaction | null = null;
    if (appliedVoucher) {
      const { data: reserved, error: reserveErr } = await auth.admin.rpc(
        "create_pending_voucher_transaction",
        {
          p_tenant_id: auth.tenant.id,
          p_device_id: auth.device.id,
          p_order_id: orderId,
          p_amount_idr: amountIdr,
          p_expires_at: reservedExpiresAt,
          p_voucher_id: appliedVoucher.id,
          p_transaction_type: transactionType,
        }
      );
      if (reserveErr || !reserved) {
        const message = reserveErr?.message || "";
        if (message.includes("VOUCHER_RESERVED")) {
          return NextResponse.json(
            {
              error:
                "Kuota voucher sedang dipakai transaksi lain yang belum selesai, coba lagi sebentar.",
              code: "VOUCHER_RESERVED",
            },
            { status: 409 }
          );
        }
        if (
          message.includes("VOUCHER_INACTIVE") ||
          message.includes("VOUCHER_EXPIRED") ||
          message.includes("VOUCHER_DEVICE_MISMATCH") ||
          message.includes("VOUCHER_NOT_FOUND")
        ) {
          return NextResponse.json(
            { error: "Kode voucher tidak dapat digunakan" },
            { status: 400 }
          );
        }
        return NextResponse.json(
          { error: reserveErr?.message || "Gagal menahan kuota voucher" },
          { status: 500 }
        );
      }
      reservedTx = (Array.isArray(reserved) ? reserved[0] : reserved) as Transaction;
    }

    let charge;
    try {
      charge = await chargeMidtransQris({
        serverKey,
        environment: paymentConfig.environment,
        orderId,
        amountIdr,
        expirySeconds: auth.tenant.qris_expiry_seconds,
        merchantName: auth.tenant.merchant_name,
        itemId: isReprint ? "photobooth-reprint" : "photobooth-session",
        itemName: isReprint
          ? `Cetak Ulang Photobooth (${auth.tenant.merchant_name.slice(0, 23)})`
          : undefined,
      });
    } catch (chargeErr) {
      if (reservedTx) {
        await auth.admin
          .from("transactions")
          .update({ status: "failed" })
          .eq("id", reservedTx.id)
          .eq("status", "pending");
      }
      throw chargeErr;
    }

    let tx: Transaction | null = null;
    if (reservedTx) {
      const { data: updatedTx, error: updateErr } = await auth.admin
        .from("transactions")
        .update({
          provider_tx_id: charge.providerTxId,
          qr_string: charge.qrString,
          expires_at: charge.expiresAt,
        })
        .eq("id", reservedTx.id)
        .eq("status", "pending")
        .select("*")
        .maybeSingle<Transaction>();
      if (updateErr || !updatedTx) {
        await cancelMidtransTransaction({
          serverKey,
          environment: paymentConfig.environment,
          orderId,
        }).catch(() => null);
        await auth.admin
          .from("transactions")
          .update({ status: "failed" })
          .eq("id", reservedTx.id)
          .eq("status", "pending");
        return NextResponse.json(
          { error: updateErr?.message || "Gagal menyimpan transaksi QRIS" },
          { status: 500 }
        );
      }
      tx = updatedTx;
    } else {
      const { data: insertedTx, error: txErr } = await auth.admin
        .from("transactions")
        .insert({
          tenant_id: auth.tenant.id,
          device_id: auth.device.id,
          order_id: charge.orderId,
          provider: "midtrans",
          transaction_type: transactionType,
          provider_tx_id: charge.providerTxId,
          amount_idr: amountIdr,
          qr_string: charge.qrString,
          status: "pending",
          expires_at: charge.expiresAt,
        })
        .select("*")
        .single<Transaction>();

      if (txErr || !insertedTx) {
        return NextResponse.json(
          { error: txErr?.message || "Gagal menyimpan transaksi QRIS" },
          { status: 500 }
        );
      }
      tx = insertedTx;
    }

    return NextResponse.json(
      {
        transactionId: tx.id,
        orderId: tx.order_id,
        amountIdr: tx.amount_idr,
        qrString: tx.qr_string,
        qrImageUrl: charge.qrImageUrl,
        expiresAt: tx.expires_at,
        merchantName: auth.tenant.merchant_name,
        transactionType: tx.transaction_type,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create QRIS" },
      { status: 502 }
    );
  }
}
