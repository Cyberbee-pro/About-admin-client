"use client";

import React from "react";
import { LogLevel } from "@/lib/api/types";

export function getLogStatusColorVar(level: LogLevel, statusCode: number): string {
  if (level === "ERROR" || statusCode >= 500) {
    return "var(--eva-red)";
  }
  if (level === "WARN" || statusCode >= 400) {
    return "var(--eva-orange)";
  }
  return "var(--eva-teal)";
}

export function getLogLevelTextClass(level: LogLevel): string {
  if (level === "ERROR") return "text-eva-red border-eva-red/60 bg-eva-red/15";
  if (level === "WARN") return "text-eva-orange border-eva-orange/60 bg-eva-orange/15";
  return "text-eva-teal border-eva-teal/60 bg-eva-teal/15";
}

export function getHttpStatusTextClass(statusCode: number): string {
  if (statusCode >= 500) return "text-eva-red";
  if (statusCode >= 400) return "text-eva-orange";
  return "text-eva-teal";
}

export interface OpIndIconProps {
  level: LogLevel;
  statusCode: number;
  width?: number;
  height?: number;
  rotateDeg?: number;
  className?: string;
}

/**
 * NERV slanted parallelogram `op-ind` status indicator matching `indicator_norm_v.svg`.
 */
export function OpIndIcon({
  level,
  statusCode,
  width = 16,
  height = 14,
  rotateDeg = 0,
  className = "",
}: OpIndIconProps) {
  const fillColor = getLogStatusColorVar(level, statusCode);
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 14 13"
      fill="none"
      aria-hidden="true"
      className={className}
      style={rotateDeg ? { transform: `rotate(${rotateDeg}deg)` } : undefined}
    >
      <rect
        width="14.4766"
        height="6.01041"
        transform="matrix(0.5 0.866025 -1 0 6.01043 0)"
        fill={fillColor}
      />
      <rect
        width="3.94817"
        height="1.97408"
        transform="matrix(0.5 0.866025 -1 0 6.01043 0)"
        fill={level === "WARN" ? "var(--eva-teal)" : "var(--eva-amber)"}
      />
    </svg>
  );
}
