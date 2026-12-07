"use client";

import { Check } from "lucide-react";
import { COLOR_SWATCHES } from "@/lib/tasks/constants";
import { cn } from "@/lib/utils";

export function ColorPicker({
  value,
  onChange,
  name,
}: {
  value: string;
  onChange: (v: string) => void;
  name?: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Warna">
      {name && <input type="hidden" name={name} value={value} />}
      {COLOR_SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn(
            "grid size-7 place-items-center rounded-full ring-offset-2 ring-offset-background transition-transform hover:scale-110",
            value === c && "ring-2 ring-foreground/60",
          )}
          style={{ backgroundColor: c }}
        >
          {value === c && <Check className="size-3.5 text-white" strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
}
