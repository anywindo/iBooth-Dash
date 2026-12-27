import type { TransactionType } from "@/types/database";

export type PricingResolution =
  | { ok: true; amountIdr: number }
  | { ok: false; error: string };

function isConfiguredPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1000;
}

export function resolveSessionPriceIdr(params: {
  defaultPriceIdr: number;
  devicePriceOverrideIdr?: number | null;
}): number {
  if (isConfiguredPrice(params.devicePriceOverrideIdr)) {
    return params.devicePriceOverrideIdr;
  }
  return params.defaultPriceIdr;
}

export function resolveReprintPriceIdr(params: {
  defaultPriceIdr: number;
  tenantReprintPriceIdr?: number | null;
  devicePriceOverrideIdr?: number | null;
  deviceReprintPriceOverrideIdr?: number | null;
}): number {
  if (isConfiguredPrice(params.deviceReprintPriceOverrideIdr)) {
    return params.deviceReprintPriceOverrideIdr;
  }
  if (isConfiguredPrice(params.tenantReprintPriceIdr)) {
    return params.tenantReprintPriceIdr;
  }
  // Unset reprint prices fall back to the server-owned session price.
  // Client-supplied amounts are never used.
  return resolveSessionPriceIdr(params);
}

export function resolveQrisChargeAmount(params: {
  transactionType: TransactionType;
  defaultPriceIdr: number;
  tenantReprintPriceIdr?: number | null;
  devicePriceOverrideIdr?: number | null;
  deviceReprintPriceOverrideIdr?: number | null;
}): PricingResolution {
  if (params.transactionType === "session") {
    return { ok: true, amountIdr: resolveSessionPriceIdr(params) };
  }

  const amountIdr = resolveReprintPriceIdr(params);
  if (!Number.isInteger(amountIdr) || amountIdr < 1000) {
    return { ok: false, error: "Harga cetak ulang belum dikonfigurasi" };
  }

  return { ok: true, amountIdr };
}
