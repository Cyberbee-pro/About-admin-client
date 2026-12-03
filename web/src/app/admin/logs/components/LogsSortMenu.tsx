"use client";

import React from "react";
import { LogSortOption } from "../logsService";

export interface LogsSortMenuProps {
  isOpen: boolean;
  sortOrder: LogSortOption;
  onSortChange: (nextSort: LogSortOption) => void;
  onClose: () => void;
}

const SORT_OPTIONS: Array<{ value: LogSortOption; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "visits", label: "Most visits" },
  { value: "status", label: "Highest status code" },
];

export function LogsSortMenu({
  isOpen,
  sortOrder,
  onSortChange,
  onClose,
}: LogsSortMenuProps) {
  if (!isOpen) return null;

  return (
    <div
      role="menu"
      aria-label="Sort log entries"
      data-testid="logs-sort-menu"
      className="absolute right-0 top-full mt-2 z-30 w-52 bg-[#0d0d14] border border-eva-orange p-1.5 shadow-2xl font-mono text-xs text-white"
    >
      {SORT_OPTIONS.map((opt) => {
        const isActive = sortOrder === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="menuitemradio"
            aria-checked={isActive}
            onClick={() => {
              onSortChange(opt.value);
              onClose();
            }}
            className={`w-full text-left px-2.5 py-1.5 flex items-center justify-between cursor-pointer transition-colors ${
              isActive
                ? "bg-eva-orange text-black font-bold"
                : "text-white/90 hover:bg-white/10"
            }`}
          >
            <span>{opt.label}</span>
            {isActive && <span>*</span>}
          </button>
        );
      })}
    </div>
  );
}
