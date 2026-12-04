"use client";

import React, { useEffect, useState } from "react";
import { AsciiSkeleton } from "ascii-reveal";

export const ASCII_LOADER_FRAMES = ["[::..]", "[:.:.]", "[..::]", "[.:.:]"] as const;

export type AsciiLoaderVariant = "list" | "panel" | "overlay" | "viewport" | "inline";

export interface AsciiLoaderProps {
  /** Layout presentation for full panels, list placeholders, overlays, or inline slots */
  variant?: AsciiLoaderVariant;
  /** Primary uppercase terminal status copy */
  label?: string;
  /** Optional secondary telemetry subtext */
  subtitle?: string;
  /** Number of ASCII skeleton lines (used in line-based variants) */
  lines?: number;
  /** Width pattern for line-based ASCII skeleton bars */
  widths?: string[];
  /** Number of ASCII rows for block/overlay skeletons */
  rows?: number;
  /** Explicit width for block/overlay skeletons */
  blockWidth?: number | string;
  /** Explicit height for block/overlay skeletons */
  blockHeight?: number | string;
  /** Skeleton glyph preset */
  skeletonVariant?: "terminal" | "dither" | "scan" | "braille";
  /** Whether the frame ticker and ASCII shimmer animate */
  animate?: boolean;
  /** Compact spacing for tight containers */
  compact?: boolean;
  className?: string;
  ariaLabel?: string;
  "data-testid"?: string;
}

type CssVarStyle = React.CSSProperties & {
  "--ascii-skeleton": string;
  "--ascii-accent": string;
};

const UNIFORM_WHITE_STYLE: CssVarStyle = {
  color: "var(--foreground)",
  "--ascii-skeleton": "var(--foreground)",
  "--ascii-accent": "var(--foreground)",
};

function getReducedMotionMediaQuery(): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return null;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}

/**
 * Canonical, uniform-white NERV/MAGI ASCII loader shared across all admin views,
 * upload zones, and media/3D viewports.
 */
