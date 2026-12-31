"use client";

import * as React from "react";
import {
  GlassInput,
  type GlassInputProps,
} from "@/components/liquid-glass/glass-input";
import { useT } from "@/components/i18n-provider";
import { useControlSize } from "@/components/ui/glass-context";
import { cn } from "@/lib/utils";

export interface InputProps
  extends Omit<
    React.ComponentProps<"input">,
    "size" | "value" | "defaultValue" | "onSelect"
  >,
    Pick<GlassInputProps, "size" | "start" | "end" | "clearable" | "inputClassName"> {
  value?: string | number;
  defaultValue?: string | number;
}

/** Fields whose value is picked or stepped, where a clear button only costs room. */
const NOT_CLEARABLE = new Set([
  "number",
  "date",
  "time",
  "datetime-local",
  "password",
  "color",
  "file",
]);

const asText = (value: string | number | undefined) =>
  value === undefined ? undefined : String(value);

function Input({
  className,
  type,
  size,
  value,
  defaultValue,
  onChange,
  clearable,
  ...props
}: InputProps) {
  const t = useT();
  const rowSize = useControlSize();

  return (
    <GlassInput
      {...(props as GlassInputProps)}
      type={type}
      size={size ?? rowSize}
      value={asText(value)}
      defaultValue={asText(defaultValue)}
      clearable={
        clearable ?? (!props.readOnly && !NOT_CLEARABLE.has(type ?? "text"))
      }
      clearLabel={t("common.clear")}
      onValueChange={(next, details) => {
        // Every change, typing and the clear button alike, arrives here. UI SDK renders before
        // React's own `onChange` runs, so listening there would lose keystrokes.
        if (!onChange || details.reason === "reset") return;
        const target = {
          value: next,
          valueAsNumber: next === "" ? NaN : Number(next),
          name: props.name ?? "",
          id: props.id ?? "",
          type: type ?? "text",
        };
        onChange({
          target,
          currentTarget: target,
          nativeEvent: details.event,
        } as unknown as React.ChangeEvent<HTMLInputElement>);
      }}
      className={cn("w-full !shrink", className)}
    />
  );
}

export { Input };
