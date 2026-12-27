"use client";

import React, { useState } from "react";
import { ArrowLeft, Cloud, HardDrive, Redo2, RefreshCw, Save, Undo2 } from "lucide-react";
import { useT } from "@/components/i18n-provider";

export function EditorToolbar({
  scope,
  templateName,
  width,
  height,
  presetName,
  saveStatus,
  pastCount,
  futureCount,
  onBack,
  onNewTemplate,
  onSave,
  onSaveAndSync,
  onUploadFrame,
  onUndo,
  onRedo,
  syncing,
}: {
  scope: "local" | "cloud";
  templateName: string;
  width: number;
  height: number;
  presetName: string;
  saveStatus: "saved" | "unsaved" | "saving";
  pastCount: number;
  futureCount: number;
  onBack: () => void;
  onNewTemplate: () => void;
  onSave: () => void;
  onSaveAndSync?: () => void;
  onUploadFrame: () => void;
  onUndo: () => void;
  onRedo: () => void;
  syncing?: boolean;
}) {
  const t = useT();
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [editMenuOpen, setEditMenuOpen] = useState(false);

  return (
    <header className="editor-topbar">
      <div className="editor-topbar-left">
        <button
          type="button"
          className="ed-btn ed-btn-ghost"
          onClick={onBack}
          title={t("editor.toolbar.backTitle")}
        >
          <ArrowLeft size={16} />
          <span>{t("editor.toolbar.back")}</span>
        </button>

        <div className="editor-topbar-divider" />

        <div className="menu-dropdown" onMouseLeave={() => setFileMenuOpen(false)}>
          <button
            type="button"
            className="menu-dropdown-button"
            onPointerDown={() => setFileMenuOpen((prev) => !prev)}
          >
            {t("editor.toolbar.file")}
          </button>
          {fileMenuOpen && (
            <div
              className="menu-dropdown-content"
              onClick={() => setFileMenuOpen(false)}
            >
              <button
                type="button"
                className="menu-dropdown-item"
                onClick={onNewTemplate}
              >
                {t("editor.toolbar.newTemplate")}
              </button>
              <button
                type="button"
                className="menu-dropdown-item"
                onClick={onUploadFrame}
              >
                {t("editor.toolbar.uploadFrame")}
              </button>
              <div className="menu-divider" />
              <button
                type="button"
                className="menu-dropdown-item"
                onClick={onSave}
                style={{ color: "#10b981", fontWeight: 700 }}
              >
                {t("editor.toolbar.saveTemplate")}
                <span style={{ opacity: 0.55, float: "right" }}>⌘S</span>
              </button>
            </div>
          )}
        </div>

        <div className="menu-dropdown" onMouseLeave={() => setEditMenuOpen(false)}>
          <button
            type="button"
            className="menu-dropdown-button"
            onPointerDown={() => setEditMenuOpen((prev) => !prev)}
          >
            {t("editor.toolbar.edit")}
          </button>
          {editMenuOpen && (
            <div
              className="menu-dropdown-content"
              onClick={() => setEditMenuOpen(false)}
            >
              <button
                type="button"
                className="menu-dropdown-item"
                disabled={pastCount === 0}
                onClick={onUndo}
              >
                {t("editor.toolbar.undo")} <span style={{ opacity: 0.55, float: "right" }}>⌘Z</span>
              </button>
              <button
                type="button"
                className="menu-dropdown-item"
                disabled={futureCount === 0}
                onClick={onRedo}
              >
                {t("editor.toolbar.redo")} <span style={{ opacity: 0.55, float: "right" }}>⇧⌘Z</span>
              </button>
            </div>
          )}
        </div>

        <div className="editor-topbar-title">
          <strong>{templateName || t("editor.untitled")}</strong>
          <span className="editor-scope-pill">
            {scope === "local" ? (
              <>
                <HardDrive size={12} />
                <span>{t("editor.toolbar.scopeLocal")}</span>
              </>
            ) : (
              <>
                <Cloud size={12} />
                <span>{t("editor.toolbar.scopeCloud")}</span>
              </>
            )}
          </span>
          <span className="editor-meta-pill">
            {width} × {height} px · {presetName}
          </span>
        </div>
      </div>

      <div className="editor-topbar-right">
        <span className={`editor-save-badge is-${saveStatus}`}>
          {saveStatus === "saving"
            ? t("common.saving")
            : saveStatus === "saved"
              ? t("editor.toolbar.saved")
              : t("editor.toolbar.unsaved")}
        </span>

        <button
          type="button"
          className="ed-btn ed-btn-icon"
          title={t("editor.toolbar.undoTitle")}
          onClick={onUndo}
          disabled={pastCount === 0}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          className="ed-btn ed-btn-icon"
          title={t("editor.toolbar.redoTitle")}
          onClick={onRedo}
          disabled={futureCount === 0}
        >
          <Redo2 size={16} />
        </button>

        {scope === "local" && onSaveAndSync && (
          <button
            type="button"
            className="ed-btn ed-btn-secondary"
            disabled={saveStatus === "saving" || syncing}
            onClick={onSaveAndSync}
          >
            <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
            <span>{t("editor.toolbar.saveAndSync")}</span>
          </button>
        )}

        <button
          type="button"
          className="ed-btn ed-btn-primary"
          disabled={saveStatus === "saving"}
          onClick={onSave}
        >
          <Save size={14} />
          <span>{saveStatus === "saving" ? t("common.saving") : t("common.save")}</span>
        </button>
      </div>
    </header>
  );
}
