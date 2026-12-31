"use client";

import * as React from "react";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { useT } from "@/components/i18n-provider";
import { ControlRow } from "@/components/ui/glass-context";
import { cn } from "@/lib/utils";

const DialogState = React.createContext({ open: false });

function Dialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const state = React.useMemo(() => ({ open }), [open]);
  return (
    <GlassDialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogState.Provider value={state}>{children}</DialogState.Provider>
    </GlassDialog>
  );
}

type Width = "md" | "lg" | "xl";
const WIDTHS: Record<Width, string> = {
  md: "",
  lg: "!w-[min(34rem,calc(100%-2rem))]",
  xl: "!w-[min(42rem,calc(100%-2rem))]",
};

function DialogContent({
  width = "md",
  showClose = false,
  children,
}: {
  width?: Width;
  /** Adds a Close answer, for a dialog whose footer has none. */
  showClose?: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const { open } = React.useContext(DialogState);
  // Owners clear their data as they close. Keep the last content while the pane sinks away.
  const [kept, setKept] = React.useState(children);
  if (open && kept !== children) setKept(children);

  return (
    <GlassDialogContent className={WIDTHS[width]}>
      <DialogBody>
        {open ? children : kept}
        {showClose && (
          <GlassDialogFooter>
            <GlassDialogClose>{t("common.close")}</GlassDialogClose>
          </GlassDialogFooter>
        )}
      </DialogBody>
    </GlassDialogContent>
  );
}

/**
 * The pane itself never scrolls, so long content scrolls here. Glass canvases reach past their
 * controls, which is why scrolling turns on only once the content outgrows the screen.
 */
function DialogBody({ children }: { children: React.ReactNode }) {
  const content = React.useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = React.useState(false);

  React.useEffect(() => {
    const el = content.current;
    if (!el) return;
    // 32 px around the pane and 37 px of its padding.
    const measure = () => setScrolls(el.offsetHeight > window.innerHeight - 72);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div
      className={cn(
        "glass-dialog-body -mx-[22px] -mb-3.5 -mt-[23px] min-h-0 rounded-[inherit] px-[22px] pb-3.5 pt-[23px]",
        scrolls && "overflow-y-auto overflow-x-hidden overscroll-contain"
      )}
    >
      <div
        ref={content}
        className={cn(
          "flex flex-col gap-4",
          scrolls && "overflow-clip [overflow-clip-margin:14px]"
        )}
      >
        {children}
      </div>
    </div>
  );
}

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex shrink-0 flex-col gap-4", className)} {...props} />
);

const DialogFooter = ({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <ControlRow size="lg">
    <GlassDialogFooter className={cn("shrink-0", className)} {...props}>
      {children}
    </GlassDialogFooter>
  </ControlRow>
);

const DialogTitle = ({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) => <GlassDialogTitle className={className}>{children}</GlassDialogTitle>;

const DialogDescription = ({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) => (
  <GlassDialogDescription className={className}>{children}</GlassDialogDescription>
);

export {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
