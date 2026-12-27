import { decryptServerKey } from "@/lib/crypto";
import {
  cancelMidtransTransaction,
  fetchMidtransTransactionStatus,
  resolveVerifiedMidtransStatus,
} from "@/lib/midtrans";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { TenantPaymentConfig, Transaction, TransactionStatus } from "@/types/database";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export type CancelPendingResult = {
  status: TransactionStatus;
  cancelled: boolean;
  paidAt: string | null;
};

function amountMatches(grossAmountRaw: string, amountIdr: number): boolean {
  const parsedGross = Number(grossAmountRaw);
  return Number.isFinite(parsedGross) && Math.round(parsedGross) === amountIdr;
}

async function markPaidIfPending(
  admin: AdminClient,
  tx: Transaction,
  providerTxId: string | null,
  raw: Record<string, unknown> | null
): Promise<CancelPendingResult> {
  const paidAt = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    status: "paid",
    paid_at: paidAt,
  };
  if (providerTxId) updatePayload.provider_tx_id = providerTxId;
  if (raw) updatePayload.raw_webhook = raw;

  const { data: updated } = await admin
    .from("transactions")
    .update(updatePayload)
    .eq("id", tx.id)
    .eq("status", "pending")
    .select("status, paid_at")
    .maybeSingle<{ status: TransactionStatus; paid_at: string | null }>();

  if (updated?.status === "paid") {
    return { status: "paid", cancelled: false, paidAt: updated.paid_at };
  }

  const { data: current } = await admin
    .from("transactions")
    .select("status, paid_at")
    .eq("id", tx.id)
    .maybeSingle<{ status: TransactionStatus; paid_at: string | null }>();

  return {
    status: current?.status ?? tx.status,
    cancelled: false,
    paidAt: current?.paid_at ?? tx.paid_at,
  };
}

export async function cancelPendingQrisTransaction(params: {
  admin: AdminClient;
  tx: Transaction;
}): Promise<CancelPendingResult> {
  const { admin, tx } = params;

  if (tx.status === "paid") {
    return { status: "paid", cancelled: false, paidAt: tx.paid_at };
  }
  if (tx.status !== "pending") {
    return { status: tx.status, cancelled: tx.status === "cancelled", paidAt: tx.paid_at };
  }

  const { data: paymentConfig } = await admin
    .from("tenant_payment_configs")
    .select("*")
    .eq("tenant_id", tx.tenant_id)
    .maybeSingle<TenantPaymentConfig>();

  if (!paymentConfig) {
    return { status: "pending", cancelled: false, paidAt: null };
  }

  const serverKey = decryptServerKey(
    paymentConfig.server_key_encrypted,
    paymentConfig.server_key_iv
  );

  const remoteBefore = await fetchMidtransTransactionStatus({
    serverKey,
    environment: paymentConfig.environment,
    orderId: tx.order_id,
  });
  if (remoteBefore) {
    const mapped = resolveVerifiedMidtransStatus({
      statusCode: remoteBefore.statusCode,
      transactionStatus: remoteBefore.transactionStatus,
      fraudStatus: remoteBefore.fraudStatus,
    });
    if (mapped === "paid" && amountMatches(remoteBefore.grossAmountRaw, tx.amount_idr)) {
      return markPaidIfPending(admin, tx, remoteBefore.providerTxId, remoteBefore.raw);
    }
    if (mapped && mapped !== "pending" && mapped !== "paid") {
      const { data: updated } = await admin
        .from("transactions")
        .update({
          status: mapped,
          raw_webhook: remoteBefore.raw,
          ...(remoteBefore.providerTxId
            ? { provider_tx_id: remoteBefore.providerTxId }
            : {}),
        })
        .eq("id", tx.id)
        .eq("status", "pending")
        .select("status, paid_at")
        .maybeSingle<{ status: TransactionStatus; paid_at: string | null }>();
      return {
        status: updated?.status ?? mapped,
        cancelled: (updated?.status ?? mapped) === "cancelled",
        paidAt: updated?.paid_at ?? null,
      };
    }
  }

  const cancelResult = await cancelMidtransTransaction({
    serverKey,
    environment: paymentConfig.environment,
    orderId: tx.order_id,
  });

  const remoteAfter = await fetchMidtransTransactionStatus({
    serverKey,
    environment: paymentConfig.environment,
    orderId: tx.order_id,
  });
  if (remoteAfter) {
    const mapped = resolveVerifiedMidtransStatus({
      statusCode: remoteAfter.statusCode,
      transactionStatus: remoteAfter.transactionStatus,
      fraudStatus: remoteAfter.fraudStatus,
    });
    if (mapped === "paid" && amountMatches(remoteAfter.grossAmountRaw, tx.amount_idr)) {
      return markPaidIfPending(admin, tx, remoteAfter.providerTxId, remoteAfter.raw);
    }
    if (mapped === "cancelled" || mapped === "expired" || mapped === "failed") {
      const { data: updated } = await admin
        .from("transactions")
        .update({
          status: mapped,
          raw_webhook: remoteAfter.raw,
          ...(remoteAfter.providerTxId ? { provider_tx_id: remoteAfter.providerTxId } : {}),
        })
        .eq("id", tx.id)
        .eq("status", "pending")
        .select("status, paid_at")
        .maybeSingle<{ status: TransactionStatus; paid_at: string | null }>();
      return {
        status: updated?.status ?? mapped,
        cancelled: (updated?.status ?? mapped) === "cancelled",
        paidAt: updated?.paid_at ?? null,
      };
    }
  }

  // Only mark cancelled after Midtrans accepts the cancel. A failed cancel must
  // leave the row pending so a later settlement webhook can still unlock payment.
  if (cancelResult.ok && !cancelResult.alreadyFinal) {
    const { data: updated } = await admin
      .from("transactions")
      .update({
        status: "cancelled",
        ...(cancelResult.raw ? { raw_webhook: cancelResult.raw } : {}),
      })
      .eq("id", tx.id)
      .eq("status", "pending")
      .select("status, paid_at")
      .maybeSingle<{ status: TransactionStatus; paid_at: string | null }>();

    if (updated) {
      return {
        status: updated.status,
        cancelled: updated.status === "cancelled",
        paidAt: updated.paid_at,
      };
    }
  }

  const { data: current } = await admin
    .from("transactions")
    .select("status, paid_at")
    .eq("id", tx.id)
    .maybeSingle<{ status: TransactionStatus; paid_at: string | null }>();

  return {
    status: current?.status ?? "pending",
    cancelled: current?.status === "cancelled",
    paidAt: current?.paid_at ?? null,
  };
}

export async function cancelPendingQrisForDevice(params: {
  admin: AdminClient;
  tenantId: string;
  deviceUuid: string;
  transactionType?: Transaction["transaction_type"];
}): Promise<{ paidTx: Transaction | null }> {
  let query = params.admin
    .from("transactions")
    .select("*")
    .eq("tenant_id", params.tenantId)
    .eq("device_id", params.deviceUuid)
    .eq("status", "pending");

  if (params.transactionType) {
    query = query.eq("transaction_type", params.transactionType);
  }

  const { data: pending } = await query.returns<Transaction[]>();
  let paidTx: Transaction | null = null;
  for (const tx of pending ?? []) {
    const result = await cancelPendingQrisTransaction({ admin: params.admin, tx });
    if (result.status === "paid") {
      paidTx = { ...tx, status: "paid", paid_at: result.paidAt };
    }
  }
  return { paidTx };
}
