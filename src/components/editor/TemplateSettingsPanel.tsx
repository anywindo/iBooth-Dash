"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Sparkles, Trash2, Upload } from "lucide-react";
import { useT } from "@/components/i18n-provider";
import { LayersPanel } from "./LayersPanel";
import {
  CANVAS_PRESETS,
  TEMPLATE_COLOR_STYLES,
  TEMPLATE_THEMES,
  formatMm,
  type CanvasPreset,
} from "@/lib/templates";
import type { EditorLayer, EditorTemplate } from "@/lib/editor/editorStore";
import type { EditorContextMenuState } from "./EditorContextMenu";
import type { KioskDevice, TemplateSyncMode } from "@/types/database";

function EditorCollapsible({
  title,
  note,
  defaultOpen = true,
  children,
}: {
  title: string;
  note?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="ed-section">
      <button
        type="button"
        className="ed-section-head"
        onClick={() => setOpen((o) => !o)}
      >
        <div>
          <strong>{title}</strong>
          {note ? <span>{note}</span> : null}
        </div>
        <ChevronDown
          size={15}
          style={{
            transform: open ? "rotate(0deg)" : "rotate(-90deg)",
            transition: "transform 150ms ease",
          }}
        />
      </button>
      {open && <div className="ed-section-body">{children}</div>}
    </section>
  );
}

