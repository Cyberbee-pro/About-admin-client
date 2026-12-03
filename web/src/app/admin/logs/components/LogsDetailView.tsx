"use client";

import React, { useMemo, useState } from "react";
import { ILogEntry } from "@/lib/api/types";
import {
  formatUtcTimestamp,
  getUtcDateKey,
  hasLogMetadata,
  hasLogStack,
  LogSortOption,
  resolveLogUserAgent,
} from "../logsService";
import {
  getHttpStatusTextClass,
  getLogLevelTextClass,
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

function LogDetailCard({
  entry,
  isHighlighted,
}: {
  entry: ILogEntry;
  isHighlighted: boolean;
}) {
  const [metadataExpanded, setMetadataExpanded] = useState(false);
  const [stackExpanded, setStackExpanded] = useState(false);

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
      {/* Left vertical MAGI wire + slanted op-ind marker */}
      <div className="relative w-5 shrink-0 flex flex-col items-center">
        <div className="w-[1.5px] flex-1 bg-eva-orange/80" aria-hidden="true" />
        <div className="my-1 shrink-0">
          <OpIndIcon level={entry.level} statusCode={entry.statusCode} width={16} height={14} />
        </div>
        <div className="w-[1.5px] flex-1 bg-eva-orange/80" aria-hidden="true" />
      </div>

      {/* Main orange-bordered NERV card */}
      <article
        data-log-id={entry._id}
        className={`flex-1 min-w-0 border-[1.5px] border-eva-orange bg-[#0d0d14] hover:bg-[#171007] px-3.5 py-2.5 font-mono text-xs sm:text-[13px] transition-all ${
          isHighlighted
            ? "ring-2 ring-eva-teal eva-glow-orange bg-[#171007]"
            : ""
        }`}
      >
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

export function LogsDetailView({
  logs,
  sortOrder,
  loadedPage,
  totalPages,
  isLoadingOlder,
  onLoadOlder,
  highlightedLogId = null,
}: LogsDetailViewProps) {
  const groups = useMemo(() => groupLogsForDetailView(logs, sortOrder), [logs, sortOrder]);
  const hasMorePages = loadedPage < totalPages;

  return (
    <div
      data-testid="logs-detail-viewport"
      className="h-[calc(100vh-14.5rem)] min-h-[340px] overflow-y-auto eva-custom-scrollbar pr-2 sm:pr-4 space-y-5"
    >
      {groups.map((group) => (
        <section key={group.groupKey} className="space-y-2.5">
          {/* Date(latest) [Count]-------------------------------- divider matching Log - detail.png */}
          <div className="flex items-center gap-3 font-mono text-sm sm:text-base text-white">
            <span className="shrink-0 tracking-wide">
              {`${group.label} [${group.items.length}]`}
            </span>
            <div
              className="flex-1 border-b border-dashed border-white/50"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-2.5">
            {group.items.map((entry) => (
              <LogDetailCard
                key={entry._id}
                entry={entry}
                isHighlighted={highlightedLogId === entry._id}
              />
            ))}
          </div>
        </section>
      ))}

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
