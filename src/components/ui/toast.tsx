"use client";

import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import { useT } from "@/components/i18n-provider";

export type ToastType = "info" | "success" | "warning" | "error";

function playSound() {
  try {
    const audio = new Audio("/sounds/notif.mp3");
    audio.play().catch((err) => {
      console.warn("Toast sound play blocked by browser autoplay policy:", err);
    });
  } catch (err) {
    console.error("Failed to play toast notification sound:", err);
  }
}

export function showToast(message: string, type: ToastType = "info") {
  if (!message) return;
  // The same message again comes to the front and does not pile up.
  for (const shown of toast.toasts()) {
    if (shown.title === message) toast.dismiss(shown.id);
  }
  (toast[type] ?? toast.info)(message, { duration: 5000 });
  playSound();
}

export function hideToast() {
  toast.dismiss();
}

export function useToast() {
  return { showToast, hideToast };
}

export function Toast() {
  const t = useT();
  return (
    <GlassToaster
      side="top"
      align="center"
      title={t("common.notifications")}
      aria-label={t("common.notifications")}
      labels={{ less: t("common.showLess"), clear: t("common.clearAll") }}
    />
  );
}
