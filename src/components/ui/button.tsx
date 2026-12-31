"use client";

import * as React from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import {
  useControlSize,
  type ControlSize,
} from "@/components/ui/glass-context";
import { cn } from "@/lib/utils";

type ButtonVariant =
  | "default"
  | "destructive"
  | "outline"
  | "dangerOutline"
  | "secondary"
  | "ghost"
  | "link";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** `default` follows the row around it (40 px). `lg` is 48 px, `compact` 32 px. */
  size?: "default" | "sm" | "lg" | "icon" | "compact";
  asChild?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
}

const LOOK: Record<
  Exclude<ButtonVariant, "link">,
  { material: "clear" | "tinted"; className: string }
> = {
  default: { material: "tinted", className: "bg-primary text-primary-foreground" },
  destructive: {
    material: "tinted",
    className: "bg-destructive text-destructive-foreground",
  },
  dangerOutline: {
    material: "tinted",
    className: "bg-[hsl(var(--err-bg))] text-[hsl(var(--err-fg))]",
  },
  secondary: {
    material: "tinted",
    className: "bg-secondary text-secondary-foreground",
  },
  outline: { material: "clear", className: "" },
  ghost: { material: "clear", className: "" },
};

const SQUARE: Record<ControlSize, string> = {
  sm: "w-8 !px-0",
  md: "w-10 !px-0",
  lg: "w-12 !px-0",
};

type Child = React.ReactElement<{ children?: React.ReactNode }>;

function flatten(node: React.ReactNode): React.ReactNode[] {
  return React.Children.toArray(node).flatMap((child) =>
    React.isValidElement<{ children?: React.ReactNode }>(child) &&
    child.type === React.Fragment
      ? flatten(child.props.children)
      : [child]
  );
}

/** A lucide icon or an inline svg. */
function isIcon(node: React.ReactNode): node is React.ReactElement {
  if (!React.isValidElement(node)) return false;
  const type = node.type as unknown;
  return (
    type === "svg" ||
    (typeof type === "object" &&
      type !== null &&
      "render" in type &&
      !("children" in (node.props as object))) ||
    // A wrapper that picks between an idle icon and a spinner.
    (typeof type === "function" && "idle" in (node.props as object))
  );
}

function splitIcon(children: React.ReactNode) {
  const parts = flatten(children);
  if (parts.length === 1 && isIcon(parts[0])) {
    return { icon: parts[0], label: undefined, position: "start" as const, alone: true };
  }
  if (parts.length > 1 && isIcon(parts[0])) {
    const rest = parts.slice(1);
    return {
      icon: parts[0],
      label: rest.length === 1 ? rest[0] : rest,
      position: "start" as const,
      alone: false,
    };
  }
  if (parts.length > 1 && isIcon(parts[parts.length - 1])) {
    const rest = parts.slice(0, -1);
    return {
      icon: parts[parts.length - 1],
      label: rest.length === 1 ? rest[0] : rest,
      position: "end" as const,
      alone: false,
    };
  }
  return {
    icon: undefined,
    label: parts.length === 1 ? parts[0] : parts,
    position: "start" as const,
    alone: false,
  };
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  children,
  type,
  ...props
}: ButtonProps) {
  const rowSize = useControlSize();

  if (variant === "link") {
    const linkClass = cn(
      "inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
      className
    );
    if (asChild) {
      const child = React.Children.only(children) as React.ReactElement<{
        className?: string;
      }>;
      return React.cloneElement(child, {
        ...props,
        className: cn(linkClass, child.props.className),
      } as object);
    }
    return (
      <button type={type ?? "button"} className={linkClass} {...props}>
        {children}
      </button>
    );
  }

  const glassSize: ControlSize =
    size === "lg" ? "lg" : size === "compact" ? "sm" : rowSize;
  // From a server component the child can arrive wrapped, which `toArray` unwraps.
  const child = asChild ? (React.Children.toArray(children)[0] as Child) : null;
  const { icon, label, position, alone } = splitIcon(
    child ? child.props.children : children
  );
  const look = LOOK[variant];

  return (
    <GlassButton
      {...(props as React.ComponentProps<typeof GlassButton>)}
      {...(asChild ? {} : { type: type ?? "button" })}
      aria-label={props["aria-label"] ?? (alone ? props.title : undefined)}
      asChild={asChild}
      material={look.material}
      size={glassSize}
      icon={icon}
      iconPosition={position}
      className={cn(
        "touch-target",
        look.className,
        (alone || size === "icon") && SQUARE[glassSize],
        className
      )}
    >
      {child ? React.cloneElement(child, undefined, label ?? null) : label}
    </GlassButton>
  );
}

export { Button };
