"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ILogEntry } from "@/lib/api/types";
import {
  computeCompactCircuitGeometry,
  computeDynamicBarsPerColumn,
  computeSlidingWindowSlots,
  DEFAULT_BARS_PER_COLUMN,
} from "../circuitLayout";
import { formatUtcTimeShort } from "../logsService";
import {
  RealEndNodePentsSvg,
  RealPentSetSvg,
  RealStatHazzSvg,
  RealStatPlusPlusSvg,
  RealStatSvg,
} from "./LogsSvgAssets";
import { OpIndTooltip, OpIndTooltipPayload } from "./OpIndTooltip";

export interface LogsCompactCircuitViewProps {
  logs: ILogEntry[];
  filterKey: string;
  datasetVersion: number;
  loadedPage: number;
  totalPages: number;
  isLoadingOlder: boolean;
  onLoadOlder: () => void;
  onSelectLog: (entry: ILogEntry) => void;
  initialExpandedMonths?: Record<string, boolean>;
}

export function LogsCompactCircuitView({
  logs,
  filterKey,
  datasetVersion,
  loadedPage,
  totalPages,
  isLoadingOlder,
  onLoadOlder,
  onSelectLog,
  initialExpandedMonths = {},
}: LogsCompactCircuitViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [barsPerColumn, setBarsPerColumn] = useState(DEFAULT_BARS_PER_COLUMN);
  const [containerWidth, setContainerWidth] = useState(0);
  const [expandedMonths, setExpandedMonths] =
    useState<Record<string, boolean>>(initialExpandedMonths);
  const [windowStartIdx, setWindowStartIdx] = useState(0);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltipPayload, setTooltipPayload] = useState<OpIndTooltipPayload | null>(null);
  const [pointerPoint, setPointerPoint] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const updateSize = () => {
      const nextBars = computeDynamicBarsPerColumn(el.clientHeight);
      setBarsPerColumn((prev) => (prev !== nextBars ? nextBars : prev));
      const nextWidth = Math.max(0, Math.floor(el.clientWidth));
      setContainerWidth((prev) => (prev !== nextWidth ? nextWidth : prev));
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const geometry = useMemo(
    () =>
      computeCompactCircuitGeometry({
        logs,
        filterKey,
        datasetVersion,
        barsPerColumn,
        expandedMonths,
      }),
    [logs, filterKey, datasetVersion, barsPerColumn, expandedMonths]
  );

  const windowSlots = useMemo(
    () => computeSlidingWindowSlots(geometry.months.length, windowStartIdx),
    [geometry.months.length, windowStartIdx]
  );

  const handleToggleMonthExpand = (monthKey: string) => {
    setExpandedMonths((prev) => ({
      ...prev,
      [monthKey]: !prev[monthKey],
    }));
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      if (!e.shiftKey || Math.abs(e.deltaY) === 0) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };

    el.addEventListener("wheel", handleNativeWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleNativeWheel);
    };
  }, []);

