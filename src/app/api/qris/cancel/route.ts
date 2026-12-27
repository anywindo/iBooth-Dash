import { NextResponse } from "next/server";
import { authenticateKioskDevice } from "@/lib/apiAuth";
import { cancelPendingQrisTransaction } from "@/lib/qrisCancel";
import { checkRateLimit } from "@/lib/rateLimit";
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
      orderId?: unknown;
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
      `qris:cancel:${auth.device.id}`,
      30,
      60_000
    );
    if (!deviceLimit.allowed) {
      return NextResponse.json(
        {
          error: "Terlalu banyak permintaan pembatalan QRIS, coba lagi sebentar lagi.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: { "Retry-After": String(deviceLimit.retryAfterSeconds) },
        }
      );
    }

    const transactionId =
      typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";

    if (!transactionId && !orderId) {
      return NextResponse.json(
        { error: "transactionId atau orderId wajib diisi" },
        { status: 400 }
      );
    }
    if (transactionId && !UUID_REGEX.test(transactionId)) {
      return NextResponse.json(
        { error: "transactionId tidak valid" },
        { status: 400 }
      );
    }

    let query = auth.admin
      .from("transactions")
      .select("*")
      .eq("tenant_id", auth.tenant.id)
      .eq("device_id", auth.device.id);

    if (transactionId) {
      query = query.eq("id", transactionId);
    } else {
      query = query.eq("order_id", orderId);
    }

    const { data: tx, error } = await query.maybeSingle<Transaction>();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!tx) {
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan" },
        { status: 404 }
      );
    }

    const result = await cancelPendingQrisTransaction({
      admin: auth.admin,
      tx,
    });

    return NextResponse.json({
      transactionId: tx.id,
      orderId: tx.order_id,
      status: result.status,
      cancelled: result.cancelled,
      paidAt: result.paidAt,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membatalkan QRIS" },
      { status: 502 }
    );
  }
}
