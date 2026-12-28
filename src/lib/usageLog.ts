import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DeviceUsageEventType, Transaction } from "@/types/database";

export interface UsageLogEntry {
  tenantId: string;
  deviceId: string;
  eventType: DeviceUsageEventType;
  summary: string;
  metadata?: Record<string, unknown>;
}

/**
 * Safely insert machine usage log entries without ever failing the caller request.
 */
export async function recordDeviceUsageLogs(
  entries: UsageLogEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("device_usage_logs").insert(
      entries.map((entry) => ({
        tenant_id: entry.tenantId,
        device_id: entry.deviceId,
        event_type: entry.eventType,
        summary: entry.summary.slice(0, 240),
        metadata: entry.metadata ?? {},
      }))
    );
  } catch {
    // Non-fatal: logging should never break device heartbeats or API mutations.
  }
}

export async function recordDeviceUsageLog(
  entry: UsageLogEntry
): Promise<void> {
  return recordDeviceUsageLogs([entry]);
}

/**
 * Insert a usage log only when no existing row already has the same metadata match.
 * Used for session/payment events that can be reported by more than one code path.
 */
export async function recordDeviceUsageLogOnce(
  entry: UsageLogEntry,
  match: Record<string, unknown>
): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    const { data: existing } = await admin
      .from("device_usage_logs")
      .select("id")
      .eq("device_id", entry.deviceId)
      .eq("event_type", entry.eventType)
      .contains("metadata", match)
      .limit(1)
      .maybeSingle();

    if (existing) return;
    await recordDeviceUsageLog(entry);
  } catch {
    // Non-fatal: logging should never break the caller request.
  }
}

export async function recordPaidTransactionUsage(
  tx: Pick<
    Transaction,
    "id" | "tenant_id" | "device_id" | "order_id" | "transaction_type" | "amount_idr"
  >
): Promise<void> {
  if (!tx.device_id) return;

  const isReprint = tx.transaction_type === "reprint";
  await recordDeviceUsageLogOnce(
    {
      tenantId: tx.tenant_id,
      deviceId: tx.device_id,
      eventType: "session",
      summary: isReprint
        ? `Cetak ulang dibayar (${tx.order_id})`
        : `Sesi foto dibayar (${tx.order_id})`,
      metadata: {
        summaryKey: isReprint ? "reprintPaid" : "sessionPaid",
        transactionId: tx.id,
        orderId: tx.order_id,
        transactionType: tx.transaction_type,
        amountIdr: tx.amount_idr,
      },
    },
    { transactionId: tx.id }
  );
}

export async function recordCompletedSessionUsage(params: {
  tenantId: string;
  deviceId: string | null;
  sessionId: string;
  templateName: string;
}): Promise<void> {
  if (!params.deviceId) return;

  await recordDeviceUsageLogOnce(
    {
      tenantId: params.tenantId,
      deviceId: params.deviceId,
      eventType: "session",
      summary: `Sesi foto selesai (${params.templateName})`,
      metadata: {
        summaryKey: "sessionCompleted",
        sessionId: params.sessionId,
        templateName: params.templateName,
      },
    },
    { sessionId: params.sessionId, summaryKey: "sessionCompleted" }
  );
}
