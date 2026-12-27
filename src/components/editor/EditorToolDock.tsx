"use client";

import React from "react";
import {
  ArrowRight,
  Camera,
  Circle,
  Hand,
  Hexagon,
  ImagePlus,
  Minus,
  MousePointer2,
  Square,
  Star,
  Type,
} from "lucide-react";
import { useT } from "@/components/i18n-provider";

export type EditorToolId =
  | "select"
  | "slot"
  | "rect"
  | "ellipse"
  | "star"
  | "polygon"
  | "line"
  | "arrow"
  | "text"
  | "image"
  | "hand";

const TOOLS: Array<{
  id: EditorToolId;
  labelKey: string;
  shortcut: string;
  Icon: React.ComponentType<{ size?: number }>;
}> = [
  { id: "select", labelKey: "editor.tools.select", shortcut: "V", Icon: MousePointer2 },
  { id: "slot", labelKey: "editor.tools.slot", shortcut: "S", Icon: Camera },
  { id: "rect", labelKey: "editor.tools.rect", shortcut: "R", Icon: Square },
  { id: "ellipse", labelKey: "editor.tools.ellipse", shortcut: "O", Icon: Circle },
  { id: "star", labelKey: "editor.tools.star", shortcut: "K", Icon: Star },
  { id: "polygon", labelKey: "editor.tools.polygon", shortcut: "P", Icon: Hexagon },
  { id: "line", labelKey: "editor.tools.line", shortcut: "L", Icon: Minus },
  { id: "arrow", labelKey: "editor.tools.arrow", shortcut: "A", Icon: ArrowRight },
  { id: "text", labelKey: "editor.tools.text", shortcut: "T", Icon: Type },
  { id: "image", labelKey: "editor.tools.image", shortcut: "I", Icon: ImagePlus },
  { id: "hand", labelKey: "editor.tools.hand", shortcut: "H", Icon: Hand },
];

export function EditorToolDock({
  activeTool,
  onSelectTool,
  onPickImage,
}: {
  activeTool: EditorToolId;
  onSelectTool: (tool: EditorToolId) => void;
  onPickImage: () => void;
}) {
  const t = useT();
  return (
    <div className="tool-dock" role="toolbar" aria-label={t("editor.tools.ariaLabel")}>
      {TOOLS.map(({ id, labelKey, shortcut, Icon }) => (
        <button
          key={id}
          type="button"
          className={`ed-btn ${activeTool === id ? "ed-btn-primary" : "ed-btn-ghost"}`}
          onClick={() => {
            if (id === "image") {
              onPickImage();
            } else {
              onSelectTool(id);
            }
          }}
          title={t("editor.tools.withShortcut", {
            label: t(labelKey),
            shortcut,
          })}
        >
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}
