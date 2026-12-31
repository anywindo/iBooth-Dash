"use client";

import * as React from "react";

/** The kit's Switch, Checkbox and RangeSlider take a literal colour. */
export const GLASS_ACCENT = "#6a14ff";

export type ControlSize = "sm" | "md" | "lg";

const ControlSizeContext = React.createContext<ControlSize>("md");

/** One height for every control in a row: 32, 40 or 48 px. A row with a select is 48 px (`lg`). */
export function ControlRow({
  size,
  children,
}: {
  size: ControlSize;
  children: React.ReactNode;
}) {
  return (
    <ControlSizeContext.Provider value={size}>
      {children}
    </ControlSizeContext.Provider>
  );
}

export const useControlSize = () => React.useContext(ControlSizeContext);

/**
 * The kit's Switch and Checkbox make their own id. This ties an outside `<label>` to the control
 * inside `wrapper`: the label names it and a press on the label toggles it.
 */
export function useLinkedLabel(
  wrapper: React.RefObject<HTMLElement | null>,
  id: string | undefined,
  ariaLabel: string | undefined,
  selector: string
) {
  React.useEffect(() => {
    const control = wrapper.current?.querySelector<HTMLElement>(selector);
    if (!control) return;
    if (ariaLabel) control.setAttribute("aria-label", ariaLabel);
    if (!id) return;

    const labels = Array.from(
      document.querySelectorAll<HTMLLabelElement>(`label[for="${CSS.escape(id)}"]`)
    );
    const first = labels[0];
    if (first && !ariaLabel) {
      if (!first.id) first.id = `${id}-label`;
      control.setAttribute("aria-labelledby", first.id);
    }
    const press = (event: MouseEvent) => {
      event.preventDefault();
      control.click();
    };
    labels.forEach((label) => label.addEventListener("click", press));
    return () =>
      labels.forEach((label) => label.removeEventListener("click", press));
  }, [wrapper, id, ariaLabel, selector]);
}
