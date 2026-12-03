"use client";

import React from "react";
import { LogLevel } from "@/lib/api/types";
import { ServerLogFilters } from "../logsService";

export interface LogsFilterPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  serverFilters: ServerLogFilters;
  onServerFiltersChange: (next: ServerLogFilters) => void;
  methodFilter: string;
  onMethodFilterChange: (nextMethod: string) => void;
  repeatedOnly: boolean;
  onRepeatedOnlyChange: (next: boolean) => void;
  onResetFilters: () => void;
}

const LEVELS: Array<"ALL" | LogLevel> = ["ALL", "INFO", "WARN", "ERROR"];
const METHODS = ["ALL", "GET", "POST", "PUT", "DELETE", "PATCH"] as const;

export function LogsFilterPopover({
  isOpen,
  onClose,
  serverFilters,
  onServerFiltersChange,
  methodFilter,
  onMethodFilterChange,
  repeatedOnly,
  onRepeatedOnlyChange,
  onResetFilters,
}: LogsFilterPopoverProps) {
  if (!isOpen) return null;

  const activeTimeScope: "date" | "month" | "year" = serverFilters.date
    ? "date"
    : serverFilters.month
    ? "month"
    : serverFilters.year
    ? "year"
    : "date";

  return (
    <div
      role="dialog"
      aria-label="Filter logs"
      data-testid="logs-filter-popover"
      className="absolute right-0 top-full mt-2 z-30 w-80 sm:w-96 bg-[#0d0d14] border border-eva-orange p-4 shadow-2xl font-mono text-xs text-white space-y-4"
    >
      <div className="flex items-center justify-between border-b border-eva-orange/40 pb-2">
        <span className="uppercase tracking-wider text-eva-orange font-bold">
          Log Filter Matrix
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close filter popover"
          className="text-white/75 hover:text-white cursor-pointer"
        >
          [CLOSE]
        </button>
      </div>

      {/* Server-backed Level Filter */}
      <div className="space-y-1.5">
        <span className="block text-[11px] uppercase tracking-wider text-white/75">
          Level (Server Query)
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {LEVELS.map((lvl) => {
            const isSelected =
              lvl === "ALL" ? !serverFilters.level : serverFilters.level === lvl;
            return (
              <button
                key={lvl}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  onServerFiltersChange({
                    ...serverFilters,
                    level: lvl === "ALL" ? undefined : lvl,
                  })
                }
                className={`py-1 px-2 border uppercase cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-eva-orange text-black border-eva-orange font-bold"
                    : "bg-black/60 text-white/85 border-white/25 hover:border-eva-orange"
                }`}
              >
                {lvl}
              </button>
            );
          })}
        </div>
      </div>

      {/* Server-backed UTC Date / Month / Year Filter */}
      <div className="space-y-2">
        <span className="block text-[11px] uppercase tracking-wider text-white/75">
          UTC Window (date &gt; month &gt; year)
        </span>

        <div className="grid grid-cols-3 gap-2">
          <label className="block space-y-1">
            <span className="text-[10px] text-white/65">Day (UTC)</span>
            <input
              type="date"
              aria-label="Filter by UTC date"
              value={serverFilters.date ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                onServerFiltersChange({
                  ...serverFilters,
                  date: val || undefined,
                  month: val ? undefined : serverFilters.month,
                  year: val ? undefined : serverFilters.year,
                });
              }}
              className={`w-full bg-black border px-1.5 py-1 text-[11px] text-white ${
                activeTimeScope === "date" && serverFilters.date
                  ? "border-eva-teal"
                  : "border-white/25"
              }`}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[10px] text-white/65">Month (UTC)</span>
            <input
              type="month"
              aria-label="Filter by UTC month"
              value={serverFilters.month ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                onServerFiltersChange({
                  ...serverFilters,
                  date: undefined,
                  month: val || undefined,
                  year: val ? undefined : serverFilters.year,
                });
              }}
              className={`w-full bg-black border px-1.5 py-1 text-[11px] text-white ${
                activeTimeScope === "month" && serverFilters.month
                  ? "border-eva-teal"
                  : "border-white/25"
              }`}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[10px] text-white/65">Year (YYYY)</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="2026"
              aria-label="Filter by UTC year"
              value={serverFilters.year ?? ""}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^\d]/g, "").slice(0, 4);
                onServerFiltersChange({
                  ...serverFilters,
                  date: undefined,
                  month: undefined,
                  year: cleaned.length === 4 || cleaned === "" ? cleaned || undefined : cleaned,
                });
              }}
              className={`w-full bg-black border px-1.5 py-1 text-[11px] text-white ${
                activeTimeScope === "year" && serverFilters.year
                  ? "border-eva-teal"
                  : "border-white/25"
              }`}
            />
          </label>
        </div>
      </div>

      {/* Client-side HTTP Method Filter */}
      <div className="space-y-1.5">
        <label htmlFor="logs-method-select" className="block text-[11px] uppercase tracking-wider text-white/75">
          HTTP Method (Client Filter)
        </label>
        <select
          id="logs-method-select"
          aria-label="Filter by HTTP method"
          value={methodFilter}
          onChange={(e) => onMethodFilterChange(e.target.value)}
          className="w-full bg-black border border-white/30 px-2 py-1.5 text-white cursor-pointer"
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {m === "ALL" ? "ALL METHODS" : m}
            </option>
          ))}
        </select>
      </div>

      {/* Client-side Visits > 1 Toggle */}
      <label className="flex items-center gap-2 cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={repeatedOnly}
          onChange={(e) => onRepeatedOnlyChange(e.target.checked)}
          className="accent-eva-teal"
        />
        <span>Repeated GET visits only (visits &gt; 1)</span>
      </label>

      <div className="flex items-center justify-between pt-2 border-t border-white/15">
        <button
          type="button"
          onClick={() => {
            onResetFilters();
            onClose();
          }}
          className="px-3 py-1 bg-eva-red/20 border border-eva-red text-eva-red hover:bg-eva-red hover:text-white uppercase cursor-pointer"
        >
          [RESET FILTERS]
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1 bg-eva-teal/20 border border-eva-teal text-eva-teal hover:bg-eva-teal hover:text-black uppercase cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
