"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiClientError } from "@/lib/api/client";
import { ILogEntry } from "@/lib/api/types";
import { useLatestRequest } from "@/lib/hooks/useLatestRequest";
import {
  applyClientFiltersAndSort,
  buildLogsFilterKey,
  CachedLogsDataset,
  createLogsSyncController,
  fetchLogsInitialOrCached,
  fetchOlderLogsPage,
  LOGS_DEFAULT_PAGE_LIMIT,
  LOGS_SYNC_INTERVAL_MS,
  LogSortOption,
  LogsViewMode,
  normalizeServerFilters,
  readPersistedLogsViewMode,
  ServerLogFilters,
  writePersistedLogsViewMode,
} from "./logsService";
import { LogsToolbar } from "./components/LogsToolbar";
import { LogsDetailView } from "./components/LogsDetailView";
import { LogsCompactCircuitView } from "./components/LogsCompactCircuitView";

export interface LogsErrorState {
  status?: number;
  message: string;
}

export function classifyLogsError(err: unknown): LogsErrorState {
  if (err instanceof ApiClientError) {
    if (err.status === 401) {
      return {
        status: 401,
        message: "ADMIN AUTH REQUIRED / INVALID TOKEN",
      };
    }
    return {
      status: err.status,
      message: err.message || `Request failed with status ${err.status}`,
    };
  }
  if (err instanceof Error) {
    return { message: err.message };
  }
  return { message: "Unable to communicate with backend telemetry log store." };
}

