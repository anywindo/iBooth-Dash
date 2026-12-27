"use client";

import dynamic from "next/dynamic";
import { useT } from "@/components/i18n-provider";
import type { EditorTemplate } from "@/lib/editor/editorStore";
import type { KioskDevice } from "@/types/database";

function EditorLoading() {
  const t = useT();
  return (
    <div className="flex h-[calc(100vh-60px)] items-center justify-center bg-background text-sm text-muted-foreground">
      {t("editor.loading")}
    </div>
  );
}

const TemplateEditorWorkspace = dynamic(
  () => import("@/components/editor/TemplateEditorWorkspace"),
  {
    ssr: false,
    loading: () => <EditorLoading />,
  }
);

export function EditorClientLoader({
  scope,
  initialTemplate,
  openWizardInitially,
  devices,
}: {
  scope: "local" | "cloud";
  initialTemplate: EditorTemplate | null;
  openWizardInitially?: boolean;
  devices: Pick<KioskDevice, "id" | "device_name" | "device_id">[];
}) {
  return (
    <TemplateEditorWorkspace
      scope={scope}
      initialTemplate={initialTemplate}
      openWizardInitially={openWizardInitially}
      devices={devices}
    />
  );
}
