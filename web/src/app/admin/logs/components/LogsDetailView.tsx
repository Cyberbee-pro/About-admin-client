"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ILogEntry } from "@/lib/api/types";
import { canAnimateNervTransitions } from "../circuitLayout";
import {
  formatUtcTimestamp,
  getUtcDateKey,
  hasLogMetadata,
  hasLogStack,
  LogSortOption,
  resolveLogUserAgent,
  summarizeDailyTelemetry,
} from "../logsService";
import {
  getHttpStatusTextClass,
  getLogLevelTextClass,
  getLogStatusColorVar,
  OpIndIcon,
} from "./OpIndIcon";

export interface LogsDetailViewProps {
  logs: ILogEntry[];
  sortOrder: LogSortOption;
  loadedPage: number;
  totalPages: number;
  isLoadingOlder: boolean;
  onLoadOlder: () => void;
  highlightedLogId?: string | null;
  defaultCollapsedDates?: string[];
}

interface LogDayGroup {
  groupKey: string;
  label: string;
  items: ILogEntry[];
}

function groupLogsForDetailView(
  logs: ILogEntry[],
  sortOrder: LogSortOption
): LogDayGroup[] {
  if (logs.length === 0) return [];

  if (sortOrder === "visits" || sortOrder === "status") {
    return [
      {
        groupKey: `sorted-${sortOrder}`,
        label: `RANKED STREAM (${sortOrder.toUpperCase()})`,
        items: logs,
      },
    ];
  }

  const groups: LogDayGroup[] = [];
  for (const entry of logs) {
    const day = entry.dayKey?.trim() || getUtcDateKey(entry.timestamp);
    const prev = groups[groups.length - 1];
    if (prev && prev.label === day) {
      prev.items.push(entry);
    } else {
      groups.push({
        groupKey: `${day}-${groups.length}`,
        label: day,
        items: [entry],
      });
    }
  }
  return groups;
}

/**
 * Computes reverse bottom-to-top stagger delay when collapsing a date group's log cards.
 */
export function computeDetailRowCollapseTiming(
  itemIndexInGroup: number,
  totalItemsInGroup: number
): { delayMs: number; totalCollapseMs: number } {
  const effectiveCount = Math.min(Math.max(1, totalItemsInGroup), 16);
  if (itemIndexInGroup >= effectiveCount || effectiveCount <= 1) {
    return { delayMs: 0, totalCollapseMs: 220 };
  }
  const stepMs = Math.min(24, Math.floor(180 / (effectiveCount - 1)));
  const reverseOrder = effectiveCount - 1 - itemIndexInGroup;
  const maxDelayMs = (effectiveCount - 1) * stepMs;
  return {
    delayMs: reverseOrder * stepMs,
    totalCollapseMs: maxDelayMs + 220,
  };
}

