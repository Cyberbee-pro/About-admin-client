import { ILogEntry, LogLevel } from "@/lib/api/types";
import { buildChronologicalMonthBuckets, UtcMonthBucket } from "./logsService";
import { getLogStatusColorVar } from "./components/OpIndIcon";

export const DEFAULT_BARS_PER_COLUMN = 8;
export const BASE_MONTH_COLUMNS = 3;
export const MAX_EXPANDED_COLUMNS = 5; // +2 columns max when expanded
export const TOP_Y = 58;
export const BAR_START_OFFSET = 44;
export const BOTTOM_MARGIN_PX = 40;
export const COLUMN_SPACING_PX = 76;
export const BAR_PITCH_PX = 36;
export const MONTH_GAP_PX = 186;

export interface HexPoint {
  x: number;
  y: number;
  r: number;
  variant?: "large" | "mini";
}

export interface CircuitBarNode {
  id: string;
  entry: ILogEntry;
  x: number;
  y: number;
  colorVar: string;
  cornerColorVar: string;
}

export interface CircuitColumnNode {
  colIndex: number;
  x: number;
  topY: number;
  bottomY: number;
  direction: "down" | "up";
  bars: CircuitBarNode[];
}

export interface OverflowOpIndNode {
  monthKey: string;
  x: number;
  y: number;
  isExpanded: boolean;
  hiddenCount: number;
  maxExtraColumns: number;
}

export interface CircuitMonthLayout {
  monthIndex: number;
  monthKey: string;
  label: string;
  year: string;
  startX: number;
  endX: number;
  terminalX: number;
  terminalY: number;
  exitPentX: number;
  exitPentY: number;
  entryHexX: number;
  entryHexY: number;
  labelX: number;
  columns: CircuitColumnNode[];
  spinePathD: string;
  hexNodes: HexPoint[];
  overflowNode: OverflowOpIndNode | null;
  highestSeverity: LogLevel;
  stats: {
    totalEntries: number;
    errCount: number;
    warnCount: number;
  };
}

export interface CircuitBridgeNode {
  id: string;
  monthKey: string;
  pathD: string;
  riserX: number;
  terminalY: number;
  topY: number;
  separatorX: number;
  separatorY: number;
  separatorColorVar: string;
  cornerHexes: HexPoint[];
  pentAnchors: Array<{ x: number; y: number }>;
  summaryText: string;
}

export interface CompactCircuitGeometry {
  cacheKey: string;
  svgWidth: number;
  svgHeight: number;
  topY: number;
  midY: number;
  bottomY: number;
  barsPerColumn: number;
  months: CircuitMonthLayout[];
  bridges: CircuitBridgeNode[];
  trailingExitCornerX: number;
  trailingExitStartY: number;
  trailingClusterPoint: { x: number; y: number } | null;
  trailingTerminalPathD: string;
}

export interface CircuitBarTiming {
  delayMs: number;
  step: number;
  localIndex: number;
}

export interface CompactCircuitMonthTiming {
  monthKey: string;
  reverseOrder: number;
  spineDelayMs: number;
  spineDurationMs: number;
  barStartDelayMs: number;
  barStepMs: number;
  overflowDelayMs: number | null;
  overflowStep: number | null;
  hexDelayMs: number[];
}

export interface CompactCircuitBridgeTiming {
  bridgeId: string;
  monthKey: string;
  pathDelayMs: number;
  pathDurationMs: number;
  pentDelayMs: number;
  separatorDelayMs: number;
  hexDelayMs: number;
}

export interface CompactCircuitBuildTimeline {
  trailingDelayMs: number;
  trailingDurationMs: number;
  endNodePentsDelayMs: number;
  trailingHexDelayMs: number;
  monthTimingByKey: Map<string, CompactCircuitMonthTiming>;
  bridgeTimingById: Map<string, CompactCircuitBridgeTiming>;
  barTimingById: Map<string, CircuitBarTiming>;
}

/**
 * Returns true when running in a browser environment supporting CSS animations
 * and the user has not requested `prefers-reduced-motion: reduce`.
 */