export function AsciiLoader({
  variant = "list",
  label,
  subtitle,
  lines = 4,
  widths,
  rows,
  blockWidth,
  blockHeight,
  skeletonVariant = "terminal",
  animate = true,
  compact = false,
  className = "",
  ariaLabel,
  "data-testid": testId = "ascii-loader",
}: AsciiLoaderProps) {
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    if (!animate) return;

    const mql = getReducedMotionMediaQuery();
    let timer: number | undefined;

    const stopTicker = () => {
      if (timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };

    const startTicker = () => {
      if (timer !== undefined) return;
      timer = window.setInterval(() => {
        setFrameIndex((prev) => (prev + 1) % ASCII_LOADER_FRAMES.length);
      }, 150);
    };

    if (!mql?.matches) {
      startTicker();
    }

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        stopTicker();
      } else {
        startTicker();
      }
    };

    if (mql) {
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", handleMotionChange);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(handleMotionChange);
      }
    }

    return () => {
      stopTicker();
      if (mql) {
        if (typeof mql.removeEventListener === "function") {
          mql.removeEventListener("change", handleMotionChange);
        } else if (typeof mql.removeListener === "function") {
          mql.removeListener(handleMotionChange);
        }
      }
    };
  }, [animate]);

  const frameGlyph = ASCII_LOADER_FRAMES[frameIndex];
  const resolvedAriaLabel = ariaLabel || label || "Loading content";

  if (variant === "overlay") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={resolvedAriaLabel}
        data-ascii="skip"
        data-ascii-loader="overlay"
        data-testid={testId}
        style={UNIFORM_WHITE_STYLE}
        className={`pointer-events-none absolute inset-0 z-30 bg-black/75 flex flex-col items-center justify-center gap-2 p-2.5 text-center font-mono tabular-nums text-[var(--foreground)] select-none ${className}`}
      >
        <AsciiSkeleton
          variant={skeletonVariant}
          rows={rows ?? 3}
          width={blockWidth ?? (compact ? 72 : 100)}
          height={blockHeight ?? (compact ? 36 : 40)}
          animate={animate}
        />
        {label && (
          <div className="flex items-center justify-center gap-1.5 text-[10px] leading-none tracking-[0.18em] uppercase text-[var(--foreground)]">
            <span className="inline-block w-[6ch] text-center opacity-90" aria-hidden="true">
              {frameGlyph}
            </span>
            <span>{label}</span>
          </div>
        )}
      </div>
    );
  }

  if (variant === "panel") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={resolvedAriaLabel}
        data-ascii="skip"
        data-ascii-loader="panel"
        data-testid={testId}
        style={UNIFORM_WHITE_STYLE}
        className={`border border-white/25 bg-[#0d0d14] flex flex-col items-center justify-center gap-3 p-6 text-center font-mono tabular-nums text-[var(--foreground)] select-none ${className}`}
      >
        {label && (
          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm tracking-[0.2em] uppercase text-[var(--foreground)]">
            <span className="inline-block w-[6ch] text-center opacity-90" aria-hidden="true">
              {frameGlyph}
            </span>
            <span>{label}</span>
          </div>
        )}
        <AsciiSkeleton
          variant={skeletonVariant}
          lines={lines}
          widths={widths ?? ["88%", "72%", "56%"]}
          animate={animate}
          className="w-full max-w-md opacity-90"
        />
        {subtitle && (
          <span className="text-xs text-white/75 tracking-wide">{subtitle}</span>
        )}
      </div>
    );
  }

  if (variant === "viewport") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={resolvedAriaLabel}
        data-ascii="skip"
        data-ascii-loader="viewport"
        data-testid={testId}
        style={UNIFORM_WHITE_STYLE}
        className={`w-full h-full min-h-[160px] flex flex-col items-center justify-center gap-2.5 p-5 text-center font-mono tabular-nums text-[var(--foreground)] select-none ${className}`}
      >
        <AsciiSkeleton
          variant={skeletonVariant}
          lines={lines}
          widths={widths ?? ["140px", "96px"]}
          animate={animate}
        />
        {label && (
          <div className="flex items-center justify-center gap-1.5 text-[11px] tracking-[0.16em] uppercase text-[var(--foreground)]">
            <span className="inline-block w-[6ch] text-center opacity-90" aria-hidden="true">
              {frameGlyph}
            </span>
            <span>{label}</span>
          </div>
        )}
        {subtitle && (
          <span className="text-[10px] text-white/70 tracking-wider">{subtitle}</span>
        )}
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <span
        role="status"
        aria-live="polite"
        aria-label={resolvedAriaLabel}
        data-ascii="skip"
        data-ascii-loader="inline"
        data-testid={testId}
        style={UNIFORM_WHITE_STYLE}
        className={`inline-flex items-center gap-2 font-mono tabular-nums text-xs text-[var(--foreground)] select-none ${className}`}
      >
        {label && (
          <span className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.16em] uppercase text-[var(--foreground)]">
            <span className="inline-block w-[6ch] text-center opacity-90" aria-hidden="true">
              {frameGlyph}
            </span>
            <span>{label}</span>
          </span>
        )}
        <AsciiSkeleton
          variant={skeletonVariant}
          lines={lines}
          widths={widths ?? ["72px"]}
          animate={animate}
        />
      </span>
    );
  }

  // Default: "list" variant for admin lists, grids, and detail skeletons
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={resolvedAriaLabel}
      data-ascii="skip"
      data-ascii-loader="list"
      data-testid={testId}
      style={UNIFORM_WHITE_STYLE}
      className={`w-full border border-white/15 bg-black/45 font-mono tabular-nums text-[var(--foreground)] select-none ${
        compact ? "p-3 space-y-2" : "p-4 space-y-3"
      } ${className}`}
    >
      {label && (
        <div className="flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-[var(--foreground)]">
          <span className="inline-block w-[6ch] text-center opacity-90" aria-hidden="true">
            {frameGlyph}
          </span>
          <span>{label}</span>
        </div>
      )}
      <AsciiSkeleton
        variant={skeletonVariant}
        lines={lines}
        widths={widths}
        animate={animate}
        className="w-full"
      />
    </div>
  );
}

export default AsciiLoader;
