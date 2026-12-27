import { NextResponse } from "next/server";
import { authenticateKioskDevice } from "@/lib/apiAuth";
import { isBoothPassActive, type BoothPassRecord } from "@/lib/boothPass";
import { checkRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const preferredRegion = "sin1";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      deviceId?: string;
      tenantId?: string;
      passId?: unknown;
      templateId?: unknown;
    };

    const auth = await authenticateKioskDevice(request, body.deviceId, body.tenantId);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error, code: auth.code },
        { status: auth.status }
      );
    }

    const limit = checkRateLimit(`booth-pass:verify:${auth.device.id}`, 60, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak pemeriksaan booth pass", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const passId = typeof body.passId === "string" ? body.passId.trim() : "";
    if (!UUID_REGEX.test(passId)) {
      return NextResponse.json({ error: "passId tidak valid" }, { status: 400 });
    }

    const templateId =
      typeof body.templateId === "string" && body.templateId.trim()
        ? body.templateId.trim()
        : null;

    const { data: pass, error } = await auth.admin
      .from("kiosk_booth_passes")
      .select("*")
      .eq("id", passId)
      .eq("tenant_id", auth.tenant.id)
      .maybeSingle<BoothPassRecord>();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const valid = isBoothPassActive(pass, {
      deviceUuid: auth.device.id,
      templateId,
    });

    return NextResponse.json({
      valid,
      passId: pass?.id ?? null,
      expiresAt: pass?.expires_at ?? null,
      templateId: pass?.template_id ?? null,
      source: pass?.source ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
