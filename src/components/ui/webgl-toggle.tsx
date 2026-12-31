"use client";

import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassButtonGroupItem } from "@/components/liquid-glass/glass-button-group";
import * as React from "react";
import { Droplets } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "ibooth_dash_webgl2";

export function WebGLToggle({
  className,
  grouped = false,
}: {
  className?: string;
  /** Renders as an item of the GlassButtonGroup around it. */
  grouped?: boolean;
}) {
  const [enabled, setEnabled] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setEnabled(document.documentElement.dataset.webgl2 === "on");
  }, []);

  function toggle() {
    const next = enabled ? "off" : "on";
    setEnabled(next === "on");
    document.documentElement.dataset.webgl2 = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  }

  const label = {
    onClick: toggle,
    "aria-label": enabled ? "Disable WebGL2 glass" : "Enable WebGL2 glass",
    "aria-pressed": enabled,
    title: enabled ? "WebGL2: ON" : "WebGL2: OFF",
  };
  const icon = (
    <Droplets
      aria-hidden="true"
      className={cn(
        !mounted && "opacity-0",
        enabled && "text-primary"
      )}
    />
  );

  if (grouped) {
    return (
      <GlassButtonGroupItem {...label} className={cn("!px-2.5", className)}>
        {icon}
      </GlassButtonGroupItem>
    );
  }
  return (
    <GlassButton {...label} icon={icon} className={cn("w-10 !px-0", className)} />
  );
}
