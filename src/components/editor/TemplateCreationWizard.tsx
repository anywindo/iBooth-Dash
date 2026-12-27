"use client";

import React, { useRef, useState } from "react";
import { Check, FileEdit, Sparkles, Upload, X } from "lucide-react";
import { analyzeFrameSlots } from "@/lib/editor/frameSlotAi";
import { compressToTransparentWebp } from "@/lib/editor/compressor";
import {
  findBestPresetForFrame,
  readFileAsDataUrl,
  readImageSize,
} from "@/lib/editor/editorUtils";
import {
  TEMPLATE_COLOR_STYLES,
  TEMPLATE_THEMES,
} from "@/lib/templates";
import {
  normalizeEditorTemplate,
  type EditorTemplate,
} from "@/lib/editor/editorStore";
import type { TemplateSlot } from "@/types/database";
import { showToast } from "@/components/ui/toast";
import { useT } from "@/components/i18n-provider";

export function TemplateCreationWizard({
  isOpen,
  onClose,
  onOpenAdvanced,
  onSaveQuick,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenAdvanced: (initialTemplate: EditorTemplate | null) => void;
  onSaveQuick: (initialTemplate: EditorTemplate) => Promise<void>;
}) {
  const t = useT();
  const [step, setStep] = useState<"choose" | "simplified">("choose");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [theme, setTheme] = useState("General");
  const [colorStyle, setColorStyle] = useState("Light");
  const [frameImage, setFrameImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzedSlots, setAnalyzedSlots] = useState<TemplateSlot[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const resetState = () => {
    setStep("choose");
    setName("");
    setDescription("");
    setTags("");
    setTheme("General");
    setColorStyle("Light");
    setFrameImage(null);
    setFrameSize({ width: 0, height: 0 });
    setIsAnalyzing(false);
    setAnalyzedSlots([]);
    setIsSaving(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleOpenAdvanced = () => {
    let initialTemplate: EditorTemplate | null = null;
    if (
      name ||
      description ||
      frameImage ||
      tags ||
      theme !== "General" ||
      colorStyle !== "Light"
    ) {
      const preset =
        frameSize.width > 0
          ? findBestPresetForFrame(frameSize)
          : findBestPresetForFrame({ width: 1200, height: 1800 });
      initialTemplate = normalizeEditorTemplate({
        name: name || t("editor.untitled"),
        description,
        tags: tags
          ? tags
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean)
          : [],
        theme,
        colorStyle,
        presetId: preset.id,
        dpi: preset.dpi,
        slots: analyzedSlots,
        frameImage: frameImage || "",
        width: frameSize.width || preset.width,
        height: frameSize.height || preset.height,
        backgroundColor: "#ffffff",
      });
    }
    handleClose();
    onOpenAdvanced(initialTemplate);
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    try {
      setIsAnalyzing(true);
      const compressedBlob = await compressToTransparentWebp(file, 2);
      const dataUrl = await readFileAsDataUrl(compressedBlob);
      const size = await readImageSize(dataUrl);

      setFrameImage(dataUrl);
      setFrameSize(size);

      const result = await analyzeFrameSlots(dataUrl, size, t);
      if (result.slots && result.slots.length > 0) {
        setAnalyzedSlots(result.slots);
        showToast(
          t("editor.toast.wizardDetected", { count: result.slots.length }),
          "success"
        );
      } else {
        showToast(t("editor.toast.wizardNoSlots"), "warning");
      }
    } catch {
      showToast(t("editor.toast.wizardAnalyzeFailed"), "error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSavePublish = async () => {
    if (!name.trim()) {
      showToast(t("editor.toast.wizardNeedName"), "warning");
      return;
    }
    if (!frameImage) {
      showToast(t("editor.toast.wizardNeedFrame"), "warning");
      return;
    }
    if (analyzedSlots.length === 0) {
      showToast(t("editor.toast.wizardNeedAdvanced"), "warning");
      return;
    }

    setIsSaving(true);
    try {
      const preset = findBestPresetForFrame(frameSize);
      const parsedTags = tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
      const newTemplate = normalizeEditorTemplate({
        name: name.trim(),
        presetId: preset.id,
        dpi: preset.dpi,
        description,
        tags: parsedTags,
        theme,
        colorStyle,
        slots: analyzedSlots,
        frameImage,
        width: frameSize.width,
        height: frameSize.height,
        backgroundColor: "#ffffff",
      });
      await onSaveQuick(newTemplate);
      handleClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        onClick={handleClose}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.6)",
          backdropFilter: "blur(4px)",
        }}
      />
      <div
        className="ed-wizard-modal"
        style={{
          width: step === "simplified" ? "880px" : "580px",
          maxWidth: "92vw",
        }}
      >
        <div className="ed-wizard-head">
          <h2>
            {step === "choose"
              ? t("editor.wizard.titleNew")
              : t("editor.wizard.titleQuick")}
          </h2>
          <button
            type="button"
            className="ed-btn ed-btn-ghost"
            onClick={handleClose}
            aria-label={t("editor.wizard.close")}
          >
            <X size={18} />
          </button>
        </div>

        <div className="ed-wizard-body">
          {step === "choose" && (
            <div className="ed-wizard-choice-grid">
              <button
                type="button"
                onClick={() => setStep("simplified")}
                className="ed-wizard-choice is-primary"
              >
                <div className="ed-wizard-choice-icon">
                  <Sparkles size={20} />
                </div>
                <h3>{t("editor.wizard.quickMode")}</h3>
                <p>{t("editor.wizard.quickModeDesc")}</p>
              </button>

              <button
                type="button"
                onClick={handleOpenAdvanced}
                className="ed-wizard-choice"
              >
                <div className="ed-wizard-choice-icon">
                  <FileEdit size={20} />
                </div>
                <h3>{t("editor.wizard.fullEditor")}</h3>
                <p>{t("editor.wizard.fullEditorDesc")}</p>
              </button>
            </div>
          )}

          {step === "simplified" && (
            <div className="ed-wizard-form-grid">
              <div className="ed-wizard-col">
                <label>
                  {t("editor.wizard.name")}
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("editor.wizard.namePlaceholder")}
                  />
                </label>

                <label>
                  {t("editor.wizard.description")}
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("editor.wizard.descriptionPlaceholder")}
                    rows={3}
                  />
                </label>

                <div className="form-grid">
                  <label>
                    {t("editor.wizard.theme")}
                    <select
                      value={theme}
                      onChange={(e) => setTheme(e.target.value)}
                    >
                      {TEMPLATE_THEMES.map((item) => (
                        <option key={item} value={item}>
                          {t(`editor.themes.${item}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("editor.wizard.colorStyle")}
                    <select
                      value={colorStyle}
                      onChange={(e) => setColorStyle(e.target.value)}
                    >
                      {TEMPLATE_COLOR_STYLES.map((style) => (
                        <option key={style} value={style}>
                          {t(`editor.colorStyles.${style}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label>
                  {t("editor.wizard.tags")}
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder={t("editor.wizard.tagsPlaceholder")}
                  />
                </label>
              </div>

              <div className="ed-wizard-col">
                <span className="ed-mini-label">{t("editor.wizard.frameImage")}</span>
                {!frameImage ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!isAnalyzing) setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      if (isAnalyzing) return;
                      const file = e.dataTransfer.files?.[0];
                      if (file && file.type.startsWith("image/")) {
                        void handleFileUpload(file);
                      }
                    }}
                    className={`ed-wizard-dropzone ${isDragging ? "dragging" : ""}`}
                  >
                    {isAnalyzing ? (
                      <span>{t("editor.wizard.analyzing")}</span>
                    ) : (
                      <>
                        <Upload size={24} />
                        <strong>{t("editor.wizard.dropTitle")}</strong>
                        <small>{t("editor.wizard.dropHint")}</small>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="ed-wizard-preview">
                    <div
                      style={{
                        position: "relative",
                        maxHeight: "280px",
                        aspectRatio: `${frameSize.width}/${frameSize.height}`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={frameImage}
                        alt={t("editor.wizard.previewAlt")}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "contain",
                        }}
                      />
                      {analyzedSlots.map((slot, index) => (
                        <div
                          key={slot.id}
                          style={{
                            position: "absolute",
                            left: `${(slot.x / frameSize.width) * 100}%`,
                            top: `${(slot.y / frameSize.height) * 100}%`,
                            width: `${(slot.width / frameSize.width) * 100}%`,
                            height: `${(slot.height / frameSize.height) * 100}%`,
                            border: "2px solid hsl(var(--primary))",
                            background: "rgba(96,0,255,0.2)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <span
                            style={{
                              background: "hsl(var(--primary))",
                              color: "#fff",
                              fontSize: "10px",
                              padding: "2px 6px",
                              borderRadius: "4px",
                              fontWeight: 700,
                            }}
                          >
                            {t("editor.wizard.slotLabel", { n: index + 1 })}
                          </span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="ed-btn ed-btn-ghost"
                      style={{ position: "absolute", top: 8, right: 8 }}
                      aria-label={t("editor.wizard.removeFrame")}
                      onClick={() => {
                        setFrameImage(null);
                        setAnalyzedSlots([]);
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileUpload(file);
                    e.target.value = "";
                  }}
                  accept="image/png,image/jpeg,image/webp"
                  style={{ display: "none" }}
                />
              </div>
            </div>
          )}
        </div>

        {step === "simplified" && (
          <div className="ed-wizard-foot">
            <button
              type="button"
              className="ed-btn ed-btn-ghost"
              onClick={() => setStep("choose")}
            >
              {t("editor.wizard.back")}
            </button>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="ed-btn ed-btn-secondary"
                onClick={handleOpenAdvanced}
                disabled={isSaving || isAnalyzing}
              >
                <FileEdit size={15} /> {t("editor.wizard.openFull")}
              </button>
              <button
                type="button"
                className="ed-btn ed-btn-primary"
                onClick={handleSavePublish}
                disabled={isSaving || isAnalyzing || !frameImage}
              >
                <Check size={15} />{" "}
                {isSaving ? t("common.saving") : t("editor.wizard.save")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