export function canAnimateNervTransitions(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.getComputedStyle !== "function"
  ) {
    return false;
  }
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return false;
  }
  return true;
}

/**
 * Computes reverse collapse stagger delay (tail bar -> collapsed cutoff) when
 * folding an expanded month back to `BASE_MONTH_COLUMNS`.
 */
export function computeCompactCollapseExtinguishDelayMs(
  localIndex: number,
  startBarIndex: number,
  totalVisibleInMonth: number
): { barDelayMs: number; totalCollapseMs: number } {
  const collapsingCount = Math.max(0, totalVisibleInMonth - startBarIndex);
  if (collapsingCount <= 0) {
    return { barDelayMs: 0, totalCollapseMs: 220 };
  }
  const stepMs =
    collapsingCount <= 1
      ? 0
      : Math.max(6, Math.min(18, Math.floor(160 / (collapsingCount - 1))));
  const reverseOrder = Math.max(0, totalVisibleInMonth - 1 - localIndex);
  const maxBarDelayMs = (collapsingCount - 1) * stepMs;
  return {
    barDelayMs: reverseOrder * stepMs,
    totalCollapseMs: maxBarDelayMs + 220,
  };
}

/**
 * Reverses an orthogonal `M x y L x y ...` polyline string so SVG `stroke-dashoffset`
 * animation draws right-to-left while keeping identical geometric coordinates.
 */
