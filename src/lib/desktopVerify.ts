export interface DesktopVerifyRequest {
  port: number;
  state: string;
}

/** Validates the loopback port and state sent by the desktop app. */
export function parseDesktopVerifyRequest(
  port: unknown,
  state: unknown
): DesktopVerifyRequest | null {
  if (typeof port !== "string" || typeof state !== "string") return null;
  if (!/^\d{4,5}$/.test(port) || !/^[a-f0-9]{32,128}$/.test(state)) return null;
  const portNumber = Number(port);
  if (portNumber < 1024 || portNumber > 65535) return null;
  return { port: portNumber, state };
}

/** The token only ever goes back to a listener on the user's own machine. */
export function buildDesktopCallbackUrl(
  request: DesktopVerifyRequest,
  token: string
): string {
  const params = new URLSearchParams({ state: request.state, token });
  return `http://127.0.0.1:${request.port}/callback?${params.toString()}`;
}
