import { ILogEntry, LogLevel } from "@/lib/api/types";
import { buildChronologicalMonthBuckets, UtcMonthBucket } from "./logsService";
import { getLogStatusColorVar } from "./components/OpIndIcon";

export const DEFAULT_BARS_PER_COLUMN = 8;
export const BASE_MONTH_COLUMNS = 3;
export const MAX_EXPANDED_COLUMNS = 5; // +2 columns max when expanded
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
  pentAnchors: Array<{ x: number; y: number }>;
  summaryText: string;
}

export interface CompactCircuitGeometry {
  cacheKey: string;
  svgWidth: number;
  svgHeight: number;
  topY: number;
  bottomY: number;
  barsPerColumn: number;
  months: CircuitMonthLayout[];
  bridges: CircuitBridgeNode[];
  trailingExitCornerX: number;
  trailingExitStartY: number;
  trailingClusterPoint: { x: number; y: number } | null;
  trailingTerminalPathD: string;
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
  const usableHeight = containerHeight - 108;
  return Math.max(4, Math.min(12, Math.floor(usableHeight / 32)));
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

  const topY = 58;
  const barStartOffset = 44;
  const spanHeight = Math.max(barsPerCol * BAR_PITCH_PX + 52, 220);
  const bottomY = topY + spanHeight;
  const svgHeight = bottomY + 40;

  const months: CircuitMonthLayout[] = [];
  const bridges: CircuitBridgeNode[] = [];

  let cursorX = 56;
  const multipleYears = new Set(buckets.map((b) => b.year)).size > 1;

  for (let mIdx = 0; mIdx < buckets.length; mIdx += 1) {
    const bucket = buckets[mIdx];
    const totalInMonth = bucket.logs.length;
    const isExpanded = Boolean(params.expandedMonths[bucket.monthKey]);
    const hasMoreThanBase = totalInMonth > BASE_MONTH_COLUMNS * barsPerCol;

    const maxAllowedCols = isExpanded ? MAX_EXPANDED_COLUMNS : BASE_MONTH_COLUMNS;
    // When collapsed with overflow, reserve the N-th (final) slot of Column 3 for stat++.svg
    const visibleCap =
      hasMoreThanBase && !isExpanded
        ? BASE_MONTH_COLUMNS * barsPerCol - 1
        : maxAllowedCols * barsPerCol;
    const visibleLogs = bucket.logs.slice(0, visibleCap);

    const colCount =
      hasMoreThanBase && !isExpanded
        ? BASE_MONTH_COLUMNS
        : Math.min(maxAllowedCols, Math.max(1, Math.ceil(visibleLogs.length / barsPerCol)));

    const startX = cursorX;
    const columns: CircuitColumnNode[] = [];
    const hexNodes: HexPoint[] = [];

    for (let c = 0; c < colCount; c += 1) {
      const colX = startX + c * COLUMN_SPACING_PX;
      const direction: "down" | "up" = c % 2 === 0 ? "down" : "up";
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

      if (c === 0) {
        hexNodes.push({ x: colX, y: topY, r: 9, variant: "large" });
        hexNodes.push({ x: colX, y: bottomY, r: 9, variant: "large" });
      } else if (direction === "up") {
        hexNodes.push({ x: colX, y: bottomY, r: 9, variant: "large" });
        hexNodes.push({ x: colX, y: topY, r: 9, variant: "large" });
      } else {
        hexNodes.push({ x: colX, y: topY, r: 9, variant: "large" });
        hexNodes.push({ x: colX, y: bottomY, r: 9, variant: "large" });
      }
    }

    // Build alternating vertical -> horizontal -> vertical serpentine trace path
    const spineSegments: string[] = [];
    spineSegments.push(`M ${startX} ${topY}`);
    for (let c = 0; c < colCount; c += 1) {
      const colX = startX + c * COLUMN_SPACING_PX;
      const direction = c % 2 === 0 ? "down" : "up";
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
    const endsAtBottom = (colCount - 1) % 2 === 0;
    const terminalY = endsAtBottom ? bottomY : topY;

    // Show interactive stat++.svg in the N-th (final) slot ON Column 3 when unexpanded;
    // when expanded, Column 3 reverts to regular stat.svg and the collapse node sits on the bottom turn wire.
    let overflowNode: OverflowOpIndNode | null = null;
    if (hasMoreThanBase) {
      const col3X = startX + (BASE_MONTH_COLUMNS - 1) * COLUMN_SPACING_PX;
      const col3LastSlotY = topY + barStartOffset + (barsPerCol - 1) * BAR_PITCH_PX;
      overflowNode = {
        monthKey: bucket.monthKey,
        x: isExpanded ? col3X + Math.round(COLUMN_SPACING_PX * 0.5) : col3X,
        y: isExpanded ? bottomY : col3LastSlotY,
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
      entryHexY: topY,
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

    // Connector bridge to next month matching Log - compact.png
    const nextCursorX = lastColX + MONTH_GAP_PX;
    if (mIdx < buckets.length - 1) {
      const nextEntryX = nextCursorX;
      const pathD = [
        `M ${lastColX} ${terminalY}`,
        `L ${bridgeRiserX} ${terminalY}`,
        `L ${bridgeRiserX} ${topY}`,
        `L ${nextEntryX} ${topY}`,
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
        separatorY: Math.round((topY + bottomY) / 2),
        separatorColorVar,
        pentAnchors: [
          { x: bridgeRiserX, y: topY },
          { x: bridgeRiserX, y: terminalY },
        ],
        summaryText: `${bucket.monthKey} · ${totalInMonth} entries · ${severityInfo.errCount} ERR · ${severityInfo.warnCount} WARN`,
      });
    }

    cursorX = nextCursorX;
  }

  // Trailing exit riser to topY + horizontal line extending all the way to the right edge
  let trailingExitCornerX = 0;
  let trailingExitStartY = topY;
  let trailingClusterPoint: { x: number; y: number } | null = null;
  let trailingTerminalPathD = "";
  let svgWidth = 1080;

  if (months.length > 0) {
    const last = months[months.length - 1];
    trailingExitCornerX = last.terminalX + Math.round(MONTH_GAP_PX * 0.52);
    trailingExitStartY = last.terminalY;
    svgWidth = Math.max(1080, trailingExitCornerX + 260);

    const segments = [`M ${last.terminalX} ${last.terminalY}`, `L ${trailingExitCornerX} ${last.terminalY}`];
    if (last.terminalY !== topY) {
      segments.push(`L ${trailingExitCornerX} ${topY}`);
    }
    segments.push(`L ${svgWidth} ${topY}`);
    trailingTerminalPathD = segments.join(" ");

    trailingClusterPoint = { x: trailingExitCornerX, y: topY };
  }

  const result: CompactCircuitGeometry = {
    cacheKey,
    svgWidth,
    svgHeight,
    topY,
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
