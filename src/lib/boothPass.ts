export const BOOTH_PASS_TTL_MS = 4 * 60 * 60 * 1000;

export type BoothPassSource = "qris" | "voucher";
export type BoothPassStatus = "active" | "revoked";

export interface BoothPassRecord {
  id: string;
  tenant_id: string;
  device_id: string;
  source: BoothPassSource;
  source_ref: string;
  template_id: string | null;
  status: BoothPassStatus;
  expires_at: string;
}

export function boothPassExpiresAt(now = Date.now(), ttlMs = BOOTH_PASS_TTL_MS): string {
  return new Date(now + ttlMs).toISOString();
}

export function isBoothPassActive(
  pass: Pick<BoothPassRecord, "status" | "expires_at" | "device_id" | "template_id"> | null | undefined,
  params: { deviceUuid: string; templateId?: string | null; now?: number }
): boolean {
  if (!pass) return false;
  if (pass.status !== "active") return false;
  if (pass.device_id !== params.deviceUuid) return false;
  const expiresAt = new Date(pass.expires_at).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt <= (params.now ?? Date.now())) return false;
  if (params.templateId && pass.template_id && pass.template_id !== params.templateId) {
    return false;
  }
  return true;
}

export function canIssueQrisBoothPass(tx: {
  status?: string | null;
  device_id?: string | null;
  transaction_type?: string | null;
} | null, deviceUuid: string): boolean {
  if (!tx) return false;
  if (tx.status !== "paid") return false;
  if (tx.device_id !== deviceUuid) return false;
  if (tx.transaction_type && tx.transaction_type !== "session") return false;
  return true;
}

export function canReuseBoothPass(
  pass: Pick<BoothPassRecord, "status" | "expires_at" | "device_id"> | null | undefined,
  deviceUuid: string,
  now = Date.now()
): "reuse" | "spent" | "missing" {
  if (!pass) return "missing";
  if (pass.device_id !== deviceUuid) return "spent";
  if (pass.status === "revoked") return "spent";
  const expiresAt = new Date(pass.expires_at).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return "spent";
  return "reuse";
}