function getHexPointsString(cx: number, cy: number, r: number): string {
  const dx = r * 0.866;
  const dy = r * 0.5;
  return [
    `${cx.toFixed(1)},${(cy - r).toFixed(1)}`,
    `${(cx + dx).toFixed(1)},${(cy - dy).toFixed(1)}`,
    `${(cx + dx).toFixed(1)},${(cy + dy).toFixed(1)}`,
    `${cx.toFixed(1)},${(cy + r).toFixed(1)}`,
    `${(cx - dx).toFixed(1)},${(cy + dy).toFixed(1)}`,
    `${(cx - dx).toFixed(1)},${(cy - dy).toFixed(1)}`,
  ].join(" ");
}

  const hasMorePages = loadedPage < totalPages;
  const hasNextContinuation = hasMorePages || geometry.months.length > 4;
  const maxMonthFocus = Math.max(0, geometry.months.length - 1);
  const canSlideRight = windowStartIdx < maxMonthFocus;

  const handleLoadNext = () => {
    const nextIdx = Math.min(maxMonthFocus, windowStartIdx + 1);
    setWindowStartIdx(nextIdx);

    const container = scrollContainerRef.current;
    const targetMonth = geometry.months[nextIdx];
    if (container && targetMonth && typeof container.scrollTo === "function") {
      container.scrollTo({
        left: Math.max(0, targetMonth.startX - 52),
        behavior: "smooth",
      });
    }

    if (nextIdx >= maxMonthFocus && hasMorePages && !isLoadingOlder) {
      onLoadOlder();
    }
  };

  const showLogTooltip = (
    e: React.MouseEvent<SVGGElement>,
    entry: ILogEntry,
    colorVar: string
  ) => {
    const visits = entry.visits ?? 1;
    const visitsSuffix = visits > 1 ? ` · ×${visits}` : "";
    const timeStr = formatUtcTimeShort(entry.timestamp);
    setHoveredId(entry._id);
    setPointerPoint({ x: e.clientX, y: e.clientY });
    setTooltipPayload({
      kind: "log",
      accentColorVar: colorVar,
      primaryText: `[${entry.level}] · ${timeStr} UTC · ${entry.method} ${entry.endpoint} · ${entry.statusCode}${visitsSuffix}`,
      secondaryText: entry.message,
    });
  };

  const updatePointerPoint = (e: React.MouseEvent<SVGGElement>) => {
    setPointerPoint({ x: e.clientX, y: e.clientY });
  };

  const clearTooltip = () => {
    setHoveredId(null);
    setTooltipPayload(null);
    setPointerPoint(null);
  };

  const renderedSvgWidth = Math.max(geometry.svgWidth, containerWidth);
  const trailingTerminalPath = useMemo(() => {
    if (geometry.months.length === 0) return "";
    const last = geometry.months[geometry.months.length - 1];
    const parts = [
      `M ${last.terminalX} ${last.terminalY}`,
      `L ${geometry.trailingExitCornerX} ${last.terminalY}`,
    ];
    if (last.terminalY !== geometry.topY) {
      parts.push(`L ${geometry.trailingExitCornerX} ${geometry.topY}`);
    }
    parts.push(`L ${renderedSvgWidth} ${geometry.topY}`);
    return parts.join(" ");
  }, [geometry, renderedSvgWidth]);

  return (
    <div
      data-testid="logs-compact-viewport"
      className="h-[calc(100vh-13.5rem)] min-h-[480px] flex flex-col justify-between bg-black"
    >
      {/* Left-Anchored Horizontally Scrollable Procedural SVG Circuit Canvas */}
      <div
        ref={scrollContainerRef}
        data-testid="logs-compact-scroll-container"
        className="flex-1 min-h-[420px] flex items-start justify-start overflow-x-auto overflow-y-hidden eva-custom-scrollbar select-none"
      >
        <svg
          width={renderedSvgWidth}
          height={geometry.svgHeight}
          viewBox={`0 0 ${renderedSvgWidth} ${geometry.svgHeight}`}
          preserveAspectRatio="xMinYMin meet"
          role="img"
          aria-label="Compact procedural circuit timeline of system logs"
          data-testid="logs-compact-svg"
          data-cache-key={geometry.cacheKey}
          className="block shrink-0"
        >
          {/* Month spines, corner hexes, real stat.svg bars, and stat++.svg overflow nodes */}
          {geometry.months.map((month) => (
            <g
              key={month.monthKey}
              data-testid={`circuit-month-${month.monthKey}`}
              data-columns={month.columns.length}
            >
              {/* Month Title above first column */}
              <text
                x={month.labelX}
                y={36}
                textAnchor="middle"
                fill="#ffffff"
                className="font-exo2 font-mono text-[22px] tracking-wide"
              >
                {month.label}
              </text>

              {/* Serpentine orange trace spine */}
              <path
                d={month.spinePathD}
                fill="none"
                stroke="#FA850D"
                strokeWidth="2.5"
              />

              {/* Hollow hexagonal start / turn / end nodes */}
              {month.hexNodes.map((hex, hIdx) => (
                <polygon
                  key={`${month.monthKey}-hex-${hIdx}`}
                  points={getHexPointsString(hex.x, hex.y, hex.r)}
                  fill="#000000"
                  stroke="#FA850D"
                  strokeWidth="2.2"
                />
              ))}

              {/* Individual log nodes rendered using real stat.svg geometry */}
              {month.columns.map((col) =>
                col.bars.map((bar) => {
                  const isHovered = hoveredId === bar.id;
                  return (
                    <g
                      key={bar.id}
                      transform={`translate(${bar.x - 19}, ${bar.y - 19})`}
                      role="button"
                      tabIndex={0}
                      data-circuit-log-id={bar.id}
                      aria-label={`${bar.entry.level} ${bar.entry.method} ${bar.entry.endpoint} ${bar.entry.statusCode}`}
                      className="cursor-pointer focus:outline-none"
                      onMouseEnter={(e) => showLogTooltip(e, bar.entry, bar.colorVar)}
                      onMouseMove={updatePointerPoint}
                      onMouseLeave={clearTooltip}
                      onClick={() => onSelectLog(bar.entry)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectLog(bar.entry);
                        }
                      }}
                    >
                      <RealStatSvg
                        width={38}
                        height={38}
                        fillColor={bar.colorVar}
                        cornerColor={bar.cornerColorVar}
                        isHovered={isHovered}
                      />
                    </g>
                  );
                })
              )}

              {/* Overflow op-ind rendered using real stat++.svg after 3rd column */}
              {month.overflowNode && (
                <g
                  transform={`translate(${month.overflowNode.x - 27}, ${month.overflowNode.y - 19.5})`}
                  role="button"
                  tabIndex={0}
                  data-testid={`overflow-op-ind-${month.monthKey}`}
                  aria-expanded={month.overflowNode.isExpanded}
                  aria-label={
                    month.overflowNode.isExpanded
                      ? `Collapse extra columns for ${month.monthKey}`
                      : `Expand ${month.monthKey} inline for +${month.overflowNode.maxExtraColumns} columns`
                  }
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={(e) => {
                    const ov = month.overflowNode!;
                    setHoveredId(`ov-${month.monthKey}`);
                    setPointerPoint({ x: e.clientX, y: e.clientY });
                    setTooltipPayload({
                      kind: "overflow",
                      accentColorVar: "var(--eva-purple)",
                      primaryText: ov.isExpanded
                        ? `${month.monthKey} · Click to collapse extra columns`
                        : `${month.monthKey} · +${ov.maxExtraColumns} columns max (${ov.hiddenCount} additional logs)`,
                      secondaryText: `Total in month: ${month.stats.totalEntries}`,
                    });
                  }}
                  onMouseMove={updatePointerPoint}
                  onMouseLeave={clearTooltip}
                  onClick={() => handleToggleMonthExpand(month.monthKey)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleToggleMonthExpand(month.monthKey);
                    }
                  }}
                >
                  <RealStatPlusPlusSvg
                    width={54}
                    height={39}
                    isHovered={hoveredId === `ov-${month.monthKey}`}
                  />
                </g>
              )}
            </g>
          ))}

          {/* Inter-month stepped connectors + pent-set.svg clusters + stat -- hazz.svg separators */}
          {geometry.bridges.map((bridge) => (
            <g key={bridge.id} data-testid={`circuit-bridge-${bridge.monthKey}`}>
              <path
                d={bridge.pathD}
                fill="none"
                stroke="#FA850D"
                strokeWidth="2.5"
              />
              {bridge.pentAnchors.map((pt, idx) => (
                <g
                  key={`${bridge.id}-pent-${idx}`}
                  data-testid={idx === 0 ? `pent-set-${bridge.monthKey}` : undefined}
                >
                  <RealPentSetSvg
                    x={pt.x - 29}
                    y={pt.y - 22}
                    width={40}
                    height={44}
                  />
                </g>
              ))}
              <g
                transform={`translate(${bridge.separatorX - 33}, ${bridge.separatorY - 34})`}
                data-testid={`circuit-bridge-separator-${bridge.monthKey}`}
                className="cursor-help"
                onMouseEnter={(e) => {
                  setHoveredId(bridge.id);
                  setPointerPoint({ x: e.clientX, y: e.clientY });
                  setTooltipPayload({
                    kind: "bridge",
                    accentColorVar: bridge.separatorColorVar,
                    primaryText: bridge.summaryText,
                    secondaryText: "Month Transition Separator",
                  });
                }}
                onMouseMove={updatePointerPoint}
                onMouseLeave={clearTooltip}
              >
                <RealStatHazzSvg
                  width={66}
                  height={68}
                  fillColor={bridge.separatorColorVar}
                  isHovered={hoveredId === bridge.id}
                />
              </g>
            </g>
          ))}

          {/* Trailing exit connector rising to topY and extending cleanly to the full right edge */}
          {trailingTerminalPath && (
            <g data-testid="circuit-trailing-terminal">
              <path
                d={trailingTerminalPath}
                fill="none"
                stroke="#FA850D"
                strokeWidth="2.5"
              />
              {geometry.trailingExitStartY !== geometry.topY && (
                <polygon
                  points={getHexPointsString(
                    geometry.trailingExitCornerX,
                    geometry.trailingExitStartY,
                    9
                  )}
                  fill="#000000"
                  stroke="#FA850D"
                  strokeWidth="2.2"
                />
              )}
              {geometry.trailingClusterPoint &&
                (hasNextContinuation ? (
                  <g data-testid="end-node-pents">
                    <RealEndNodePentsSvg
                      x={geometry.trailingClusterPoint.x - 30}
                      y={geometry.trailingClusterPoint.y - 34}
                      width={78}
                      height={67}
                    />
                  </g>
                ) : (
                  <g
                    data-testid={`pent-set-${geometry.months[geometry.months.length - 1]?.monthKey ?? "end"}`}
                  >
                    <RealPentSetSvg
                      x={geometry.trailingClusterPoint.x - 29}
                      y={geometry.trailingClusterPoint.y - 22}
                      width={40}
                      height={44}
                    />
                  </g>
                ))}
            </g>
          )}
        </svg>
      </div>

      {/* Bottom Bar: 5-slot Sliding Window Indicator ([*]-[*]-[*]-[*]-[X]) & Load next>>>>>>>>>>>> */}
      <div className="pt-2 pb-1 flex flex-wrap items-center justify-between gap-3 font-mono text-xs sm:text-sm">
        <div className="flex items-center gap-3 text-white/65">
          <div
            data-testid="sliding-window-indicator"
            aria-label="5-slot sliding month window"
            className="flex items-center gap-1 text-xs"
          >
            {windowSlots.map((slot, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-eva-orange/70">-</span>}
                <span
                  className={
                    slot === "cursor"
                      ? "text-eva-teal font-bold"
                      : slot === "active"
                      ? "text-eva-orange"
                      : "text-white/30"
                  }
                >
                  {slot === "cursor" ? "[X]" : slot === "active" ? "[*]" : "[ ]"}
                </span>
              </React.Fragment>
            ))}
          </div>
          <span className="hidden sm:inline text-[11px] text-white/45">
            Trackpad or Shift+Scroll to pan · Hover op-ind for telemetry · Click node to inspect
          </span>
        </div>

        <button
          type="button"
          data-testid="logs-load-next-btn"
          onClick={handleLoadNext}
          disabled={isLoadingOlder || (!hasMorePages && !canSlideRight)}
          className="font-mono text-base sm:text-xl text-white hover:text-eva-teal disabled:text-white/35 tracking-wide cursor-pointer disabled:cursor-default transition-colors"
        >
          {isLoadingOlder ? "Loading next>>>>>>>>>>>>" : "Load next>>>>>>>>>>>>"}
        </button>
      </div>

      <OpIndTooltip payload={tooltipPayload} pointerPoint={pointerPoint} />
    </div>
  );
}
