"use client";

import * as React from "react";
import Link from "next/link";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassLayer } from "@/components/liquid-glass/glass-layer";
import { cn } from "@/lib/utils";

export function Sidebar({
  className,
  children,
  glass = false,
  ...props
}: React.HTMLAttributes<HTMLElement> & { glass?: boolean }) {
  const [webgl2, setWebgl2] = React.useState(false);

  React.useEffect(() => {
    setWebgl2(document.documentElement.dataset.webgl2 === "on");
  }, []);

  if (glass && webgl2) {
    return (
      <aside
        className={cn(
          "sticky top-[84px] my-3 ml-3 flex h-[calc(100vh-96px)] flex-col",
          className
        )}
        {...props}
      >
        <GlassCard
          tintAmount="tinted"
          tintColor="#ffffff70"
          className="flex h-full w-full flex-col rounded-[24px]"
        >
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto">
            {children}
          </div>
        </GlassCard>
      </aside>
    );
  }

  return (
    <aside
      className={cn(
        "flex flex-col bg-card",
        glass &&
          "sticky top-[60px] h-[calc(100vh-60px)] overflow-y-auto border-r border-border",
        className
      )}
      {...props}
    >
      {children}
    </aside>
  );
}

export function SidebarHeader({
  className,
  title,
  description,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  title?: string;
  description?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[82px] shrink-0 flex-col justify-center border-b border-border px-5 py-4",
        className
      )}
      {...props}
    >
      {title && (
        <h1 className="m-0 text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-foreground">
          {title}
        </h1>
      )}
      {description && (
        <p className="mt-1 text-[13px] leading-snug text-muted-foreground">
          {description}
        </p>
      )}
      {children}
    </div>
  );
}

export function SidebarGroup({
  className,
  title,
  collapsed = false,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  title?: string;
  collapsed?: boolean;
}) {
  return (
    <div
      className={cn(
        "border-b border-border/60 last:border-b-0",
        collapsed ? "px-2 py-2.5" : "px-3 py-3",
        className
      )}
      {...props}
    >
      {title && !collapsed && (
        <h2 className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/80">
          {title}
        </h2>
      )}
      <div className={cn("flex flex-col", collapsed ? "items-center gap-1" : "gap-0.5")}>
        {children}
      </div>
    </div>
  );
}

export function SidebarItem({
  className,
  icon,
  title,
  description,
  active = false,
  collapsed = false,
  href,
  onClick,
}: {
  className?: string;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  active?: boolean;
  collapsed?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const [webgl2, setWebgl2] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);

  React.useEffect(() => {
    setWebgl2(document.documentElement.dataset.webgl2 === "on");
  }, []);

  const showGlass = webgl2 && (active || hovered);

  const classes = cn(
    "relative flex min-h-[36px] flex-col justify-center gap-1 rounded-full text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
    collapsed ? "h-11 w-11 items-center px-0 py-0" : "w-full px-3 py-2",
    active
      ? "ui-sidebar-item-active bg-(--accent-bg)"
      : !webgl2 && "hover:bg-secondary/80",
    className
  );

  const body = (
    <>
      {showGlass && (
        <GlassLayer
          material={active ? "tinted" : "clear"}
          surface="hybrid"
          pull={false}
        />
      )}
      <span
        className={cn(
          "relative z-10 flex items-center text-[13.5px]",
          collapsed ? "justify-center" : "gap-2.5",
          active ? "font-semibold text-primary" : "font-medium text-foreground"
        )}
      >
        {icon && <span className="hig-sidebar-icon">{icon}</span>}
        {!collapsed && <span className="truncate">{title}</span>}
      </span>
      {description && !collapsed && (
        <span className="relative z-10 pl-[32px] text-xs leading-snug text-muted-foreground">
          {description}
        </span>
      )}
    </>
  );

  const interactionProps = webgl2
    ? {
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onFocus: () => setHovered(true),
        onBlur: () => setHovered(false),
        "data-glass-host": showGlass ? "" : undefined,
      }
    : {};

  if (href) {
    return (
      <Link
        href={href}
        onClick={onClick}
        title={collapsed ? title : undefined}
        aria-label={collapsed ? title : undefined}
        aria-current={active ? "page" : undefined}
        className={classes}
        {...interactionProps}
      >
        {body}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? title : undefined}
      aria-label={collapsed ? title : undefined}
      className={classes}
      {...interactionProps}
    >
      {body}
    </button>
  );
}
