"use client";

import React from "react";
import { useT } from "@/components/i18n-provider";

export function SaveSuccessModal({
  isOpen,
  scope,
  onContinue,
  onGoTemplates,
  onSyncKiosk,
  syncing,
}: {
  isOpen: boolean;
  scope: "local" | "cloud";
  onContinue: () => void;
  onGoTemplates: () => void;
  onSyncKiosk?: () => void;
  syncing?: boolean;
}) {
  const t = useT();
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0,0,0,0.6)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backdropFilter: "blur(3px)",
      }}
    >
      <div
        style={{
          background: "hsl(var(--card))",
          color: "hsl(var(--foreground))",
          padding: "24px",
          borderRadius: "14px",
          maxWidth: "440px",
          width: "90vw",
          border: "1px solid hsl(var(--border))",
          boxShadow: "0 20px 48px rgba(0,0,0,0.28)",
        }}
      >
        <h3 style={{ margin: "0 0 10px 0", fontSize: "18px", fontWeight: 700 }}>
          {t("editor.saveModal.title")}
        </h3>
        <p
          style={{
            margin: "0 0 22px 0",
            fontSize: "14px",
            lineHeight: 1.5,
            color: "hsl(var(--muted-foreground))",
          }}
        >
          {scope === "local"
            ? t("editor.saveModal.localBody")
            : t("editor.saveModal.cloudBody")}
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            justifyContent: "flex-end",
          }}
        >
          <button
            type="button"
            className="ed-btn ed-btn-secondary"
            onClick={onContinue}
          >
            {t("editor.saveModal.continueEdit")}
          </button>
          <button
            type="button"
            className="ed-btn ed-btn-secondary"
            onClick={onGoTemplates}
          >
            {t("editor.saveModal.templateList")}
          </button>
          {scope === "local" && onSyncKiosk && (
            <button
              type="button"
              className="ed-btn ed-btn-primary"
              disabled={syncing}
              onClick={onSyncKiosk}
            >
              {syncing
                ? t("editor.saveModal.syncing")
                : t("editor.saveModal.syncKiosk")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
