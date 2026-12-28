import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatUsageSummary } from "../src/lib/usageLogFormat.ts";

function translator(locale: "en" | "id") {
  const messages = JSON.parse(
    readFileSync(new URL(`../src/locales/${locale}.json`, import.meta.url), "utf8")
  ) as Record<string, unknown>;

  return (key: string, vars?: Record<string, string | number>) => {
    const value = key.split(".").reduce<unknown>((current, part) => {
      if (!current || typeof current !== "object") return undefined;
      return (current as Record<string, unknown>)[part];
    }, messages);
    let text = typeof value === "string" ? value : key;
    if (vars) {
      for (const [name, replacement] of Object.entries(vars)) {
        text = text.replaceAll(`{{${name}}}`, String(replacement));
      }
    }
    return text;
  };
}

test("formatUsageSummary keeps legacy summaries when no summaryKey is stored", () => {
  assert.equal(
    formatUsageSummary(
      { summary: "MacBook terhubung (online)", metadata: {} },
      translator("en")
    ),
    "MacBook terhubung (online)"
  );
});

test("formatUsageSummary localizes recorded session and print activity", () => {
  assert.equal(
    formatUsageSummary(
      {
        summary: "Sesi foto selesai (Cats Day)",
        metadata: {
          summaryKey: "sessionCompleted",
          templateName: "Cats Day",
        },
      },
      translator("en")
    ),
    "Photo session completed (Cats Day)"
  );

  assert.equal(
    formatUsageSummary(
      {
        summary: "Mencetak 1 lembar (total counter: 8)",
        metadata: {
          summaryKey: "print",
          printDelta: 1,
          printCount: 8,
        },
      },
      translator("id")
    ),
    "Mencetak 1 lembar (total counter: 8)"
  );
});

test("formatUsageSummary localizes hardware recovery reasons", () => {
  assert.equal(
    formatUsageSummary(
      {
        summary: "Perangkat pulih",
        metadata: {
          summaryKey: "hardwareRecovered",
          cameraChanged: true,
          cameraStatus: "ready",
          printerChanged: true,
          printerStatus: "ready",
        },
      },
      translator("en")
    ),
    "Device recovered: Camera: ready, Printer: ready"
  );
});