export function reversePolylinePathD(pathD: string): string {
  const points = pathD
    .trim()
    .split(/(?=[ML])/)
    .map((segment) => segment.trim().replace(/^[ML]\s*/, ""))
    .filter(Boolean);
  if (points.length <= 1) return pathD;
  const reversed = points.reverse();
  return reversed
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt}`)
    .join(" ");
}

/**
 * Computes deterministic right-to-left light-strip flow delays and per-bar sequential
 * `op-ind` ignition delays aligned to month trace arrival.
 */
export function computeCompactCircuitBuildTimeline(
  geometry: CompactCircuitGeometry
): CompactCircuitBuildTimeline {
  const monthTimingByKey = new Map<string, CompactCircuitMonthTiming>();
  const bridgeTimingById = new Map<string, CompactCircuitBridgeTiming>();
  const barTimingById = new Map<string, CircuitBarTiming>();

  const trailingDelayMs = 0;
  const trailingDurationMs = 220;
  const endNodePentsDelayMs = 95;
  const trailingHexDelayMs = 155;

  const monthCount = geometry.months.length;
  const monthStepMs =
    monthCount <= 1
      ? 0
      : monthCount <= 3
      ? 280
      : Math.max(120, Math.floor(820 / monthCount));
  const spineDurationMs =
    monthCount <= 3 ? 300 : Math.max(170, Math.round(monthStepMs * 0.95));
  const bridgeDurationMs =
    monthCount <= 3 ? 170 : Math.max(115, Math.round(monthStepMs * 0.6));

  let globalBarStep = 0;

  // Iterate right -> left so rightmost months energize earliest
  for (let mIdx = monthCount - 1; mIdx >= 0; mIdx -= 1) {
    const month = geometry.months[mIdx];
    const reverseOrder = monthCount - 1 - mIdx;
    const spineDelayMs = 190 + reverseOrder * monthStepMs;
    const barStartDelayMs = spineDelayMs + 45;

    const visibleBars: CircuitBarNode[] = [];
    for (const col of month.columns) {
      for (const bar of col.bars) {
        visibleBars.push(bar);
      }
    }

    const totalSlots = visibleBars.length + (month.overflowNode ? 1 : 0);
    const remainingBudgetMs = Math.max(280, 1450 - barStartDelayMs - 260);
    const barStepMs =
      totalSlots <= 1
        ? 20
        : Math.max(6, Math.min(22, Math.floor(remainingBudgetMs / totalSlots)));

    visibleBars.forEach((bar, localIdx) => {
      barTimingById.set(bar.id, {
        delayMs: barStartDelayMs + localIdx * barStepMs,
        step: globalBarStep,
        localIndex: localIdx,
      });
      globalBarStep += 1;
    });

    const overflowDelayMs = month.overflowNode
      ? barStartDelayMs + visibleBars.length * barStepMs
      : null;
    const overflowStep = month.overflowNode ? globalBarStep++ : null;

    const hexCount = month.hexNodes.length;
    const hexDelayMs = month.hexNodes.map((_, hIdx) => {
      const reverseFrac =
        hexCount <= 1 ? 0 : (hexCount - 1 - hIdx) / (hexCount - 1);
      return spineDelayMs + Math.round(reverseFrac * spineDurationMs * 0.85);
    });

    monthTimingByKey.set(month.monthKey, {
      monthKey: month.monthKey,
      reverseOrder,
      spineDelayMs,
      spineDurationMs,
      barStartDelayMs,
      barStepMs,
      overflowDelayMs,
      overflowStep,
      hexDelayMs,
    });
  }

  for (let bIdx = geometry.bridges.length - 1; bIdx >= 0; bIdx -= 1) {
    const bridge = geometry.bridges[bIdx];
    const rightMonth = geometry.months[bIdx + 1];
    const rightTiming = rightMonth
      ? monthTimingByKey.get(rightMonth.monthKey)
      : undefined;
    const pathDelayMs =
      (rightTiming ? rightTiming.spineDelayMs : 190) +
      Math.round(spineDurationMs * 0.65);

    bridgeTimingById.set(bridge.id, {
      bridgeId: bridge.id,
      monthKey: bridge.monthKey,
      pathDelayMs,
      pathDurationMs: bridgeDurationMs,
      pentDelayMs: pathDelayMs + Math.round(bridgeDurationMs * 0.25),
      separatorDelayMs: pathDelayMs + Math.round(bridgeDurationMs * 0.55),
      hexDelayMs: pathDelayMs + Math.round(bridgeDurationMs * 0.85),
    });
  }

  return {
    trailingDelayMs,
    trailingDurationMs,
    endNodePentsDelayMs,
    trailingHexDelayMs,
    monthTimingByKey,
    bridgeTimingById,
    barTimingById,
  };
}

export type WindowSlotKind = "active" | "cursor" | "empty";

const circuitGeometryCache = new Map<string, CompactCircuitGeometry>();

export function clearCompactCircuitGeometryCache(): void {
  circuitGeometryCache.clear();
}

export function computeDynamicBarsPerColumn(containerHeight: number): number {
  if (!Number.isFinite(containerHeight) || containerHeight <= 0) {
    return DEFAULT_BARS_PER_COLUMN;
  }
  const usableHeight = containerHeight - TOP_Y - BAR_START_OFFSET - BOTTOM_MARGIN_PX;
  return Math.max(4, Math.min(12, Math.floor(usableHeight / BAR_PITCH_PX)));
}

export function buildCompactCircuitCacheKey(params: {
  filterKey: string;
  datasetVersion: number;
  barsPerColumn: number;
  expandedMonths: Record<string, boolean>;
}): string {
  const expandedKeys = Object.keys(params.expandedMonths)
    .filter((k) => params.expandedMonths[k])
    .sort()
    .join(",");
  return `${params.filterKey}|v${params.datasetVersion}|b${params.barsPerColumn}|exp:${expandedKeys}`;
}

export function getMonthHighestSeverity(logs: ILogEntry[]): {
  highestSeverity: LogLevel;
  errCount: number;
  warnCount: number;
} {
  let errCount = 0;
  let warnCount = 0;
  for (const entry of logs) {
    if (entry.level === "ERROR" || entry.statusCode >= 500) {
      errCount += 1;
    } else if (entry.level === "WARN" || entry.statusCode >= 400) {
      warnCount += 1;
    }
  }
  const highestSeverity: LogLevel =
    errCount > 0 ? "ERROR" : warnCount > 0 ? "WARN" : "INFO";
  return { highestSeverity, errCount, warnCount };
}

export function computeCompactCircuitGeometry(params: {
  logs: ILogEntry[];
  filterKey: string;
  datasetVersion: number;
  barsPerColumn: number;
  expandedMonths: Record<string, boolean>;
}): CompactCircuitGeometry {
  const cacheKey = buildCompactCircuitCacheKey(params);
  const cached = circuitGeometryCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const buckets: UtcMonthBucket[] = buildChronologicalMonthBuckets(params.logs);
  const barsPerCol = Math.max(1, params.barsPerColumn);

  const topY = TOP_Y;
  const barStartOffset = BAR_START_OFFSET;
  const spanHeight = Math.max(barsPerCol * BAR_PITCH_PX + 52, 220);
  const bottomY = topY + spanHeight;
  const svgHeight = bottomY + BOTTOM_MARGIN_PX;

  const months: CircuitMonthLayout[] = [];
  const bridges: CircuitBridgeNode[] = [];

  let cursorX = 56;
  let entryAtTop: boolean = true;
  const multipleYears = new Set(buckets.map((b) => b.year)).size > 1;

  for (let mIdx = 0; mIdx < buckets.length; mIdx += 1) {
    const bucket = buckets[mIdx];
    const totalInMonth = bucket.logs.length;
    const isExpanded = Boolean(params.expandedMonths[bucket.monthKey]);
    const hasMoreThanBase = totalInMonth > BASE_MONTH_COLUMNS * barsPerCol;

    const maxSlots = (isExpanded ? MAX_EXPANDED_COLUMNS : BASE_MONTH_COLUMNS) * barsPerCol;
    const visibleCap = hasMoreThanBase
      ? Math.min(totalInMonth, maxSlots - 1)
      : maxSlots;
    const visibleLogs = bucket.logs.slice(0, visibleCap);
    const totalSlotsUsed = hasMoreThanBase ? visibleLogs.length + 1 : Math.max(1, visibleLogs.length);

    const colCount = Math.min(
      isExpanded ? MAX_EXPANDED_COLUMNS : BASE_MONTH_COLUMNS,
      Math.max(1, Math.ceil(totalSlotsUsed / barsPerCol))
    );

    const startX = cursorX;
    const entryY = entryAtTop ? topY : bottomY;
    const columns: CircuitColumnNode[] = [];
    const hexNodes: HexPoint[] = [];

    for (let c = 0; c < colCount; c += 1) {
      const colX = startX + c * COLUMN_SPACING_PX;
      const isDown = entryAtTop ? c % 2 === 0 : c % 2 === 1;
      const direction: "down" | "up" = isDown ? "down" : "up";
      const slice = visibleLogs.slice(c * barsPerCol, (c + 1) * barsPerCol);

      const bars: CircuitBarNode[] = slice.map((entry, idx) => {
        const yPos =
          direction === "down"
            ? topY + barStartOffset + idx * BAR_PITCH_PX
            : bottomY - barStartOffset - idx * BAR_PITCH_PX;
        return {
          id: entry._id,
          entry,
          x: colX,
          y: yPos,
          colorVar: getLogStatusColorVar(entry.level, entry.statusCode),
          cornerColorVar: entry.level === "WARN" ? "var(--eva-teal)" : "var(--eva-amber)",
        };
      });

      columns.push({
        colIndex: c,
        x: colX,
        topY,
        bottomY,
        direction,
        bars,
      });

      if (direction === "down") {
        hexNodes.push({ x: colX, y: topY, r: 9, variant: "large" });
        hexNodes.push({ x: colX, y: bottomY, r: 9, variant: "large" });
      } else {
        hexNodes.push({ x: colX, y: bottomY, r: 9, variant: "large" });
        hexNodes.push({ x: colX, y: topY, r: 9, variant: "large" });
      }
    }

    // Build alternating vertical -> horizontal -> vertical serpentine trace path
    const spineSegments: string[] = [];
    spineSegments.push(`M ${startX} ${entryY}`);
    for (let c = 0; c < colCount; c += 1) {
      const colX = startX + c * COLUMN_SPACING_PX;
      const direction: "down" | "up" = (entryAtTop ? c % 2 === 0 : c % 2 === 1) ? "down" : "up";
      if (direction === "down") {
        spineSegments.push(`L ${colX} ${bottomY}`);
        if (c < colCount - 1) {
          spineSegments.push(`L ${colX + COLUMN_SPACING_PX} ${bottomY}`);
        }
      } else {
        spineSegments.push(`L ${colX} ${topY}`);
        if (c < colCount - 1) {
          spineSegments.push(`L ${colX + COLUMN_SPACING_PX} ${topY}`);
        }
      }
    }

    const lastColX = startX + (colCount - 1) * COLUMN_SPACING_PX;
    const lastColDown: boolean = entryAtTop ? (colCount - 1) % 2 === 0 : (colCount - 1) % 2 === 1;
    const terminalY: number = lastColDown ? bottomY : topY;

    // Always place stat++.svg on the vertical trace spine at slot index `visibleLogs.length`
    // immediately following the final rendered stat.svg bar (never on a horizontal turn wire).
    let overflowNode: OverflowOpIndNode | null = null;
    if (hasMoreThanBase) {
      const overflowSlotIdx = visibleLogs.length;
      const overflowColIdx = Math.min(
        colCount - 1,
        Math.floor(overflowSlotIdx / barsPerCol)
      );
      const overflowRowInCol = overflowSlotIdx % barsPerCol;
      const overflowColX = startX + overflowColIdx * COLUMN_SPACING_PX;
      const overflowDirIsDown = entryAtTop
        ? overflowColIdx % 2 === 0
        : overflowColIdx % 2 === 1;
      const overflowBarY = overflowDirIsDown
        ? topY + barStartOffset + overflowRowInCol * BAR_PITCH_PX
        : bottomY - barStartOffset - overflowRowInCol * BAR_PITCH_PX;

      overflowNode = {
        monthKey: bucket.monthKey,
        x: overflowColX,
        y: overflowBarY,
        isExpanded,
        hiddenCount: Math.max(0, totalInMonth - visibleLogs.length),
        maxExtraColumns: MAX_EXPANDED_COLUMNS - BASE_MONTH_COLUMNS,
      };
    }

    const severityInfo = getMonthHighestSeverity(bucket.logs);
    const labelText = multipleYears
      ? `${bucket.label} '${bucket.year.slice(2)}`
      : bucket.label;
    const labelX = startX + ((colCount - 1) * COLUMN_SPACING_PX) / 2;
    const bridgeRiserX = lastColX + Math.round(MONTH_GAP_PX * 0.48);

    const monthLayout: CircuitMonthLayout = {
      monthIndex: mIdx,
      monthKey: bucket.monthKey,
      label: labelText,
      year: bucket.year,
      startX,
      endX: lastColX,
      terminalX: lastColX,
      terminalY,
      exitPentX: bridgeRiserX,
      exitPentY: terminalY,
      entryHexX: startX,
      entryHexY: entryY,
      labelX,
      columns,
      spinePathD: spineSegments.join(" "),
      hexNodes,
      overflowNode,
      highestSeverity: severityInfo.highestSeverity,
      stats: {
        totalEntries: totalInMonth,
        errCount: severityInfo.errCount,
        warnCount: severityInfo.warnCount,
      },
    };
    months.push(monthLayout);

    // Single vertical inter-month riser at bridgeRiserX passing through stat -- hazz.svg (midY)
    // and pent-set.svg (topY), inverting the next month's entry polarity when terminalY === topY.
    const nextCursorX = lastColX + MONTH_GAP_PX;
    const nextEntryAtTop: boolean = terminalY !== topY;
    if (mIdx < buckets.length - 1) {
      const nextEntryX = nextCursorX;
      const bridgeMidY = Math.round((topY + bottomY) / 2);
      const nextEntryY = nextEntryAtTop ? topY : bottomY;
      const pathD =
        terminalY === bottomY
          ? [
              `M ${lastColX} ${bottomY}`,
              `L ${bridgeRiserX} ${bottomY}`,
              `L ${bridgeRiserX} ${topY}`,
              `L ${nextEntryX} ${topY}`,
            ].join(" ")
          : [
              `M ${lastColX} ${topY}`,
              `L ${bridgeRiserX} ${topY}`,
              `L ${bridgeRiserX} ${bottomY}`,
              `L ${nextEntryX} ${nextEntryY}`,
            ].join(" ");

      const separatorColorVar =
        severityInfo.highestSeverity === "ERROR"
          ? "var(--eva-red)"
          : severityInfo.highestSeverity === "WARN"
          ? "var(--eva-orange)"
          : "var(--eva-teal)";

      bridges.push({
        id: `bridge-${bucket.monthKey}`,
        monthKey: bucket.monthKey,
        pathD,
        riserX: bridgeRiserX,
        terminalY,
        topY,
        separatorX: bridgeRiserX,
        separatorY: bridgeMidY,
        separatorColorVar,
        cornerHexes: [{ x: bridgeRiserX, y: bottomY, r: 9, variant: "large" }],
        pentAnchors: [{ x: bridgeRiserX, y: topY }],
        summaryText: `${bucket.monthKey} · ${totalInMonth} entries · ${severityInfo.errCount} ERR · ${severityInfo.warnCount} WARN`,
      });
    }

    cursorX = nextCursorX;
    entryAtTop = nextEntryAtTop;
  }

  // Trailing exit riser halfway up to midY + horizontal line extending all the way to the right edge
  const midY = Math.round((topY + bottomY) / 2);
  let trailingExitCornerX = 0;
  let trailingExitStartY = midY;
  let trailingClusterPoint: { x: number; y: number } | null = null;
  let trailingTerminalPathD = "";
  let svgWidth = 1080;

  if (months.length > 0) {
    const last = months[months.length - 1];
    trailingExitCornerX = last.terminalX + Math.round(MONTH_GAP_PX * 0.52);
    trailingExitStartY = last.terminalY;
    svgWidth = Math.max(1080, trailingExitCornerX + 260);

    const segments = [
      `M ${last.terminalX} ${last.terminalY}`,
      `L ${trailingExitCornerX} ${last.terminalY}`,
    ];
    if (last.terminalY !== midY) {
      segments.push(`L ${trailingExitCornerX} ${midY}`);
    }
    segments.push(`L ${svgWidth} ${midY}`);
    trailingTerminalPathD = segments.join(" ");

    trailingClusterPoint = { x: trailingExitCornerX, y: midY };
  }

  const result: CompactCircuitGeometry = {
    cacheKey,
    svgWidth,
    svgHeight,
    topY,
    midY,
    bottomY,
    barsPerColumn: barsPerCol,
    months,
    bridges,
    trailingExitCornerX,
    trailingExitStartY,
    trailingClusterPoint,
    trailingTerminalPathD,
  };

  if (circuitGeometryCache.size >= 16) {
    const oldestKey = circuitGeometryCache.keys().next().value;
    if (oldestKey) circuitGeometryCache.delete(oldestKey);
  }
  circuitGeometryCache.set(cacheKey, result);
  return result;
}

