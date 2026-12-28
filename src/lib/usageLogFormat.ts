type Translate = (
  key: string,
  vars?: Record<string, string | number>
) => string;

function asRecord(
  metadata: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  return metadata && typeof metadata === "object" ? metadata : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function formatHardwareReasons(
  metadata: Record<string, unknown> | null | undefined,
  t: Translate
): string {
  const m = asRecord(metadata);
  const reasons: string[] = [];
  const cameraStatus = asString(m.cameraStatus);
  const printerStatus = asString(m.printerStatus);
  const diskFreeMb = asNumber(m.diskFreeMb);

  if (m.cameraChanged === true && cameraStatus) {
    reasons.push(t("logs.reasonCamera", { status: cameraStatus }));
  }
  if (m.printerChanged === true && printerStatus) {
    reasons.push(t("logs.reasonPrinter", { status: printerStatus }));
  }
  if (m.diskChanged === true && diskFreeMb != null) {
    reasons.push(t("logs.reasonDisk", { value: diskFreeMb }));
  }

  return reasons.join(", ");
}

export function formatUsageSummary(
  log: {
    summary: string;
    metadata?: Record<string, unknown> | null;
  },
  t: Translate
): string {
  const metadata = asRecord(log.metadata);
  const summaryKey = asString(metadata.summaryKey);
  if (!summaryKey) return log.summary;

  const device = asString(metadata.deviceName) ?? t("logs.kioskFallback");
  const printDelta = asNumber(metadata.printDelta) ?? 1;
  const printCount = asNumber(metadata.printCount) ?? 0;
  const paperCapacity = asNumber(metadata.paperCapacity) ?? 0;
  const paperRemaining = asNumber(metadata.paperRemaining);
  const template =
    asString(metadata.templateName) ?? t("logs.unknownTemplate");
  const orderId = asString(metadata.orderId) ?? "-";
  const voucherCode = asString(metadata.voucherCode) ?? "-";

  switch (summaryKey) {
    case "online":
      return t("logs.summaryOnline", { device });
    case "offline":
      return t("logs.summaryOffline", { device });
    case "print":
      return t("logs.summaryPrint", { count: printDelta, total: printCount });
    case "paperCounter":
      return t("logs.summaryPaperCounter", {
        printCount,
        paperCapacity,
      });
    case "heartbeat":
      return paperRemaining == null
        ? t("logs.summaryHeartbeat", { prints: printCount })
        : t("logs.summaryHeartbeatPaper", {
            prints: printCount,
            paper: paperRemaining,
          });
    case "hardwareAlert":
      return t("logs.summaryHardwareAlert", {
        reasons: formatHardwareReasons(metadata, t) || log.summary,
      });
    case "hardwareRecovered":
      return t("logs.summaryHardwareRecovered", {
        reasons: formatHardwareReasons(metadata, t) || log.summary,
      });
    case "modeEvent":
      return t("logs.summaryModeEvent", { device });
    case "modePaid":
      return t("logs.summaryModePaid", { device });
    case "maintenanceOn":
      return t("logs.summaryMaintenanceOn", { device });
    case "maintenanceOff":
      return t("logs.summaryMaintenanceOff", { device });
    case "sessionCompleted":
      return t("logs.summarySessionCompleted", { template });
    case "sessionPaid":
      return t("logs.summarySessionPaid", { orderId });
    case "reprintPaid":
      return t("logs.summaryReprintPaid", { orderId });
    case "voucherRedeemed":
      return t("logs.summaryVoucherRedeemed", { code: voucherCode });
    case "sessionStarted":
      return t("logs.summarySessionStarted", { device });
    default:
      return log.summary;
  }
}
