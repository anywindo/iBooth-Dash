"use client";

import React, { useEffect, useState } from "react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartVertical,
  ChevronDown,
  FlipHorizontal2,
  FlipVertical2,
  FolderPlus,
  RotateCcw,
  RotateCw,
  Ungroup,
  Upload,
} from "lucide-react";
import { LAYOUT_PRESETS } from "@/lib/editor/editorUtils";
import {
  BLEND_MODES,
  FONT_FAMILIES,
  ensureGoogleFontLoaded,
} from "@/lib/editor/layerModel";
import type { EditorLayer, EditorTemplate } from "@/lib/editor/editorStore";
import { useT } from "@/components/i18n-provider";

function layerTypeLabel(
  t: (key: string) => string,
  type: string
): string {
  const typeKey = `editor.layerTypes.${type}`;
  const typeLabel = t(typeKey);
  return typeLabel === typeKey ? type.toUpperCase() : typeLabel;
}

function InspectorSection({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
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

export function SlotsAndInspectorPanel({
  template,
  layers,
  selectedLayer,
  selectedLayers = [],
  onDuplicateLayer,
  onMoveLayer,
  onUpdateLayer,
  onDeleteLayer,
  onReplaceImageLayer,
  onGroupSelected,
  onUngroupSelected,
  onFlipSelected,
  onAlignSelected,
  onApplyLayout,
  onDistributeSlots,
  onMatchSlotSizes,
  onApplyCornerRadiusAll,
}: {
  template: EditorTemplate;
  layers: EditorLayer[];
  selectedLayer: EditorLayer | null;
  selectedLayers?: EditorLayer[];
  onDuplicateLayer: () => void;
  onMoveLayer: (direction: number) => void;
  onUpdateLayer: (
    layerId: string,
    updates: Partial<EditorLayer>,
    commit?: boolean
  ) => void;
  onDeleteLayer: (layerIds: string | string[]) => void;
  onReplaceImageLayer: (layerId: string) => void;
  onGroupSelected: () => void;
  onUngroupSelected: (targetId?: string) => void;
  onFlipSelected: (axis: "x" | "y") => void;
  onAlignSelected: (
    mode: "left" | "centerH" | "right" | "top" | "centerV" | "bottom"
  ) => void;
  onApplyLayout: (
    cols: number,
    rows: number,
    margin: number,
    gap: number,
    radius?: number
  ) => void;
  onDistributeSlots: (axis: "h" | "v") => void;
  onMatchSlotSizes: () => void;
  onApplyCornerRadiusAll: (radius: number) => void;
}) {
  const t = useT();
  const [layoutMargin, setLayoutMargin] = useState(48);
  const [layoutGap, setLayoutGap] = useState(24);

  const slotLayers = layers.filter((l) => l.type === "slot");
  const firstNonZeroRadius = slotLayers.find((s) => (s.radius || 0) > 0)?.radius;
  const [roundedEnabled, setRoundedEnabled] = useState(() =>
    Boolean(firstNonZeroRadius)
  );
  const [cornerRadius, setCornerRadius] = useState(
    () => firstNonZeroRadius || 16
  );

  useEffect(() => {
    const activeRadius = template.slots?.find((s) => (s.radius || 0) > 0)?.radius;
    setRoundedEnabled(Boolean(activeRadius));
    if (activeRadius) setCornerRadius(activeRadius);
  }, [template.id, template.slots]);

  const isMulti = selectedLayers.length >= 2;
  const hasFill =
    selectedLayer &&
    ["rect", "ellipse", "star", "polygon"].includes(selectedLayer.type);
  const hasShadow =
    selectedLayer &&
    [
      "rect",
      "ellipse",
      "star",
      "polygon",
      "text",
      "image",
      "line",
      "arrow",
    ].includes(selectedLayer.type);

  return (
    <aside className="panel right">
      <InspectorSection title={t("editor.inspector.layoutTitle")} note={t("editor.inspector.layoutNote")}>
        <div className="layout-preset-grid">
          {LAYOUT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="ed-btn ed-btn-secondary"
              onClick={() =>
                onApplyLayout(
                  preset.cols,
                  preset.rows,
                  layoutMargin,
                  layoutGap,
                  roundedEnabled ? cornerRadius : 0
                )
              }
              title={t("editor.inspector.applyLayout", { label: preset.label })}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="form-grid">
          <label>
            {t("editor.inspector.margin")}
            <input
              type="number"
              min="0"
              step="4"
              value={layoutMargin}
              onChange={(e) => setLayoutMargin(Number(e.target.value))}
            />
          </label>
          <label>
            {t("editor.inspector.gap")}
            <input
              type="number"
              min="0"
              step="4"
              value={layoutGap}
              onChange={(e) => setLayoutGap(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="layout-arrange-row">
          <button
            type="button"
            className="ed-btn ed-btn-secondary"
            disabled={slotLayers.length < 3}
            onClick={() => onDistributeSlots("v")}
            title={t("editor.inspector.spaceVTitle")}
          >
            {t("editor.inspector.spaceV")}
          </button>
          <button
            type="button"
            className="ed-btn ed-btn-secondary"
            disabled={slotLayers.length < 3}
            onClick={() => onDistributeSlots("h")}
            title={t("editor.inspector.spaceHTitle")}
          >
            {t("editor.inspector.spaceH")}
          </button>
          <button
            type="button"
            className="ed-btn ed-btn-secondary"
            disabled={slotLayers.length < 2}
            onClick={onMatchSlotSizes}
            title={t("editor.inspector.sameSizeTitle")}
          >
            {t("editor.inspector.sameSize")}
          </button>
        </div>

        <label className="ed-checkbox-row">
          <input
            type="checkbox"
            checked={roundedEnabled}
            onChange={(e) => {
              const checked = e.target.checked;
              setRoundedEnabled(checked);
              onApplyCornerRadiusAll(checked ? cornerRadius || 16 : 0);
            }}
          />
          <span>{t("editor.inspector.rounded")}</span>
        </label>

        {roundedEnabled && (
          <label>
            {t("editor.inspector.cornerRadiusPx")}
            <input
              type="number"
              min="0"
              max="160"
              step="2"
              value={cornerRadius}
              onChange={(e) => {
                const val = Number(e.target.value);
                setCornerRadius(val);
                onApplyCornerRadiusAll(val);
              }}
            />
          </label>
        )}
      </InspectorSection>

      <InspectorSection
        title={t("editor.inspector.title")}
        note={
          isMulti
            ? t("editor.inspector.selectedCount", { count: selectedLayers.length })
            : selectedLayer
              ? selectedLayer.name
              : t("editor.inspector.noLayerSelected")
        }
      >
        {isMulti ? (
          <>
            <div className="inspector-summary">
              <strong>{t("editor.inspector.selectedLayers", { count: selectedLayers.length })}</strong>
              <span>{t("editor.inspector.multiHint")}</span>
            </div>

            <div>
              <span className="ed-mini-label">{t("editor.inspector.align")}</span>
              <div
                className="align-toolbar"
                style={{ gridTemplateColumns: "repeat(6, 1fr)" }}
              >
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.alignLeft")}
                  onClick={() => onAlignSelected("left")}
                >
                  <AlignLeft size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.alignCenterH")}
                  onClick={() => onAlignSelected("centerH")}
                >
                  <AlignCenterHorizontal size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.alignRight")}
                  onClick={() => onAlignSelected("right")}
                >
                  <AlignRight size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.alignTop")}
                  onClick={() => onAlignSelected("top")}
                >
                  <AlignStartVertical size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.alignCenterV")}
                  onClick={() => onAlignSelected("centerV")}
                >
                  <AlignCenterVertical size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.alignBottom")}
                  onClick={() => onAlignSelected("bottom")}
                >
                  <AlignEndVertical size={14} />
                </button>
              </div>
            </div>

            <div className="button-grid">
              <button
                type="button"
                className="ed-btn ed-btn-primary"
                onClick={onGroupSelected}
              >
                <FolderPlus size={14} /> {t("editor.inspector.group")}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn-secondary"
                onClick={onDuplicateLayer}
              >
                {t("editor.inspector.duplicate")}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn-secondary"
                onClick={() => onFlipSelected("x")}
              >
                <FlipHorizontal2 size={14} /> {t("editor.inspector.flipH")}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn-secondary"
                onClick={() => onFlipSelected("y")}
              >
                <FlipVertical2 size={14} /> {t("editor.inspector.flipV")}
              </button>
            </div>
            <button
              type="button"
              className="ed-btn ed-btn-danger"
              onClick={() => onDeleteLayer(selectedLayers.map((l) => l.id))}
            >
              {t("editor.inspector.deleteSelection", { count: selectedLayers.length })}
            </button>
          </>
        ) : !selectedLayer ? (
          <div className="empty-state">
            {t("editor.inspector.emptySelect")}
          </div>
        ) : (
          <>
            <div className="inspector-summary">
              <strong>{selectedLayer.name}</strong>
              <span>
                {layerTypeLabel(t, selectedLayer.type)} ·{" "}
                {Math.round(selectedLayer.width)} ×{" "}
                {Math.round(selectedLayer.height)} px
              </span>
            </div>

            <label>
              {t("editor.inspector.name")}
              <input
                value={selectedLayer.name}
                onChange={(event) =>
                  onUpdateLayer(selectedLayer.id, { name: event.target.value })
                }
              />
            </label>

            <div className="form-grid">
              {(["x", "y", "width", "height", "rotation"] as const).map(
                (field) => (
                  <label key={field}>
                    {field === "rotation"
                      ? t("editor.inspector.rotation")
                      : field === "width"
                        ? t("editor.inspector.width")
                        : field === "height"
                          ? t("editor.inspector.height")
                          : field.toUpperCase()}
                    <input
                      type="number"
                      value={Math.round(Number(selectedLayer[field]) || 0)}
                      onChange={(event) =>
                        onUpdateLayer(selectedLayer.id, {
                          [field]: Number(event.target.value),
                        })
                      }
                    />
                  </label>
                )
              )}
              <label>
                {t("editor.inspector.opacity")}
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="5"
                  value={Math.round((selectedLayer.opacity ?? 1) * 100)}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, {
                      opacity: Math.min(
                        1,
                        Math.max(0, Number(e.target.value) / 100)
                      ),
                    })
                  }
                />
              </label>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <span className="ed-mini-label" style={{ marginBottom: 0 }}>
                  {t("editor.inspector.rotate")}
                </span>
                <div
                  className="button-grid"
                  style={{ gridTemplateColumns: "repeat(3, auto)" }}
                >
                  <button
                    type="button"
                    className="ed-btn ed-btn-secondary"
                    onClick={() => {
                      const raw = Math.round(selectedLayer.rotation || 0) - 90;
                      const next = ((((raw + 180) % 360) + 360) % 360) - 180;
                      onUpdateLayer(selectedLayer.id, { rotation: next });
                    }}
                    title={t("editor.inspector.rotateLeft")}
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    type="button"
                    className="ed-btn ed-btn-secondary"
                    onClick={() => {
                      const raw = Math.round(selectedLayer.rotation || 0) + 90;
                      const next = ((((raw + 180) % 360) + 360) % 360) - 180;
                      onUpdateLayer(selectedLayer.id, { rotation: next });
                    }}
                    title={t("editor.inspector.rotateRight")}
                  >
                    <RotateCw size={14} />
                  </button>
                  <button
                    type="button"
                    className="ed-btn ed-btn-secondary"
                    onClick={() =>
                      onUpdateLayer(selectedLayer.id, { rotation: 0 })
                    }
                    disabled={Math.round(selectedLayer.rotation || 0) === 0}
                    title={t("editor.inspector.resetRotation")}
                  >
                    0°
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="-180"
                max="180"
                step="1"
                value={Math.max(
                  -180,
                  Math.min(180, Math.round(selectedLayer.rotation || 0))
                )}
                onChange={(event) =>
                  onUpdateLayer(selectedLayer.id, {
                    rotation: Number(event.target.value),
                  })
                }
              />
            </div>

            <div className="form-grid">
              <label>
                {t("editor.inspector.blendMode")}
                <select
                  value={selectedLayer.blendMode || "source-over"}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, {
                      blendMode: e.target.value,
                    })
                  }
                >
                  {BLEND_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {t(`editor.blend.${m.value}`)}
                    </option>
                  ))}
                </select>
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span className="ed-mini-label" style={{ marginBottom: 0 }}>
                  {t("editor.inspector.flip")}
                </span>
                <div className="button-grid">
                  <button
                    type="button"
                    className={`ed-btn ${selectedLayer.flipX ? "ed-btn-primary" : "ed-btn-secondary"}`}
                    onClick={() =>
                      onUpdateLayer(selectedLayer.id, {
                        flipX: !selectedLayer.flipX,
                      })
                    }
                    title={t("editor.inspector.flipHorizontal")}
                  >
                    <FlipHorizontal2 size={14} />
                  </button>
                  <button
                    type="button"
                    className={`ed-btn ${selectedLayer.flipY ? "ed-btn-primary" : "ed-btn-secondary"}`}
                    onClick={() =>
                      onUpdateLayer(selectedLayer.id, {
                        flipY: !selectedLayer.flipY,
                      })
                    }
                    title={t("editor.inspector.flipVertical")}
                  >
                    <FlipVertical2 size={14} />
                  </button>
                </div>
              </div>
            </div>

            {selectedLayer.type === "group" && (
              <button
                type="button"
                className="ed-btn ed-btn-primary"
                onClick={() => onUngroupSelected(selectedLayer.id)}
              >
                <Ungroup size={14} /> {t("editor.inspector.ungroup", { count: selectedLayer.children?.length || 0 })}
              </button>
            )}

            {selectedLayer.type === "slot" && (
              <div className="form-grid">
                <label>
                  {t("editor.inspector.radius")}
                  <input
                    type="number"
                    min="0"
                    max="160"
                    value={Math.round(selectedLayer.radius || 0)}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, {
                        radius: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  {t("editor.inspector.fit")}
                  <select
                    value={selectedLayer.fit || "cover"}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { fit: e.target.value })
                    }
                  >
                    <option value="cover">{t("editor.inspector.cover")}</option>
                    <option value="contain">{t("editor.inspector.contain")}</option>
                  </select>
                </label>
              </div>
            )}

            {hasFill && (
              <>
                <div className="form-grid">
                  <label>
                    {t("editor.inspector.fillType")}
                    <select
                      value={selectedLayer.fillType || "solid"}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          fillType: e.target.value as "solid" | "gradient",
                        })
                      }
                    >
                      <option value="solid">{t("editor.inspector.solid")}</option>
                      <option value="gradient">{t("editor.inspector.linearGradient")}</option>
                    </select>
                  </label>
                  {selectedLayer.fillType === "gradient" && (
                    <label>
                      {t("editor.inspector.angle")}
                      <input
                        type="number"
                        step="15"
                        value={Number(selectedLayer.gradientAngle ?? 45)}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            gradientAngle: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  )}
                </div>

                {selectedLayer.fillType === "gradient" ? (
                  <div className="form-grid">
                    <label>
                      {t("editor.inspector.color1")}
                      <div className="color-field-row">
                        <input
                          type="color"
                          value={selectedLayer.gradientColor1 || "#6366f1"}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              gradientColor1: e.target.value,
                            })
                          }
                        />
                        <input
                          type="text"
                          value={selectedLayer.gradientColor1 || "#6366f1"}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              gradientColor1: e.target.value,
                            })
                          }
                        />
                      </div>
                    </label>
                    <label>
                      {t("editor.inspector.color2")}
                      <div className="color-field-row">
                        <input
                          type="color"
                          value={selectedLayer.gradientColor2 || "#ec4899"}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              gradientColor2: e.target.value,
                            })
                          }
                        />
                        <input
                          type="text"
                          value={selectedLayer.gradientColor2 || "#ec4899"}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              gradientColor2: e.target.value,
                            })
                          }
                        />
                      </div>
                    </label>
                  </div>
                ) : (
                  <label>
                    {t("editor.inspector.fill")}
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.fill || "#6366f1"}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            fill: e.target.value,
                          })
                        }
                      />
                      <input
                        type="text"
                        value={selectedLayer.fill || ""}
                        placeholder={t("editor.inspector.transparent")}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            fill: e.target.value,
                          })
                        }
                      />
                    </div>
                  </label>
                )}

                <div className="form-grid">
                  <label>
                    {t("editor.inspector.stroke")}
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.stroke || "#111827"}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            stroke: e.target.value,
                            strokeWidth: selectedLayer.strokeWidth || 2,
                          })
                        }
                      />
                      <input
                        type="text"
                        value={selectedLayer.stroke || ""}
                        placeholder={t("editor.inspector.none")}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            stroke: e.target.value,
                          })
                        }
                      />
                    </div>
                  </label>
                  <label>
                    {t("editor.inspector.strokeWidth")}
                    <input
                      type="number"
                      min="0"
                      max="40"
                      value={Number(selectedLayer.strokeWidth) || 0}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          strokeWidth: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>

                {selectedLayer.type === "rect" && (
                  <label>
                    {t("editor.inspector.cornerRadius")}
                    <input
                      type="number"
                      min="0"
                      max="160"
                      value={Math.round(selectedLayer.radius || 0)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          radius: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                )}

                {selectedLayer.type === "star" && (
                  <div className="form-grid">
                    <label>
                      {t("editor.inspector.points")}
                      <input
                        type="number"
                        min="3"
                        max="24"
                        value={Number(selectedLayer.numPoints) || 5}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            numPoints: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <label>
                      {t("editor.inspector.innerRatio")}
                      <input
                        type="number"
                        min="0.1"
                        max="0.9"
                        step="0.05"
                        value={Number(selectedLayer.innerRadiusRatio) || 0.45}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            innerRadiusRatio: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>
                )}

                {selectedLayer.type === "polygon" && (
                  <label>
                    {t("editor.inspector.sides")}
                    <input
                      type="number"
                      min="3"
                      max="24"
                      value={Number(selectedLayer.sides) || 6}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          sides: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                )}
              </>
            )}

            {(selectedLayer.type === "line" ||
              selectedLayer.type === "arrow") && (
              <div className="form-grid">
                <label>
                  {t("editor.inspector.stroke")}
                  <div className="color-field-row">
                    <input
                      type="color"
                      value={selectedLayer.stroke || "#111827"}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          stroke: e.target.value,
                        })
                      }
                    />
                    <input
                      type="text"
                      value={selectedLayer.stroke || "#111827"}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          stroke: e.target.value,
                        })
                      }
                    />
                  </div>
                </label>
                <label>
                  {t("editor.inspector.thickness")}
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={Number(selectedLayer.strokeWidth) || 6}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value));
                      onUpdateLayer(
                        selectedLayer.id,
                        selectedLayer.type === "line"
                          ? { strokeWidth: val, height: val }
                          : { strokeWidth: val }
                      );
                    }}
                  />
                </label>
              </div>
            )}

            {selectedLayer.type === "text" && (
              <>
                <label>
                  {t("editor.inspector.text")}
                  <textarea
                    rows={2}
                    value={selectedLayer.text || ""}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { text: e.target.value })
                    }
                  />
                </label>
                <div className="form-grid">
                  <label>
                    {t("editor.inspector.font")}
                    <select
                      value={selectedLayer.fontFamily || "Inter"}
                      onChange={(e) => {
                        ensureGoogleFontLoaded(e.target.value);
                        onUpdateLayer(selectedLayer.id, {
                          fontFamily: e.target.value,
                        });
                      }}
                    >
                      {FONT_FAMILIES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("editor.inspector.size")}
                    <input
                      type="number"
                      min="8"
                      max="300"
                      value={Number(selectedLayer.fontSize) || 44}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          fontSize: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    {t("editor.inspector.weight")}
                    <select
                      value={String(selectedLayer.fontWeight || "700")}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          fontWeight: e.target.value,
                        })
                      }
                    >
                      <option value="400">{t("editor.inspector.weightRegular")}</option>
                      <option value="600">{t("editor.inspector.weightSemibold")}</option>
                      <option value="700">{t("editor.inspector.weightBold")}</option>
                      <option value="800">{t("editor.inspector.weightExtraBold")}</option>
                    </select>
                  </label>
                  <label>
                    {t("editor.inspector.textAlign")}
                    <select
                      value={selectedLayer.align || "center"}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          align: e.target.value as "left" | "center" | "right",
                        })
                      }
                    >
                      <option value="left">{t("editor.inspector.alignLeftOption")}</option>
                      <option value="center">{t("editor.inspector.alignCenterOption")}</option>
                      <option value="right">{t("editor.inspector.alignRightOption")}</option>
                    </select>
                  </label>
                  <label>
                    {t("editor.inspector.letterSpacing")}
                    <input
                      type="number"
                      step="1"
                      value={Number(selectedLayer.letterSpacing) || 0}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          letterSpacing: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    {t("editor.inspector.lineHeight")}
                    <input
                      type="number"
                      min="0.6"
                      max="3"
                      step="0.1"
                      value={Number(selectedLayer.lineHeight) || 1.2}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          lineHeight: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                <div className="form-grid">
                  <label>
                    {t("editor.inspector.color")}
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.color || "#111827"}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            color: e.target.value,
                          })
                        }
                      />
                      <input
                        type="text"
                        value={selectedLayer.color || "#111827"}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            color: e.target.value,
                          })
                        }
                      />
                    </div>
                  </label>
                  <label>
                    {t("editor.inspector.outline")}
                    <div className="color-field-row">
                      <input
                        type="color"
                        value={selectedLayer.stroke || "#ffffff"}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            stroke: e.target.value,
                            strokeWidth: selectedLayer.strokeWidth || 2,
                          })
                        }
                      />
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={Number(selectedLayer.strokeWidth) || 0}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            strokeWidth: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </label>
                </div>
              </>
            )}

            {selectedLayer.type === "image" && (
              <>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  onClick={() => onReplaceImageLayer(selectedLayer.id)}
                >
                  <Upload size={14} />
                  <span>{t("editor.inspector.replaceImage")}</span>
                </button>
                <div className="form-grid">
                  <label>
                    {t("editor.inspector.fit")}
                    <select
                      value={selectedLayer.fit || "contain"}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { fit: e.target.value })
                      }
                    >
                      <option value="contain">{t("editor.inspector.contain")}</option>
                      <option value="cover">{t("editor.inspector.cover")}</option>
                    </select>
                  </label>
                  <label>
                    {t("editor.inspector.radius")}
                    <input
                      type="number"
                      min="0"
                      max="160"
                      value={Math.round(selectedLayer.radius || 0)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          radius: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
              </>
            )}

            {hasShadow && (
              <div className="shadow-box">
                <label className="ed-checkbox-row">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedLayer.shadowEnabled)}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, {
                        shadowEnabled: e.target.checked,
                      })
                    }
                  />
                  <span>{t("editor.inspector.dropShadow")}</span>
                </label>
                {selectedLayer.shadowEnabled && (
                  <div className="form-grid" style={{ marginTop: "8px" }}>
                    <label>
                      {t("editor.inspector.blur")}
                      <input
                        type="number"
                        min="0"
                        max="80"
                        value={Number(selectedLayer.shadowBlur) ?? 12}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            shadowBlur: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <label>
                      {t("editor.inspector.color")}
                      <input
                        type="color"
                        value={
                          selectedLayer.shadowColor?.startsWith("#")
                            ? selectedLayer.shadowColor
                            : "#000000"
                        }
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            shadowColor: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      {t("editor.inspector.offsetX")}
                      <input
                        type="number"
                        value={Number(selectedLayer.shadowOffsetX) || 0}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            shadowOffsetX: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <label>
                      {t("editor.inspector.offsetY")}
                      <input
                        type="number"
                        value={Number(selectedLayer.shadowOffsetY) ?? 6}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            shadowOffsetY: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            <div>
              <span className="ed-mini-label">{t("editor.inspector.alignToCanvas")}</span>
              <div className="align-toolbar">
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.canvasAlignLeft")}
                  onClick={() => onUpdateLayer(selectedLayer.id, { x: 0 })}
                >
                  <AlignLeft size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.canvasAlignCenterH")}
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      x: Math.round((template.width - selectedLayer.width) / 2),
                    })
                  }
                >
                  <AlignCenterHorizontal size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.canvasAlignCenterV")}
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      y: Math.round(
                        (template.height - selectedLayer.height) / 2
                      ),
                    })
                  }
                >
                  <AlignCenterVertical size={14} />
                </button>
                <button
                  type="button"
                  className="ed-btn ed-btn-secondary"
                  title={t("editor.inspector.canvasAlignRight")}
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      x: template.width - selectedLayer.width,
                    })
                  }
                >
                  <AlignRight size={14} />
                </button>
              </div>
            </div>

            <div className="button-grid">
              <button
                type="button"
                className="ed-btn ed-btn-secondary"
                onClick={onDuplicateLayer}
              >
                {t("editor.inspector.duplicate")}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn-secondary"
                onClick={() => onMoveLayer(1)}
              >
                {t("editor.inspector.bringForward")}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn-secondary"
                onClick={() => onMoveLayer(-1)}
              >
                {t("editor.inspector.sendBackward")}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn-danger"
                onClick={() => onDeleteLayer(selectedLayer.id)}
              >
                {t("editor.inspector.delete")}
              </button>
            </div>
          </>
        )}
      </InspectorSection>
    </aside>
  );
}