export default function AdminLogsPage() {
  const [viewMode, setViewMode] = useState<LogsViewMode>("detail");
  const [dataset, setDataset] = useState<CachedLogsDataset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [errorState, setErrorState] = useState<LogsErrorState | null>(null);

  const [serverFilters, setServerFilters] = useState<ServerLogFilters>({});
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [repeatedOnly, setRepeatedOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState<LogSortOption>("newest");
  const [highlightedLogId, setHighlightedLogId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const { execute: executeLatestFetch } = useLatestRequest();

  const latestDatasetRef = useRef<CachedLogsDataset | null>(null);
  const latestFiltersRef = useRef<ServerLogFilters>({});

  useEffect(() => {
    latestDatasetRef.current = dataset;
    latestFiltersRef.current = serverFilters;
  });

  // Hydrate persisted mode safely after mount so SSR matches default "detail"
  useEffect(() => {
    const saved = readPersistedLogsViewMode();
    if (saved !== "detail") {
      queueMicrotask(() => setViewMode(saved));
    }
  }, []);

  // Debounce search input by 200ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadLogs = useCallback(
    async (filters: ServerLogFilters, forceRefresh = false) => {
      setIsLoading(true);
      setErrorState(null);
      await executeLatestFetch(
        () =>
          fetchLogsInitialOrCached(filters, {
            forceRefresh,
            limit: LOGS_DEFAULT_PAGE_LIMIT,
          }),
        {
          onSuccess: (res) => {
            setDataset(res.dataset);
            setErrorState(null);
          },
          onError: (err) => {
            setErrorState(classifyLogsError(err));
          },
          onSettled: (isLatest) => {
            if (isLatest) {
              setIsLoading(false);
            }
          },
        }
      );
    },
    [executeLatestFetch]
  );

  // Initial & server-filter load (re-runs whenever level/date/month/year changes)
  const serverFilterKey = buildLogsFilterKey(serverFilters);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      void loadLogs(normalizeServerFilters(latestFiltersRef.current), false);
    });
    return () => {
      active = false;
    };
  }, [serverFilterKey, loadLogs]);

  // 5-minute incremental background poll paused when document is hidden
  useEffect(() => {
    const controller = createLogsSyncController({
      intervalMs: LOGS_SYNC_INTERVAL_MS,
      getDataset: () => latestDatasetRef.current,
      getFilters: () => latestFiltersRef.current,
      onIncrementalUpdate: (nextDataset) => {
        setDataset(nextDataset);
      },
      onPollError: () => {
        // Keep cached dataset visible when silent background poll transiently fails
      },
    });
    return () => controller.stop();
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleToggleViewMode = () => {
    const next: LogsViewMode = viewMode === "detail" ? "compact" : "detail";
    setViewMode(next);
    writePersistedLogsViewMode(next);
  };

  const handleSelectLogFromCompact = (entry: ILogEntry) => {
    setHighlightedLogId(entry._id);
    setViewMode("detail");
    writePersistedLogsViewMode("detail");
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedLogId((current) => (current === entry._id ? null : current));
      highlightTimerRef.current = null;
    }, 2000);
  };

  const handleResetFilters = () => {
    setServerFilters({});
    setSearchInput("");
    setDebouncedSearch("");
    setMethodFilter("ALL");
    setRepeatedOnly(false);
    setSortOrder("newest");
  };

  const handleLoadOlder = async () => {
    if (!dataset || isLoadingOlder || dataset.loadedPage >= dataset.totalPages) {
      return;
    }
    const targetDataset = dataset;
    const targetFilters = normalizeServerFilters(serverFilters);
    setIsLoadingOlder(true);
    try {
      const updated = await fetchOlderLogsPage(targetDataset, targetFilters, {
        shouldCommit: () => latestDatasetRef.current?.filterKey === targetDataset.filterKey,
      });
      if (latestDatasetRef.current?.filterKey !== updated.filterKey) {
        return;
      }
      setErrorState(null);
      setDataset(updated);
    } catch (err) {
      if (latestDatasetRef.current?.filterKey === targetDataset.filterKey) {
        setErrorState(classifyLogsError(err));
      }
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const filteredLogs = useMemo(() => {
    if (!dataset) return [];
    return applyClientFiltersAndSort(dataset.entries, {
      search: debouncedSearch,
      method: methodFilter,
      repeatedOnly,
      sort: sortOrder,
    });
  }, [dataset, debouncedSearch, methodFilter, repeatedOnly, sortOrder]);

  return (
    <div className="flex-1 flex flex-col justify-between bg-black text-white min-h-0">
      <div className="flex-1 flex flex-col px-6 sm:px-8 pt-4 pb-3 gap-3 max-w-[1600px] w-full mx-auto min-h-0">
        {/* Mode tag + count status line matching wireframe context */}
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-white/75">
          <span
            data-testid="logs-mode-pill"
            className="px-2 py-0.5 border border-eva-orange/55 bg-eva-orange/10 uppercase tracking-wider text-eva-orange"
          >
            {viewMode === "detail" ? "FULL MODE" : "COMPACT MODE"}
          </span>
          {dataset && (
            <span className="tabular-nums text-white/70">
              {`Showing ${filteredLogs.length} / ${dataset.entries.length} loaded (Total: ${dataset.total})`}
            </span>
          )}
        </div>

        {/* Persistent Toolbar */}
        <LogsToolbar
          searchQuery={searchInput}
          onSearchQueryChange={setSearchInput}
          serverFilters={serverFilters}
          onServerFiltersChange={(next) => setServerFilters(normalizeServerFilters(next))}
          methodFilter={methodFilter}
          onMethodFilterChange={setMethodFilter}
          repeatedOnly={repeatedOnly}
          onRepeatedOnlyChange={setRepeatedOnly}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
          viewMode={viewMode}
          onToggleViewMode={handleToggleViewMode}
          onResetFilters={handleResetFilters}
        />

        {/* Inline Error Alert (never drops cached logs on retryable failures) */}
        {errorState && (
          <div
            role="alert"
            data-testid="logs-error-banner"
            className="px-4 py-2.5 border border-eva-red bg-[#1c0000] font-mono text-xs text-eva-red flex flex-wrap items-center justify-between gap-3"
          >
            <span>{errorState.message}</span>
            {errorState.status !== 401 && (
              <button
                type="button"
                onClick={() => void loadLogs(serverFilters, true)}
                className="px-3 py-1 border border-eva-red text-white bg-eva-red/20 hover:bg-eva-red uppercase cursor-pointer"
              >
                RETRY
              </button>
            )}
          </div>
        )}

        {/* Scoped Log Viewport */}
        {isLoading && (!dataset || dataset.entries.length === 0) ? (
          <div
            role="status"
            data-testid="logs-loading-state"
            className="flex-1 min-h-[300px] border border-eva-orange/40 bg-[#0d0d14] flex flex-col items-center justify-center gap-2 font-mono text-sm text-eva-orange"
          >
            <span className="tracking-widest animate-pulse">
              SYNCING MAGI SYSTEM LOGS...
            </span>
            <span className="text-xs text-white/60">
              Querying persisted audit telemetry
            </span>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div
            data-testid="logs-empty-state"
            className="flex-1 min-h-[300px] border border-eva-orange/40 bg-[#0d0d14] flex flex-col items-center justify-center gap-3 font-mono text-sm text-white/85 px-4 text-center"
          >
            <span>NO LOG ENTRIES MATCHING CURRENT QUERY</span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-1.5 border border-eva-orange text-eva-orange hover:bg-eva-orange hover:text-black text-xs uppercase cursor-pointer"
            >
              RESET FILTERS
            </button>
          </div>
        ) : viewMode === "compact" ? (
          <LogsCompactCircuitView
            logs={filteredLogs}
            filterKey={`${serverFilterKey}|m:${methodFilter}|r:${repeatedOnly ? 1 : 0}|q:${debouncedSearch}`}
            datasetVersion={dataset?.version ?? 1}
            loadedPage={dataset?.loadedPage ?? 1}
            totalPages={dataset?.totalPages ?? 1}
            isLoadingOlder={isLoadingOlder}
            onLoadOlder={() => void handleLoadOlder()}
            onSelectLog={handleSelectLogFromCompact}
          />
        ) : (
          <LogsDetailView
            logs={filteredLogs}
            sortOrder={sortOrder}
            loadedPage={dataset?.loadedPage ?? 1}
            totalPages={dataset?.totalPages ?? 1}
            isLoadingOlder={isLoadingOlder}
            onLoadOlder={() => void handleLoadOlder()}
            highlightedLogId={highlightedLogId}
          />
        )}
      </div>

      {/* Pinned Bottom Diagonal Hazard Stripe Border matching wireframes */}
      <div className="sticky bottom-0 z-20 w-full h-8 sm:h-10 overflow-hidden shrink-0 bg-black">
        <div
          className="w-full h-full"
          style={{
            backgroundImage: "url('/eva dash/haz_strip.svg')",
            backgroundRepeat: "repeat-x",
            backgroundSize: "contain",
          }}
        />
      </div>
    </div>
  );
}
