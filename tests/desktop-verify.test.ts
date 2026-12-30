import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDesktopCallbackUrl,
  parseDesktopVerifyRequest,
} from "../src/lib/desktopVerify.ts";

const state = "a".repeat(48);

test("desktop verify accepts a valid loopback port and state", () => {
  assert.deepEqual(parseDesktopVerifyRequest("51234", state), { port: 51234, state });
});

test("desktop verify rejects malformed or out-of-range input", () => {
  for (const port of [undefined, "", "80", "1000", "70000", "5000/x", "evil.com:5000", ["5000"]]) {
    assert.equal(parseDesktopVerifyRequest(port, state), null);
  }
  for (const bad of [undefined, "abc", "Z".repeat(48), ["a"]]) {
    assert.equal(parseDesktopVerifyRequest("5000", bad), null);
  }
});

test("desktop verify callback stays on loopback and encodes the token", () => {
  const url = new URL(buildDesktopCallbackUrl({ port: 51234, state }, "tok en&x=1"));
  assert.equal(url.origin, "http://127.0.0.1:51234");
  assert.equal(url.pathname, "/callback");
  assert.equal(url.searchParams.get("token"), "tok en&x=1");
  assert.equal(url.searchParams.get("x"), null);
});
