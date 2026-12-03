"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  LogSortOption,
  LogsViewMode,
  ServerLogFilters,
} from "../logsService";
import { LogsFilterPopover } from "./LogsFilterPopover";
import { LogsSortMenu } from "./LogsSortMenu";

export interface LogsToolbarProps {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  serverFilters: ServerLogFilters;
  onServerFiltersChange: (next: ServerLogFilters) => void;
  methodFilter: string;
  onMethodFilterChange: (next: string) => void;
  repeatedOnly: boolean;
  onRepeatedOnlyChange: (next: boolean) => void;
  sortOrder: LogSortOption;
  onSortOrderChange: (next: LogSortOption) => void;
  viewMode: LogsViewMode;
  onToggleViewMode: () => void;
  onResetFilters: () => void;
}

export function LogsToolbar({
  searchQuery,
  onSearchQueryChange,
  serverFilters,
  onServerFiltersChange,
  methodFilter,
  onMethodFilterChange,
  repeatedOnly,
  onRepeatedOnlyChange,
  sortOrder,
  onSortOrderChange,
  viewMode,
  onToggleViewMode,
  onResetFilters,
}: LogsToolbarProps) {
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortOpen, setIsSortOpen] = useState(false);
  const controlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isFilterOpen && !isSortOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
        setIsSortOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFilterOpen(false);
        setIsSortOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFilterOpen, isSortOpen]);

  const activeFilterCount =
    (serverFilters.level ? 1 : 0) +
    (serverFilters.date || serverFilters.month || serverFilters.year ? 1 : 0) +
    (methodFilter !== "ALL" ? 1 : 0) +
    (repeatedOnly ? 1 : 0);

  return (
    <div
      data-testid="logs-toolbar"
      className="flex flex-wrap items-center justify-between gap-3 py-2 font-mono text-sm"
    >
      {/* Left: NERV Search Input matching Log - detail.png */}
      <label className="flex items-center gap-2 flex-1 min-w-[230px] max-w-xl border-b border-white/45 focus-within:border-eva-teal pb-1 transition-colors">
        <span className="text-white/90 text-base tracking-wide shrink-0">
          Search
        </span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="text-eva-teal/85 shrink-0"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="search"
          aria-label="Search logs"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="endpoint, IP, status, userAgent, metadata..."
          className="w-full bg-transparent text-white placeholder:text-white/35 text-xs sm:text-sm focus:outline-none"
        />
      </label>

      {/* Right: [FILTER] [SORT] [Switch Mode] matching Log - detail.png */}
      <div ref={controlsRef} className="relative flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
        <div className="relative">
          <button
            type="button"
            aria-expanded={isFilterOpen}
            aria-haspopup="dialog"
            onClick={() => {
              setIsFilterOpen((prev) => !prev);
              setIsSortOpen(false);
            }}
            className={`px-2.5 py-1 border font-mono text-xs sm:text-sm tracking-wide cursor-pointer transition-colors ${
              activeFilterCount > 0 || isFilterOpen
                ? "border-eva-orange bg-eva-orange/20 text-white"
                : "border-white/45 bg-black text-white hover:border-eva-orange"
            }`}
          >
            {activeFilterCount > 0 ? `[FILTER:${activeFilterCount}]` : "[FILTER]"}
          </button>

          <LogsFilterPopover
            isOpen={isFilterOpen}
            onClose={() => setIsFilterOpen(false)}
            serverFilters={serverFilters}
            onServerFiltersChange={onServerFiltersChange}
            methodFilter={methodFilter}
            onMethodFilterChange={onMethodFilterChange}
            repeatedOnly={repeatedOnly}
            onRepeatedOnlyChange={onRepeatedOnlyChange}
            onResetFilters={onResetFilters}
          />
        </div>

        <div className="relative">
          <button
            type="button"
            aria-expanded={isSortOpen}
            aria-haspopup="menu"
            onClick={() => {
              setIsSortOpen((prev) => !prev);
              setIsFilterOpen(false);
            }}
            className={`px-2.5 py-1 border font-mono text-xs sm:text-sm tracking-wide cursor-pointer transition-colors ${
              sortOrder !== "newest" || isSortOpen
                ? "border-eva-orange bg-eva-orange/20 text-white"
                : "border-white/45 bg-black text-white hover:border-eva-orange"
            }`}
          >
            [SORT]
          </button>

          <LogsSortMenu
            isOpen={isSortOpen}
            sortOrder={sortOrder}
            onSortChange={onSortOrderChange}
            onClose={() => setIsSortOpen(false)}
          />
        </div>

        <button
          type="button"
          onClick={onToggleViewMode}
          aria-label={
            viewMode === "detail" ? "Switch Mode to Compact" : "Switch Mode to Full"
          }
          className="px-2.5 py-1 border border-eva-teal/75 bg-black hover:bg-eva-teal hover:text-black text-eva-teal font-mono text-xs sm:text-sm tracking-wide cursor-pointer transition-colors"
        >
          [Switch Mode]
        </button>
      </div>
    </div>
  );
}
