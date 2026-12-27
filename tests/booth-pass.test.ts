import test from "node:test";
import assert from "node:assert/strict";
import {
  canIssueQrisBoothPass,
  canReuseBoothPass,
  isBoothPassActive,
} from "../src/lib/boothPass.ts";

const deviceUuid = "device-1";
const future = new Date(Date.now() + 60_000).toISOString();
const past = new Date(Date.now() - 60_000).toISOString();

test("QRIS booth pass can be issued only for a paid session on the same device", () => {
  assert.equal(
    canIssueQrisBoothPass(
      { status: "paid", device_id: deviceUuid, transaction_type: "session" },
      deviceUuid
    ),
    true
  );
  assert.equal(
    canIssueQrisBoothPass(
      { status: "pending", device_id: deviceUuid, transaction_type: "session" },
      deviceUuid
    ),
    false
  );
  assert.equal(
    canIssueQrisBoothPass(
      { status: "paid", device_id: "other", transaction_type: "session" },
      deviceUuid
    ),
    false
  );
  assert.equal(
    canIssueQrisBoothPass(
      { status: "paid", device_id: deviceUuid, transaction_type: "reprint" },
      deviceUuid
    ),
    false
  );
});

test("revoked or expired booth passes cannot be reused for another session", () => {
  assert.equal(
    canReuseBoothPass(
      { status: "active", expires_at: future, device_id: deviceUuid },
      deviceUuid
    ),
    "reuse"
  );
  assert.equal(
    canReuseBoothPass(
      { status: "revoked", expires_at: future, device_id: deviceUuid },
      deviceUuid
    ),
    "spent"
  );
  assert.equal(
    canReuseBoothPass(
      { status: "active", expires_at: past, device_id: deviceUuid },
      deviceUuid
    ),
    "spent"
  );
});

test("booth pass verification rejects another device or template", () => {
  const pass = {
    status: "active" as const,
    expires_at: future,
    device_id: deviceUuid,
    template_id: "strip-a",
  };
  assert.equal(isBoothPassActive(pass, { deviceUuid, templateId: "strip-a" }), true);
  assert.equal(isBoothPassActive(pass, { deviceUuid: "other", templateId: "strip-a" }), false);
  assert.equal(isBoothPassActive(pass, { deviceUuid, templateId: "strip-b" }), false);
});