/**
 * Produces the 5-slot sliding month window indicator (`[*]-[*]-[*]-[*]-[X]`)
 * shifting `[X]` cleanly across the 5 slots as the user advances with `Load next>>>>>>>>>>>>`.
 */
export function computeSlidingWindowSlots(
  totalMonths: number,
  windowStartIdx: number
): WindowSlotKind[] {
  const slots: WindowSlotKind[] = ["active", "active", "active", "active", "cursor"];
  if (totalMonths <= 0) {
    return ["cursor", "empty", "empty", "empty", "empty"];
  }
  if (totalMonths <= 4) {
    const cursorPos = Math.min(4, Math.max(0, totalMonths));
    return slots.map((_, idx) => {
      if (idx === cursorPos) return "cursor";
      if (idx < totalMonths) return "active";
      return "empty";
    });
  }

  // Sliding cursor: index 4 initially (`[*]-[*]-[*]-[*]-[X]`), shifting cleanly when user advances
  const maxStart = Math.max(1, totalMonths - 4);
  const clampedStart = Math.max(0, Math.min(windowStartIdx, maxStart));
  const cursorSlot = clampedStart === 0 ? 4 : Math.max(0, 4 - clampedStart);
  return slots.map((_, idx) => (idx === cursorSlot ? "cursor" : "active"));
}
