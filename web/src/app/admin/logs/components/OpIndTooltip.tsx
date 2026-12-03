"use client";

import React from "react";
import {
  autoUpdate,
  flip,
  offset,
  shift,
  useClientPoint,
  useFloating,
  useHover,
  useInteractions,
} from "@floating-ui/react";

export interface OpIndTooltipPayload {
  kind: "log" | "bridge" | "overflow";
  accentColorVar: string;
  primaryText: string;
  secondaryText?: string;
}

export interface OpIndTooltipProps {
  payload: OpIndTooltipPayload | null;
  pointerPoint: { x: number; y: number } | null;
}

/**
 * Cursor-following NERV floating tooltip powered by `@floating-ui/react`
 * (`useFloating`, `useClientPoint`, `useHover`, `offset`, `flip`, `shift`).
 */
export function OpIndTooltip({ payload, pointerPoint }: OpIndTooltipProps) {
  const isOpen = Boolean(payload && pointerPoint);

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    placement: "top",
    middleware: [offset(14), flip(), shift({ padding: 10 })],
    whileElementsMounted: autoUpdate,
  });

  const clientPoint = useClientPoint(context, {
    enabled: isOpen,
    x: pointerPoint?.x ?? null,
    y: pointerPoint?.y ?? null,
  });
  const hover = useHover(context, { enabled: isOpen });
  const { getFloatingProps } = useInteractions([hover, clientPoint]);

  if (!isOpen || !payload) {
    return null;
  }

  return (
    <div
      ref={(node) => {
        refs.setFloating(node);
      }}
      style={floatingStyles}
      role="tooltip"
      data-testid="op-ind-floating-tooltip"
      {...getFloatingProps({
        className:
          "pointer-events-none fixed z-50 px-3 py-1.5 border border-eva-orange bg-[#0d0d14]/95 shadow-2xl font-mono text-xs text-white max-w-[90vw] sm:max-w-lg",
      })}
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-block w-2.5 h-2.5 shrink-0"
          style={{ backgroundColor: payload.accentColorVar }}
          aria-hidden="true"
        />
        <span className="font-semibold tracking-wide text-white break-all">
          {payload.primaryText}
        </span>
      </div>
      {payload.secondaryText && (
        <div className="mt-0.5 pl-4 text-[11px] text-white/70 truncate">
          {payload.secondaryText}
        </div>
      )}
    </div>
  );
}