function LogDetailCard({
  entry,
  rowIndex,
  itemIndexInGroup,
  groupItemCount,
  isCollapsing,
  isHighlighted,
}: {
  entry: ILogEntry;
  rowIndex: number;
  itemIndexInGroup: number;
  groupItemCount: number;
  isCollapsing: boolean;
  isHighlighted: boolean;
}) {
  const [metadataExpanded, setMetadataExpanded] = useState(false);
  const [stackExpanded, setStackExpanded] = useState(false);

  const staggerDelayMs = Math.min(rowIndex * 25, 450);
  const collapseDelayMs = isCollapsing
    ? computeDetailRowCollapseTiming(itemIndexInGroup, groupItemCount).delayMs
    : 0;
  const boxDelayMs = isCollapsing ? collapseDelayMs : staggerDelayMs;
  const opIndDelayMs = isCollapsing ? collapseDelayMs : staggerDelayMs + 45;
  const statusColorVar = getLogStatusColorVar(entry.level, entry.statusCode);

  const visits = entry.visits ?? 1;
  const userAgentText = resolveLogUserAgent(entry);
  const metadataPresent = hasLogMetadata(entry.metadata);
  const stackPresent = hasLogStack(entry.stack);

  const compactMetadata = useMemo(() => {
    if (!metadataPresent) return "n/a";
    try {
      return JSON.stringify(entry.metadata);
    } catch {
      return "[Unserializable metadata]";
    }
  }, [entry.metadata, metadataPresent]);

  const prettyMetadata = useMemo(() => {
    if (!metadataPresent) return "n/a";
    try {
      return JSON.stringify(entry.metadata, null, 2);
    } catch {
      return "[Unserializable metadata]";
    }
  }, [entry.metadata, metadataPresent]);

  const isLongMetadata = metadataPresent && compactMetadata.length > 110;
  const stackFirstLine = useMemo(() => {
    if (!stackPresent || !entry.stack) return "n/a";
    const first = entry.stack.split("\n")[0]?.trim() || entry.stack.trim();
    return first;
  }, [entry.stack, stackPresent]);

  return (
    <div className="flex items-stretch gap-3">
      {/* Left vertical MAGI wire + 3x -90deg rotated op-ind marker */}
      <div className="relative w-12 shrink-0 flex items-center justify-center">
        <div
          className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-eva-orange/85"
          aria-hidden="true"
        />
        <div
          className={`relative z-10 shrink-0 ${
            isCollapsing ? "nerv-op-ind-extinguish" : "nerv-op-ind-ignite"
          }`}
          data-build-step={rowIndex}
          style={{
            color: statusColorVar,
            animationDelay: `${opIndDelayMs}ms`,
          }}
        >
          <OpIndIcon
            level={entry.level}
            statusCode={entry.statusCode}
            width={48}
            height={42}
            rotateDeg={-90}
          />
        </div>
      </div>

      {/* Main orange-bordered NERV card */}
      <article
        data-log-id={entry._id}
        data-build-step={rowIndex}
        data-collapsing={isCollapsing ? "true" : undefined}
        style={{ animationDelay: `${boxDelayMs}ms` }}
        className={`flex-1 min-w-0 border-[1.5px] border-eva-orange bg-[#0d0d14] hover:bg-[#171007] px-3.5 py-2.5 font-mono text-xs sm:text-[13px] transition-all ${
          isCollapsing ? "nerv-detail-box-exit" : "nerv-detail-box-enter"
        } ${
          isHighlighted
            ? "ring-2 ring-eva-teal eva-glow-orange bg-[#171007]"
            : ""
        }`}
      >
        {/* Staggered horizontal trace sweep along card top edge */}
        <div
          aria-hidden="true"
          data-trace-role="detail-row-trace"
          className={`h-[2px] w-full mb-1.5 bg-gradient-to-l from-eva-amber via-eva-orange to-eva-orange/25 ${
            isCollapsing ? "nerv-detail-trace-retreat" : "nerv-detail-trace-draw"
          }`}
          style={{ animationDelay: `${boxDelayMs}ms` }}
        />
        {/* Row 1: Level + UTC Timestamp + Visits badge (Left) | StatusCode + Action slot (Right) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-eva-orange/25">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-block px-1.5 py-0.5 border text-[11px] font-bold tracking-wider ${getLogLevelTextClass(
                entry.level
              )}`}
            >
              {`[${entry.level}]`}
            </span>
            <span className="text-white/95 font-medium">
              {formatUtcTimestamp(entry.timestamp)}
            </span>
            {visits > 1 && (
              <span
                data-testid="log-visits-badge"
                className="inline-block px-1.5 py-0.5 border border-eva-purple/75 bg-eva-purple/20 text-eva-teal text-[11px] font-bold"
              >
                {`×${visits}`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`font-bold text-sm tabular-nums ${getHttpStatusTextClass(
                entry.statusCode
              )}`}
            >
              {entry.statusCode}
            </span>
            {/* Extensible header action slot (read-only until delete endpoint exists) */}
            <div data-testid="log-card-actions" className="empty:hidden flex items-center gap-1" />
          </div>
        </div>

        {/* Row 2: Method | Endpoint */}
        <div className="pt-1.5 text-white break-all">
          <span className="text-eva-lime font-bold">{entry.method}</span>
          <span className="text-white/50 mx-1.5">|</span>
          <span className="text-white">{entry.endpoint}</span>
        </div>

        {/* Row 3: IP | UserAgent */}
        <div className="pt-1 text-white/85 break-all">
          <span className="text-white/60">IP: </span>
          <span className="text-eva-teal">{entry.ip || "n/a"}</span>
          <span className="text-white/50 mx-1.5">|</span>
          <span className="text-white/60">UA: </span>
          <span className="text-white/90">{userAgentText}</span>
        </div>

        {/* Row 4: >metadata */}
        <div className="pt-1 text-white/85 break-all">
          <span className="text-eva-orange">&gt;metadata: </span>
          {!metadataPresent ? (
            <span className="text-white/55">n/a</span>
          ) : (
            <>
              {metadataExpanded ? (
                <div className="mt-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => setMetadataExpanded(false)}
                    className="text-[11px] text-eva-teal hover:underline cursor-pointer"
                  >
                    [collapse metadata]
                  </button>
                  <pre className="p-2 bg-black/75 border border-white/15 text-[11px] text-white/90 overflow-x-auto whitespace-pre-wrap">
                    {prettyMetadata}
                  </pre>
                </div>
              ) : (
                <span className="text-white/90">
                  {isLongMetadata ? `${compactMetadata.slice(0, 110)}...` : compactMetadata}
                  {isLongMetadata && (
                    <button
                      type="button"
                      onClick={() => setMetadataExpanded(true)}
                      className="ml-2 text-[11px] text-eva-teal hover:underline cursor-pointer"
                    >
                      [expand]
                    </button>
                  )}
                </span>
              )}
            </>
          )}
        </div>

        {/* Row 5: >stack_trace */}
        <div className="pt-1 text-white/85 break-all">
          <span className="text-eva-orange">&gt;stack_trace: </span>
          {!stackPresent ? (
            <span className="text-white/55">n/a</span>
          ) : stackExpanded ? (
            <div className="mt-1 space-y-1">
              <button
                type="button"
                onClick={() => setStackExpanded(false)}
                className="text-[11px] text-eva-teal hover:underline cursor-pointer"
              >
                [collapse stack]
              </button>
              <pre className="p-2 bg-black/80 border border-eva-red/40 text-[11px] text-eva-red overflow-x-auto whitespace-pre-wrap">
                {entry.stack}
              </pre>
            </div>
          ) : (
            <span className="text-eva-red/90">
              {stackFirstLine}
              <button
                type="button"
                onClick={() => setStackExpanded(true)}
                className="ml-2 text-[11px] text-eva-teal hover:underline cursor-pointer"
              >
                [expand stack]
              </button>
            </span>
          )}
        </div>
      </article>
    </div>
  );
}

