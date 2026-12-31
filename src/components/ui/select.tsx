"use client";

import * as React from "react";
import {
  GlassSelect,
  type GlassSelectOption,
} from "@/components/liquid-glass/glass-select";
import { cn } from "@/lib/utils";

/** GlassSelect reads an empty value as "nothing chosen", so an option worth "" travels under this. */
const EMPTY = "__empty__";
const encode = (value: string | number) => (value === "" ? EMPTY : String(value));
const decode = (value: string) => (value === EMPTY ? "" : value);

function textOf(node: React.ReactNode): string {
  return React.Children.toArray(node)
    .map((child) =>
      React.isValidElement<{ children?: React.ReactNode }>(child)
        ? textOf(child.props.children)
        : String(child)
    )
    .join("");
}

type OptionProps = {
  value?: string | number;
  disabled?: boolean;
  label?: string;
  children?: React.ReactNode;
};

function readOptions(node: React.ReactNode, group?: string): GlassSelectOption[] {
  return React.Children.toArray(node).flatMap((child) => {
    if (!React.isValidElement<OptionProps>(child)) return [];
    const { value, disabled, label, children } = child.props;
    if (child.type === React.Fragment) return readOptions(children, group);
    if (child.type === "optgroup") return readOptions(children, label);
    if (child.type !== "option") return [];
    const text = textOf(children);
    return [{ value: encode(value ?? text), label: text, disabled, group }];
  });
}

export interface SelectProps {
  value: string | number;
  /** Called like a native select's handler, so `e.target.value` keeps working. */
  onChange: (event: { target: { value: string } }) => void;
  /** `<option>` elements, as in a native select. */
  children: React.ReactNode;
  /** Lets an outside `<label htmlFor>` name and open the select. */
  id?: string;
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
}

/** A 48 px select of glass, written like a native `<select>`. */
function Select({
  value,
  onChange,
  children,
  id,
  "aria-label": ariaLabel,
  disabled,
  className,
}: SelectProps) {
  const wrapper = React.useRef<HTMLDivElement>(null);
  const [outsideLabel, setOutsideLabel] = React.useState("");
  const options = readOptions(children);
  const current = encode(value);

  React.useEffect(() => {
    if (!id) return;
    const label = document.querySelector<HTMLLabelElement>(
      `label[for="${CSS.escape(id)}"]`
    );
    if (!label) return;
    setOutsideLabel(label.textContent?.trim() ?? "");
    const press = (event: MouseEvent) => {
      event.preventDefault();
      wrapper.current?.querySelector<HTMLElement>("[data-glass-host]")?.focus();
    };
    label.addEventListener("click", press);
    return () => label.removeEventListener("click", press);
  }, [id]);

  return (
    <div ref={wrapper} className={cn("glass-select w-full min-w-0", className)}>
      <GlassSelect
        label={ariaLabel ?? outsideLabel}
        options={options}
        value={options.some((o) => o.value === current) ? current : null}
        placeholder={options[0] ? String(options[0].label) : undefined}
        disabled={disabled}
        onValueChange={(next) => {
          if (next !== null) onChange({ target: { value: decode(next) } });
        }}
        className="!w-full"
      />
    </div>
  );
}

export { Select };
