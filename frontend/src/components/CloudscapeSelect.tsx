"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface CloudscapeSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  ariaLabel?: string;
  className?: string;
  menuClassName?: string;
  disabled?: boolean;
}

export function CloudscapeSelect<T extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  className = "min-w-[140px]",
  menuClassName = "min-w-full",
  disabled = false,
}: CloudscapeSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const activeOption = options.find((o) => o.value === value) || options[0];

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`w-full h-8 px-3 rounded border border-[#879596] dark:border-[#3d4d5e] bg-white dark:bg-[#0f141a] text-xs text-[#000716] dark:text-[#eaeded] inline-flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-[#0972d3] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
          open ? "ring-2 ring-[#0972d3] border-[#0972d3]" : ""
        }`}
      >
        <span className="truncate text-left">{activeOption?.label ?? value}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#5f6b7a] dark:text-[#9ba7b6] shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute left-0 mt-1 ${menuClassName} max-h-64 overflow-y-auto rounded-lg border border-[#d5dbdb] dark:border-[#2a3848] bg-white dark:bg-[#16202c] shadow-md py-1 z-50`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`mx-1 my-0.5 px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-[#f2f8fd] dark:bg-[#1b2b3b] border border-[#0972d3] dark:border-[#539fe5] text-[#000716] dark:text-[#eaeded] font-semibold"
                    : "border border-transparent hover:bg-[#f2f8fd] dark:hover:bg-[#1b2b3b] text-[#000716] dark:text-[#eaeded]"
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate">{opt.label}</div>
                  {opt.description && (
                    <div className="text-[11px] font-normal text-[#5f6b7a] dark:text-[#9ba7b6] truncate">
                      {opt.description}
                    </div>
                  )}
                </div>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-[#0972d3] dark:text-[#539fe5] shrink-0" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
