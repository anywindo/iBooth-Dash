"use client";

import * as React from "react";
import { Checkbox as GlassCheckbox } from "@/components/liquid-glass/controls/Checkbox";
import { GLASS_ACCENT } from "@/components/ui/glass-context";
import { cn } from "@/lib/utils";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
  /** The label beside the box. It may hold links. */
  children?: React.ReactNode;
}

/** A checkbox of glass with its label. A press on the label toggles it; links in it still open. */
function Checkbox({
  checked,
  onCheckedChange,
  disabled,
  size = "md",
  className,
  "aria-label": ariaLabel,
  children,
}: CheckboxProps) {
  const wrapper = React.useRef<HTMLDivElement>(null);
  const labelId = React.useId();
  const hasLabel = children != null;

  React.useEffect(() => {
    const control = wrapper.current?.querySelector('[role="checkbox"]');
    if (!control) return;
    if (ariaLabel) control.setAttribute("aria-label", ariaLabel);
    else if (hasLabel) control.setAttribute("aria-labelledby", labelId);
  }, [ariaLabel, hasLabel, labelId]);

  return (
    <div
      ref={wrapper}
      className={cn(
        "flex items-start gap-3",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        className
      )}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (disabled || target.closest('a, button, input, [role="checkbox"]')) return;
        onCheckedChange(!checked);
      }}
    >
      <span className="flex shrink-0">
        <GlassCheckbox
          label=""
          color={GLASS_ACCENT}
          size={size}
          checked={checked}
          disabled={disabled}
          onChange={onCheckedChange}
        />
      </span>
      {hasLabel && (
        <span id={labelId} className="min-w-0 select-none">
          {children}
        </span>
      )}
    </div>
  );
}

export { Checkbox };
