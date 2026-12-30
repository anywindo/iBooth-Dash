import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    reactStrictMode: true,
    async headers() {
      return [
        {
          source: "/auth/desktop-verify",
          headers: [
            { key: "X-Frame-Options", value: "DENY" },
            { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
            { key: "Referrer-Policy", value: "no-referrer" },
          ],
        },
      ];
    },
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    webpack: (config) => {
      config.externals = [...(config.externals || []), { canvas: "canvas" }];
      return config;
    },
  };
}
