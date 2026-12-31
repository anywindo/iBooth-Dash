"use client";

import * as React from "react";
import { Switch as GlassSwitch } from "@/components/liquid-glass/controls/Switch";
import { GLASS_ACCENT, useLinkedLabel } from "@/components/ui/glass-context";
import { cn } from "@/lib/utils";

export interface SwitchProps {
  /** Lets an outside `<label htmlFor>` name and toggle the switch. */
  id?: string;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

function Switch({
  id,
  checked = false,
  onCheckedChange,
  disabled,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: SwitchProps) {
  const wrapper = React.useRef<HTMLSpanElement>(null);
  // The kit's switch moves at once. If the owner still holds the old value once any save it
  // started (shown by `disabled`) is over, rebuild the switch so it shows that value again.
  const [sync, setSync] = React.useState({ asked: null as boolean | null, turn: 0 });
  useLinkedLabel(wrapper, id, ariaLabel, '[role="switch"]');

  React.useEffect(() => {
    if (sync.asked === null || disabled) return;
    setSync((prev) => ({
      asked: null,
      turn: prev.asked === checked ? prev.turn : prev.turn + 1,
    }));
  }, [sync.asked, checked, disabled]);

  return (
    <span ref={wrapper} className={cn("inline-flex shrink-0", className)}>
      <GlassSwitch
        key={sync.turn}
        label=""
        color={GLASS_ACCENT}
        size={size}
        checked={checked}
        disabled={disabled}
        onChange={(next) => {
          onCheckedChange?.(next);
          setSync((prev) => ({ ...prev, asked: next }));
        }}
      />
    </span>
  );
}

export { Switch };