export function TemplateSettingsPanel({
  scope,
  devices = [],
  template,
  layers,
  selectedLayerIds,
  selectedPreset,
  frameInputRef,
  onSelectLayer,
  onAddSlot,
  onReorderLayers,
  onUpdateLayer,
  onDeleteLayer,
  onUpdateTemplate,
  onChangePreset,
  onUploadFrameFile,
  onMatchSlots,
  onContextMenu,
}: {
  scope: "local" | "cloud";
  devices?: Pick<KioskDevice, "id" | "device_name" | "device_id">[];
  template: EditorTemplate;
  layers: EditorLayer[];
  selectedLayerIds: string[];
  selectedPreset: CanvasPreset;
  frameInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectLayer: (layerId: string, additive?: boolean) => void;
  onAddSlot: () => void;
  onReorderLayers: (fromIndex: number, toIndex: number) => void;
  onUpdateLayer: (layerId: string, updates: Partial<EditorLayer>) => void;
  onDeleteLayer: (layerIds: string | string[]) => void;
  onUpdateTemplate: (next: EditorTemplate, commit?: boolean) => void;
  onChangePreset: (presetId: string) => void;
  onUploadFrameFile: (file: File) => void;
  onMatchSlots: () => void;
  onContextMenu?: (menu: EditorContextMenuState) => void;
}) {
  const t = useT();
  const [activeTab, setActiveTab] = useState<"template" | "layers">("template");
  const [tagsInput, setTagsInput] = useState(() =>
    (template.tags || []).join(", ")
  );
  const [isDraggingFrame, setIsDraggingFrame] = useState(false);
  const isEditingTagsRef = useRef(false);

  useEffect(() => {
    if (!isEditingTagsRef.current) {
      setTagsInput((template.tags || []).join(", "));
    }
  }, [template.id, template.tags]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFrame(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onUploadFrameFile(file);
    }
  };

  const toggleTargetDevice = (deviceId: string) => {
    const current = template.targetDeviceIds || [];
    const next = current.includes(deviceId)
      ? current.filter((id) => id !== deviceId)
      : [...current, deviceId];
    onUpdateTemplate({ ...template, targetDeviceIds: next });
  };

  return (
    <aside className="panel">
      <div className="panel-tabs">
        <button
          type="button"
          className={`panel-tab ${activeTab === "template" ? "active" : ""}`}
          onClick={() => setActiveTab("template")}
        >
          {t("editor.settings.tabTemplate")}
        </button>
        <button
          type="button"
          className={`panel-tab ${activeTab === "layers" ? "active" : ""}`}
          onClick={() => setActiveTab("layers")}
        >
          {t("editor.settings.tabLayers")}
        </button>
      </div>

      {activeTab === "layers" ? (
        <LayersPanel
          layers={layers}
          selectedLayerIds={selectedLayerIds}
          onSelectLayer={onSelectLayer}
          onAddSlot={onAddSlot}
          onReorderLayers={onReorderLayers}
          onUpdateLayer={onUpdateLayer}
          onDeleteLayer={onDeleteLayer}
          onContextMenu={onContextMenu}
        />
      ) : (
        <>
          <EditorCollapsible title={t("editor.settings.infoTitle")} note={t("editor.settings.infoNote")}>
            <label>
              {t("editor.settings.name")}
              <input
                value={template.name || ""}
                onChange={(event) =>
                  onUpdateTemplate({ ...template, name: event.target.value })
                }
              />
            </label>

            <label>
              {t("editor.settings.description")}
              <textarea
                value={template.description || ""}
                onChange={(event) =>
                  onUpdateTemplate({
                    ...template,
                    description: event.target.value,
                  })
                }
                rows={2}
              />
            </label>

            <label>
              {t("editor.settings.tags")}
              <input
                value={tagsInput}
                onFocus={() => {
                  isEditingTagsRef.current = true;
                }}
                onChange={(event) => {
                  const raw = event.target.value;
                  setTagsInput(raw);
                  onUpdateTemplate({
                    ...template,
                    tags: raw
                      .split(",")
                      .map((tag) => tag.trim())
                      .filter(Boolean),
                  });
                }}
                onBlur={() => {
                  isEditingTagsRef.current = false;
                  setTagsInput((template.tags || []).join(", "));
                }}
                placeholder={t("editor.settings.tagsPlaceholder")}
              />
            </label>

            <div className="form-grid">
              <label>
                {t("editor.settings.theme")}
                <select
                  value={template.theme || "General"}
                  onChange={(event) =>
                    onUpdateTemplate({ ...template, theme: event.target.value })
                  }
                >
                  {TEMPLATE_THEMES.map((item) => (
                    <option key={item} value={item}>
                      {t(`editor.themes.${item}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("editor.settings.colorStyle")}
                <select
                  value={template.colorStyle || "Light"}
                  onChange={(event) =>
                    onUpdateTemplate({
                      ...template,
                      colorStyle: event.target.value,
                    })
                  }
                >
                  {TEMPLATE_COLOR_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {t(`editor.colorStyles.${style}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </EditorCollapsible>

          {scope === "local" && (
            <EditorCollapsible title={t("editor.settings.syncTitle")} note={t("editor.settings.syncNote")}>
              <label className="ed-checkbox-row">
                <input
                  type="checkbox"
                  checked={template.isActive !== false}
                  onChange={(e) =>
                    onUpdateTemplate({
                      ...template,
                      isActive: e.target.checked,
                    })
                  }
                />
                <span>{t("editor.settings.activeOnKiosk")}</span>
              </label>

              <label>
                {t("editor.settings.distributionMode")}
                <select
                  value={template.syncMode || "all"}
                  onChange={(e) =>
                    onUpdateTemplate({
                      ...template,
                      syncMode: e.target.value as TemplateSyncMode,
                    })
                  }
                >
                  <option value="all">{t("editor.settings.syncAll")}</option>
                  <option value="selected">{t("editor.settings.syncSelected")}</option>
                  <option value="none">{t("editor.settings.syncNone")}</option>
                </select>
              </label>

              {template.syncMode === "selected" && (
                <div className="ed-device-checklist">
                  {devices.length === 0 ? (
                    <span className="ed-hint">{t("editor.settings.noDevices")}</span>
                  ) : (
                    devices.map((d) => (
                      <label key={d.id} className="ed-checkbox-row">
                        <input
                          type="checkbox"
                          checked={(template.targetDeviceIds || []).includes(d.id)}
                          onChange={() => toggleTargetDevice(d.id)}
                        />
                        <span>{d.device_name}</span>
                      </label>
                    ))
                  )}
                </div>
              )}
            </EditorCollapsible>
          )}

          <EditorCollapsible title={t("editor.settings.frameTitle")} note={t("editor.settings.frameNote")}>
            <div
              className={`frame-dropzone ${isDraggingFrame ? "dragging" : ""}`}
              onClick={() => frameInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFrame(true);
              }}
              onDragLeave={() => setIsDraggingFrame(false)}
              onDrop={handleDrop}
            >
              {template.frameImage ? (
                <div className="frame-dropzone-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={template.frameImage} alt={t("editor.settings.frameAlt")} />
                  <div className="frame-dropzone-text">
                    <strong>{t("editor.settings.frameUploaded")}</strong>
                    <small>{t("editor.settings.frameReplaceHint")}</small>
                  </div>
                </div>
              ) : (
                <div className="frame-dropzone-empty">
                  <Upload size={18} />
                  <div>
                    <strong>{t("editor.settings.uploadFrame")}</strong>
                    <small>{t("editor.settings.uploadFrameHint")}</small>
                  </div>
                </div>
              )}
            </div>

            <div className="frame-actions-compact">
              <button
                type="button"
                className="ed-btn ed-btn-ai"
                onClick={onMatchSlots}
              >
                <Sparkles size={14} />
                <span>{t("editor.settings.autoMatch")}</span>
              </button>
              {template.frameImage && (
                <button
                  type="button"
                  className="ed-btn ed-btn-ghost"
                  onClick={() =>
                    onUpdateTemplate({ ...template, frameImage: "" })
                  }
                  title={t("editor.settings.removeFrame")}
                >
                  <Trash2 size={14} />
                  <span>{t("editor.settings.remove")}</span>
                </button>
              )}
            </div>
          </EditorCollapsible>

          <EditorCollapsible title={t("editor.settings.canvasTitle")} note={t("editor.settings.canvasNote")}>
            <label>
              {t("editor.settings.preset")}
              <select
                value={selectedPreset.id}
                onChange={(event) => onChangePreset(event.target.value)}
              >
                {CANVAS_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {t(preset.nameKey)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t("editor.settings.background")}
              <div className="color-field-row">
                <input
                  type="color"
                  value={template.backgroundColor || "#ffffff"}
                  onChange={(e) =>
                    onUpdateTemplate({
                      ...template,
                      backgroundColor: e.target.value,
                    })
                  }
                />
                <input
                  type="text"
                  value={template.backgroundColor || "#ffffff"}
                  onChange={(e) =>
                    onUpdateTemplate({
                      ...template,
                      backgroundColor: e.target.value,
                    })
                  }
                />
              </div>
            </label>

            <div className="output-card">
              <div>
                <span>{t("editor.settings.pixels")}</span>
                <strong>
                  {template.width} × {template.height} px
                </strong>
              </div>
              <div>
                <span>{t("editor.settings.print")}</span>
                <strong>
                  {formatMm(selectedPreset.mmWidth)} ×{" "}
                  {formatMm(selectedPreset.mmHeight)} mm
                </strong>
              </div>
            </div>
          </EditorCollapsible>
        </>
      )}

      <input
        ref={frameInputRef}
        className="hidden-file"
        type="file"
        accept="image/png,image/webp,image/jpeg"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadFrameFile(file);
          e.target.value = "";
        }}
      />
    </aside>
  );
}
