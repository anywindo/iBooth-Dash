"use client";

import * as React from "react";
import { Ellipsis } from "lucide-react";
import { useT } from "@/components/i18n-provider";
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
} from "@/components/liquid-glass/glass-button-group";
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from "@/components/liquid-glass/glass-dropdown-menu";
import { useControlSize } from "@/components/ui/glass-context";

export interface GroupAction {
  label: string;
  icon: React.ReactNode;
  onSelect?: () => void;
  /** Opens in a new tab. */
  href?: string;
  disabled?: boolean;
  destructive?: boolean;
}

/** Related icon actions in one body of glass. `more` holds further actions in a menu behind "…". */
export function ActionGroup({
  label,
  actions,
  more = [],
  className,
}: {
  label: string;
  actions: GroupAction[];
  more?: GroupAction[];
  className?: string;
}) {
  const t = useT();
  const size = useControlSize();
  const pad = size === "lg" ? "!px-3" : "!px-2.5";

  const group = (
    <GlassButtonGroup aria-label={label} size={size} className={className}>
      {actions.map((action) =>
        action.href ? (
          <GlassButtonGroupItem key={action.label} asChild className={pad}>
            <a
              href={action.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={action.label}
              title={action.label}
            >
              {action.icon}
            </a>
          </GlassButtonGroupItem>
        ) : (
          <GlassButtonGroupItem
            key={action.label}
            aria-label={action.label}
            title={action.label}
            disabled={action.disabled}
            onClick={action.onSelect}
            className={action.destructive ? `${pad} text-destructive` : pad}
          >
            {action.icon}
          </GlassButtonGroupItem>
        )
      )}
      {more.length > 0 && (
        <GlassDropdownMenuTrigger asChild>
          <GlassButtonGroupItem
            aria-label={t("common.moreActions")}
            title={t("common.moreActions")}
            className={pad}
          >
            <Ellipsis aria-hidden="true" />
          </GlassButtonGroupItem>
        </GlassDropdownMenuTrigger>
      )}
    </GlassButtonGroup>
  );

  if (more.length === 0) return group;
  return (
    <GlassDropdownMenu>
      {group}
      <GlassDropdownMenuContent align="end">
        {more.flatMap((action, i) => [
          ...(action.destructive && i > 0
            ? [<GlassDropdownMenuSeparator key={`${action.label}-separator`} />]
            : []),
          <GlassDropdownMenuItem
            key={action.label}
            disabled={action.disabled}
            destructive={action.destructive}
            onSelect={() => action.onSelect?.()}
          >
            {action.icon}
            {action.label}
          </GlassDropdownMenuItem>,
        ])}
      </GlassDropdownMenuContent>
    </GlassDropdownMenu>
  );
}
