"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronRight,
  Circle,
  Eye,
  EyeOff,
  Folder,
  GripVertical,
  Hexagon,
  Image as ImageIcon,
  Lock,
  Minus,
  Plus,
  Square,
  Star,
  Trash2,
  Type,
  Unlock,
} from "lucide-react";
import { useT } from "@/components/i18n-provider";
import type { EditorLayer } from "@/lib/editor/editorStore";
import type { EditorContextMenuState } from "./EditorContextMenu";

function layerTypeLabel(
  t: (key: string) => string,
  type: string
): string {
  const typeKey = `editor.layerTypes.${type}`;
  const typeLabel = t(typeKey);
  return typeLabel === typeKey ? type : typeLabel;
}

const TYPE_ICONS: Record<
  string,
  React.ComponentType<{ size?: number }>
> = {
  slot: Camera,
  rect: Square,
  ellipse: Circle,
  star: Star,
  polygon: Hexagon,
  line: Minus,
  arrow: ArrowRight,
  text: Type,
  image: ImageIcon,
  group: Folder,
};

export function LayersPanel({
  layers,
  selectedLayerIds = [],
  onSelectLayer,
  onAddSlot,
  onReorderLayers,
  onUpdateLayer,
  onDeleteLayer,
  onContextMenu,
}: {
  layers: EditorLayer[];
  selectedLayerIds?: string[];
  onSelectLayer: (layerId: string, additive?: boolean) => void;
  onAddSlot: () => void;
  onReorderLayers: (fromIndex: number, toIndex: number) => void;
  onUpdateLayer: (layerId: string, updates: Partial<EditorLayer>) => void;
  onDeleteLayer: (layerIds: string | string[]) => void;
  onContextMenu?: (menu: EditorContextMenuState) => void;
}) {
  const t = useT();
  const [dragDisplayIdx, setDragDisplayIdx] = useState<number | null>(null);
  const [dragOverDisplayIdx, setDragOverDisplayIdx] = useState<number | null>(
    null
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const reversedLayers = [...layers].reverse();
  const toActualIndex = (displayIdx: number) => layers.length - 1 - displayIdx;

  const handleDrop = (targetDisplayIdx: number) => {
    if (dragDisplayIdx !== null && dragDisplayIdx !== targetDisplayIdx) {
      onReorderLayers(
        toActualIndex(dragDisplayIdx),
        toActualIndex(targetDisplayIdx)
      );
    }
    setDragDisplayIdx(null);
    setDragOverDisplayIdx(null);
  };

  const commitRename = (layerId: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onUpdateLayer(layerId, { name: trimmed });
    }
    setEditingId(null);
  };

  return (
    <div className="layers-panel-body">
      <div className="layers-panel-header">
        <span className="panel-title">{t("editor.layers.title", { count: layers.length })}</span>
        <button
          type="button"
          className="ed-btn ed-btn-primary"
          onClick={() => onAddSlot()}
        >
          <Plus size={14} />
          <span>{t("editor.layers.addSlot")}</span>
        </button>
      </div>

      {layers.length === 0 ? (
        <div className="empty-state" style={{ margin: "12px" }}>
          {t("editor.layers.empty")}
        </div>
      ) : (
        <div className="layer-list">
          {reversedLayers.map((layer, displayIdx) => {
            const Icon = TYPE_ICONS[layer.type] || Square;
            const isSelected = selectedLayerIds.includes(layer.id);
            const isHidden = layer.visible === false;
            const isLocked = layer.locked === true;
            const isGroup = layer.type === "group";

            return (
              <React.Fragment key={layer.id}>
                <div
                  draggable={editingId !== layer.id}
                  onDragStart={(e) => {
                    setDragDisplayIdx(displayIdx);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverDisplayIdx !== displayIdx)
                      setDragOverDisplayIdx(displayIdx);
                  }}
                  onDragLeave={() => {
                    if (dragOverDisplayIdx === displayIdx)
                      setDragOverDisplayIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(displayIdx);
                  }}
                  onDragEnd={() => {
                    setDragDisplayIdx(null);
                    setDragOverDisplayIdx(null);
                  }}
                  className={`layer-row ${isSelected ? "active" : ""} ${
                    isHidden ? "is-hidden" : ""
                  } ${
                    dragOverDisplayIdx === displayIdx &&
                    dragDisplayIdx !== displayIdx
                      ? "drag-over"
                      : ""
                  }`}
                  onClick={(e) =>
                    onSelectLayer(layer.id, e.shiftKey || e.metaKey || e.ctrlKey)
                  }
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!selectedLayerIds.includes(layer.id)) {
                      onSelectLayer(layer.id, false);
                    }
                    onContextMenu?.({
                      x: e.clientX,
                      y: e.clientY,
                      layerId: layer.id,
                    });
                  }}
                >
                  <span className="slot-drag-grip" title={t("editor.layers.reorder")}>
                    <GripVertical size={13} />
                  </span>
                  {isGroup ? (
                    <button
                      type="button"
                      className="layer-icon-btn"
                      style={{ width: 16, minWidth: 16 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { collapsed: !layer.collapsed });
                      }}
                    >
                      {layer.collapsed ? (
                        <ChevronRight size={13} />
                      ) : (
                        <ChevronDown size={13} />
                      )}
                    </button>
                  ) : null}
                  <span className="layer-type-icon" title={layerTypeLabel(t, layer.type)}>
                    <Icon size={14} />
                  </span>

                  <div className="layer-row-name">
                    {editingId === layer.id ? (
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onBlur={() => commitRename(layer.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(layer.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <span
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setEditingId(layer.id);
                          setEditingName(layer.name);
                        }}
                        title={t("editor.layers.rename")}
                      >
                        {layer.name}
                      </span>
                    )}
                  </div>

                  <div
                    className="layer-row-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className={`layer-icon-btn ${isLocked ? "active" : ""}`}
                      title={isLocked ? t("editor.layers.unlock") : t("editor.layers.lock")}
                      onClick={() =>
                        onUpdateLayer(layer.id, { locked: !isLocked })
                      }
                    >
                      {isLocked ? <Lock size={13} /> : <Unlock size={13} />}
                    </button>
                    <button
                      type="button"
                      className={`layer-icon-btn ${isHidden ? "active" : ""}`}
                      title={isHidden ? t("editor.layers.show") : t("editor.layers.hide")}
                      onClick={() =>
                        onUpdateLayer(layer.id, { visible: isHidden })
                      }
                    >
                      {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                    <button
                      type="button"
                      className="layer-icon-btn danger"
                      title={t("editor.layers.delete")}
                      onClick={() => onDeleteLayer(layer.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {isGroup &&
                  !layer.collapsed &&
                  Array.isArray(layer.children) &&
                  [...layer.children].reverse().map((child) => {
                    const ChildIcon = TYPE_ICONS[child.type] || Square;
                    return (
                      <div key={child.id} className="layer-row layer-row-nested">
                        <span className="layer-type-icon">
                          <ChildIcon size={13} />
                        </span>
                        <div className="layer-row-name">
                          <span>{child.name}</span>
                        </div>
                      </div>
                    );
                  })}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