export function DailyTelemetrySummaryPanel({
  dateLabel,
  items,
  isRankedStream = false,
  isExiting = false,
  onExitAnimationEnd,
  initialApiVisitsOpen = false,
  initialUnvisitedOpen = false,
}: {
  dateLabel: string;
  items: ILogEntry[];
  isRankedStream?: boolean;
  isExiting?: boolean;
  onExitAnimationEnd?: (e: React.AnimationEvent<HTMLDivElement>) => void;
  initialApiVisitsOpen?: boolean;
  initialUnvisitedOpen?: boolean;
}) {
  const [apiVisitsOpen, setApiVisitsOpen] = useState(initialApiVisitsOpen);
  const [unvisitedOpen, setUnvisitedOpen] = useState(initialUnvisitedOpen);

  const summary = useMemo(() => summarizeDailyTelemetry(items), [items]);
  const scopeLabel = isRankedStream
    ? "RANKED STREAM TELEMETRY · based on loaded, filtered logs"
    : "LOADED STREAM TELEMETRY · based on loaded, filtered logs";

  return (
    <div
      data-testid={`daily-telemetry-summary-${dateLabel}`}
      data-collapsing={isExiting ? "true" : undefined}
      onAnimationEnd={(e) => {
        if (!isExiting || e.currentTarget !== e.target) return;
        if (e.animationName && e.animationName !== "nervDetailBoxExit") return;
        onExitAnimationEnd?.(e);
      }}
      className={`ml-0 sm:ml-6 border-[1.5px] border-eva-orange bg-[#0d0d14] p-4 font-mono text-xs sm:text-[13px] space-y-3 ${
        isExiting ? "nerv-detail-box-exit" : "nerv-detail-box-enter"
      }`}
    >
      <div
        data-testid={`daily-telemetry-scope-${dateLabel}`}
        className="text-[11px] uppercase tracking-wider text-eva-orange/90 border-b border-eva-orange/25 pb-2"
      >
        {scopeLabel}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 border-b border-eva-orange/30 pb-3">
        <div>
          <span className="text-white/70">ERR rate : </span>
          <span className="text-eva-red font-bold tabular-nums">{`${summary.errRate}%`}</span>
        </div>
        <div>
          <span className="text-white/70">no of errs : </span>
          <span className="text-eva-red font-bold tabular-nums">{summary.errCount}</span>
        </div>
        <div>
          <span className="text-white/70">success rate : </span>
          <span className="text-eva-teal font-bold tabular-nums">{`${summary.successRate}%`}</span>
        </div>
        <div>
          <span className="text-white/70">success count : </span>
          <span className="text-eva-teal font-bold tabular-nums">{summary.successCount}</span>
        </div>
        <div>
          <span className="text-white/70">requests : </span>
          <span className="text-white font-bold tabular-nums">{summary.requests}</span>
        </div>
        <div>
          <span className="text-white/70">unique visitors : </span>
          <span className="text-eva-orange font-bold tabular-nums">{summary.uniqueVisitors}</span>
        </div>
      </div>

      {/* Expandable visited endpoints summary */}
      <div className="space-y-1.5">
        <button
          type="button"
          data-testid={`daily-api-visits-toggle-${dateLabel}`}
          aria-expanded={apiVisitsOpen}
          onClick={() => setApiVisitsOpen((prev) => !prev)}
          className="flex items-center gap-2 text-eva-teal hover:text-white cursor-pointer tracking-wide"
        >
          <span>{apiVisitsOpen ? "api visits v" : "api visits >"}</span>
          <span className="text-white/60 text-[11px]">{`(${summary.visitedApis.length})`}</span>
        </button>

        {apiVisitsOpen && (
          <ul
            data-testid={`daily-api-visits-list-${dateLabel}`}
            className="pl-3 border-l border-eva-teal/45 space-y-1 text-[11px] sm:text-xs text-white/90"
          >
            {summary.visitedApis.map((api) => (
              <li key={api.routeKey} className="break-all">
                <span>{`${api.routeKey} : `}</span>
                <span className="text-eva-teal font-bold tabular-nums">{api.visits}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Separate expandable unvisited endpoints catalog summary */}
      <div className="space-y-1.5">
        <button
          type="button"
          data-testid={`daily-unvisited-apis-toggle-${dateLabel}`}
          aria-expanded={unvisitedOpen}
          onClick={() => setUnvisitedOpen((prev) => !prev)}
          className="flex items-center gap-2 text-eva-orange hover:text-white cursor-pointer tracking-wide"
        >
          <span>{unvisitedOpen ? "unvisited apis v" : "unvisited apis >"}</span>
          <span className="text-white/60 text-[11px]">{`(${summary.unvisitedApis.length})`}</span>
        </button>

        {unvisitedOpen && (
          <ul
            data-testid={`daily-unvisited-apis-list-${dateLabel}`}
            className="pl-3 border-l border-eva-orange/45 space-y-1 text-[11px] sm:text-xs text-white/75 max-h-48 overflow-y-auto eva-custom-scrollbar pr-2"
          >
            {summary.unvisitedApis.map((routeKey) => (
              <li key={routeKey} className="break-all">
                {routeKey}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function LogsDetailView({
  logs,
  sortOrder,
  loadedPage,
  totalPages,
  isLoadingOlder,
  onLoadOlder,
  highlightedLogId = null,
  defaultCollapsedDates = [],
}: LogsDetailViewProps) {
  const groups = useMemo(() => groupLogsForDetailView(logs, sortOrder), [logs, sortOrder]);
  const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const d of defaultCollapsedDates) {
      initial[d] = true;
    }
    return initial;
  });
  const [collapsingDates, setCollapsingDates] = useState<Record<string, boolean>>({});
  const [collapsingSummaries, setCollapsingSummaries] = useState<Record<string, boolean>>({});
  const collapseTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = collapseTimersRef.current;
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const isRankedStream = sortOrder === "visits" || sortOrder === "status";

  const { visibleRowIndexById, groupDividerDelayByKey } = useMemo(() => {
    const rowMap = new Map<string, number>();
    const dividerMap = new Map<string, number>();
    let cursor = 0;
    for (const group of groups) {
      dividerMap.set(group.groupKey, Math.min(cursor * 25, 450));
      if (!collapsedDates[group.label]) {
        for (const item of group.items) {
          rowMap.set(item._id, cursor);
          cursor += 1;
        }
      } else {
        cursor += 1;
      }
    }
    return { visibleRowIndexById: rowMap, groupDividerDelayByKey: dividerMap };
  }, [groups, collapsedDates]);

  const targetGroup = useMemo(() => {
    if (!highlightedLogId) return undefined;
    return groups.find((g) => g.items.some((item) => item._id === highlightedLogId));
  }, [groups, highlightedLogId]);

  const isTargetCollapsed = targetGroup ? Boolean(collapsedDates[targetGroup.label]) : false;

  // Step 1: Auto-expand collapsed/collapsing group when jumping to a highlighted log card
  useEffect(() => {
    if (
      !targetGroup ||
      (!isTargetCollapsed &&
        !collapsingDates[targetGroup.label] &&
        !collapsingSummaries[targetGroup.label])
    ) {
      return;
    }
    let cancelled = false;
    const pending = collapseTimersRef.current[targetGroup.label];
    if (pending !== undefined) {
      window.clearTimeout(pending);
      delete collapseTimersRef.current[targetGroup.label];
    }
    queueMicrotask(() => {
      if (cancelled) return;
      setCollapsingDates((prev) =>
        prev[targetGroup.label] ? { ...prev, [targetGroup.label]: false } : prev
      );
      setCollapsingSummaries((prev) =>
        prev[targetGroup.label] ? { ...prev, [targetGroup.label]: false } : prev
      );
      setCollapsedDates((prev) =>
        prev[targetGroup.label] ? { ...prev, [targetGroup.label]: false } : prev
      );
    });
    return () => {
      cancelled = true;
    };
  }, [targetGroup, isTargetCollapsed, collapsingDates, collapsingSummaries]);

  const completeSummaryExpand = (label: string) => {
    const pending = collapseTimersRef.current[label];
    if (pending !== undefined) {
      window.clearTimeout(pending);
      delete collapseTimersRef.current[label];
    }
    setCollapsingSummaries((prev) =>
      prev[label] ? { ...prev, [label]: false } : prev
    );
    setCollapsedDates((prev) =>
      prev[label] ? { ...prev, [label]: false } : prev
    );
  };

  const handleToggleDateGroup = (label: string, itemCount: number) => {
    const existingTimer = collapseTimersRef.current[label];
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      delete collapseTimersRef.current[label];
      setCollapsingDates((prev) => (prev[label] ? { ...prev, [label]: false } : prev));
      setCollapsingSummaries((prev) => (prev[label] ? { ...prev, [label]: false } : prev));
      return;
    }

    const currentlyCollapsed = Boolean(collapsedDates[label]);
    if (!canAnimateNervTransitions()) {
      setCollapsedDates((prev) => ({
        ...prev,
        [label]: !currentlyCollapsed,
      }));
      return;
    }

    if (!currentlyCollapsed) {
      const { totalCollapseMs } = computeDetailRowCollapseTiming(0, itemCount);
      setCollapsingDates((prev) => ({ ...prev, [label]: true }));
      collapseTimersRef.current[label] = window.setTimeout(() => {
        delete collapseTimersRef.current[label];
        setCollapsingDates((prev) => ({ ...prev, [label]: false }));
        setCollapsedDates((prev) => ({ ...prev, [label]: true }));
      }, totalCollapseMs);
      return;
    }

    setCollapsingSummaries((prev) => ({ ...prev, [label]: true }));
    collapseTimersRef.current[label] = window.setTimeout(() => {
      completeSummaryExpand(label);
    }, 250);
  };

  // Step 2: Scroll smoothly into view ONLY after target group is expanded and committed
  useEffect(() => {
    if (!highlightedLogId || isTargetCollapsed) return;
    const frameId = window.requestAnimationFrame(() => {
      const selector =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? `[data-log-id="${CSS.escape(highlightedLogId)}"]`
          : `[data-log-id="${highlightedLogId}"]`;
      const targetEl = document.querySelector(selector);
      if (targetEl && typeof targetEl.scrollIntoView === "function") {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [highlightedLogId, isTargetCollapsed, groups]);

  const hasMorePages = loadedPage < totalPages;

  return (
    <div
      data-testid="logs-detail-viewport"
      data-nerv-circuit-root="detail"
      className="h-[calc(100vh-14.5rem)] min-h-[340px] overflow-y-auto eva-custom-scrollbar pr-2 sm:pr-4 space-y-5"
    >
      {groups.map((group) => {
        const isCollapsed = Boolean(collapsedDates[group.label]);
        const isCollapsing = Boolean(collapsingDates[group.label]);
        const isSummaryExiting = Boolean(collapsingSummaries[group.label]);
        const dividerDelayMs = groupDividerDelayByKey.get(group.groupKey) ?? 0;
        return (
          <section key={group.groupKey} className="space-y-2.5">
            {/* Collapsible Date(latest) [Count]-------------------------------- divider matching Log - detail.png */}
            <button
              type="button"
              aria-expanded={!isCollapsed}
              data-testid={`date-group-toggle-${group.label}`}
              onClick={() => handleToggleDateGroup(group.label, group.items.length)}
              className="w-full flex items-center gap-3 font-mono text-sm sm:text-base text-white hover:text-eva-teal text-left cursor-pointer group"
            >
              <span className="shrink-0 tracking-wide flex items-center gap-2">
                <span className="text-eva-orange group-hover:text-eva-teal">
                  {isCollapsed ? ">" : "v"}
                </span>
                <span>{`${group.label} [${group.items.length}]`}</span>
              </span>
              <span
                className={`flex-1 border-b border-dashed border-white/50 group-hover:border-eva-teal/70 ${
                  isCollapsing ? "nerv-detail-trace-retreat" : "nerv-detail-trace-draw"
                }`}
                style={{ animationDelay: `${isCollapsing ? 0 : dividerDelayMs}ms` }}
                aria-hidden="true"
              />
            </button>

            {isCollapsed ? (
              <DailyTelemetrySummaryPanel
                dateLabel={group.label}
                items={group.items}
                isRankedStream={isRankedStream}
                isExiting={isSummaryExiting}
                onExitAnimationEnd={() => completeSummaryExpand(group.label)}
              />
            ) : (
              <div className="space-y-2.5">
                {group.items.map((entry, itemIdx) => (
                  <LogDetailCard
                    key={entry._id}
                    entry={entry}
                    rowIndex={visibleRowIndexById.get(entry._id) ?? 0}
                    itemIndexInGroup={itemIdx}
                    groupItemCount={group.items.length}
                    isCollapsing={isCollapsing}
                    isHighlighted={highlightedLogId === entry._id}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}

      {hasMorePages && (
        <div className="pt-2 pb-4 flex justify-center">
          <button
            type="button"
            onClick={onLoadOlder}
            disabled={isLoadingOlder}
            className="px-5 py-2 border border-eva-orange bg-black hover:bg-eva-orange hover:text-black text-eva-orange font-mono text-xs sm:text-sm uppercase tracking-wider cursor-pointer transition-colors disabled:opacity-50"
          >
            {isLoadingOlder ? "Loading older logs..." : "Load older logs"}
          </button>
        </div>
      )}
    </div>
  );
}
