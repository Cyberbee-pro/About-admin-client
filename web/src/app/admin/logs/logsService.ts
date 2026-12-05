import { getLogs, LogFilterParams, normalizeLogEntry } from "@/lib/api/logService";
import { ILogEntry, ILogsResponse, LogLevel, NormalizedLogEntry } from "@/lib/api/types";

export const LOGS_DEFAULT_PAGE_LIMIT = 200;
export const LOGS_SYNC_POLL_LIMIT = 50;
export const LOGS_SYNC_INTERVAL_MS = 5 * 60 * 1000; // 300,000 ms (5 minutes)
export const LOGS_STORAGE_PREFIX = "nerv_logs_cache_v1:";
export const LOGS_VIEW_MODE_STORAGE_KEY = "nerv_logs_view_mode";

export type LogsViewMode = "detail" | "compact";
export type LogSortOption = "newest" | "oldest" | "visits" | "status";

export interface ServerLogFilters {
  level?: LogLevel;
  date?: string; // YYYY-MM-DD
  month?: string; // YYYY-MM
  year?: string; // YYYY
}

export interface ClientLogFilterState {
  search: string;
  method: string; // "ALL" | "GET" | "POST" | "PUT" | "DELETE" | "PATCH"
  repeatedOnly: boolean;
  sort: LogSortOption;
}

export interface CachedLogsDataset {
  filterKey: string;
  entries: NormalizedLogEntry[];
  total: number;
  loadedPage: number;
  totalPages: number;
  lastFetchedAt: number;
  version: number;
}

export interface IncrementalMergeResult {
  changed: boolean;
  entries: NormalizedLogEntry[];
  addedCount: number;
  updatedCount: number;
  affectedMonthKeys: string[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length?: number;
  key?(index: number): string | null;
}

export interface UtcMonthBucket {
  monthKey: string; // "YYYY-MM"
  label: string; // e.g. "Oct" or "Jan"
  year: string;
  logs: NormalizedLogEntry[]; // chronological oldest -> newest within the month
}

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "APR",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const memoryLogsCache = new Map<string, CachedLogsDataset>();

function getDefaultSessionStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function parseTimestampMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function getUtcMonthKey(timestampIso: string): string {
  const date = new Date(timestampIso);
  if (Number.isNaN(date.getTime())) return "unknown";
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getUtcDateKey(timestampIso: string): string {
  const date = new Date(timestampIso);
  if (Number.isNaN(date.getTime())) return "unknown";
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatUtcTimestamp(timestampIso: string): string {
  const date = new Date(timestampIso);
  if (Number.isNaN(date.getTime())) return timestampIso;
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}:${ss} UTC`;
}

export function formatUtcTimeShort(timestampIso: string): string {
  const date = new Date(timestampIso);
  if (Number.isNaN(date.getTime())) return "00:00:00";
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function formatMonthShortLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const monthIdx = Number.parseInt(match[2], 10) - 1;
  return MONTH_SHORT_NAMES[monthIdx] ?? monthKey;
}

export function resolveLogUserAgent(entry: ILogEntry): string {
  if (entry.userAgent && entry.userAgent.trim()) {
    return entry.userAgent.trim();
  }
  const metaUa = entry.metadata?.userAgent;
  if (typeof metaUa === "string" && metaUa.trim()) {
    return metaUa.trim();
  }
  return "n/a";
}

export function hasLogMetadata(metadata?: Record<string, unknown> | null): boolean {
  return Boolean(metadata && typeof metadata === "object" && Object.keys(metadata).length > 0);
}

export function hasLogStack(stack?: string | null): boolean {
  return typeof stack === "string" && stack.trim().length > 0;
}

/**
 * Normalizes server filters adhering strictly to backend precedence (`date` > `month` > `year`).
 */
export function normalizeServerFilters(filters?: ServerLogFilters): ServerLogFilters {
  if (!filters) return {};
  const level = filters.level;
  const date = filters.date?.trim() || undefined;
  const month = !date ? filters.month?.trim() || undefined : undefined;
  const year = !date && !month ? filters.year?.trim() || undefined : undefined;
  return { level, date, month, year };
}

/**
 * Generates deterministic cache key for the active backend query filters.
 */
export function buildLogsFilterKey(filters?: ServerLogFilters): string {
  const normalized = normalizeServerFilters(filters);
  return [
    normalized.level ?? "ALL",
    `date:${normalized.date ?? ""}`,
    `month:${normalized.month ?? ""}`,
    `year:${normalized.year ?? ""}`,
  ].join("|");
}

function isValidCachedDataset(candidate: unknown): candidate is CachedLogsDataset {
  if (!candidate || typeof candidate !== "object") return false;
  const record = candidate as Record<string, unknown>;
  return (
    typeof record.filterKey === "string" &&
    Array.isArray(record.entries) &&
    typeof record.total === "number" &&
    typeof record.loadedPage === "number" &&
    typeof record.totalPages === "number" &&
    typeof record.lastFetchedAt === "number" &&
    typeof record.version === "number"
  );
}

export function readLogsCache(
  filterKey: string,
  storage: StorageLike | null = getDefaultSessionStorage()
): CachedLogsDataset | null {
  const mem = memoryLogsCache.get(filterKey);
  if (mem) return mem;

  if (!storage) return null;
  try {
    const raw = storage.getItem(`${LOGS_STORAGE_PREFIX}${filterKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isValidCachedDataset(parsed)) return null;
    const hydrated: CachedLogsDataset = {
      ...parsed,
      entries: parsed.entries.map(normalizeLogEntry),
    };
    memoryLogsCache.set(filterKey, hydrated);
    return hydrated;
  } catch {
    return null;
  }
}

export function writeLogsCache(
  dataset: CachedLogsDataset,
  storage: StorageLike | null = getDefaultSessionStorage()
): void {
  memoryLogsCache.set(dataset.filterKey, dataset);
  if (!storage) return;
  try {
    storage.setItem(
      `${LOGS_STORAGE_PREFIX}${dataset.filterKey}`,
      JSON.stringify(dataset)
    );
  } catch {
    // Ignore sessionStorage quota / private browsing failures; memory cache remains active
  }
}

export function clearLogsCache(
  filterKey?: string,
  storage: StorageLike | null = getDefaultSessionStorage()
): void {
  if (filterKey) {
    memoryLogsCache.delete(filterKey);
    try {
      storage?.removeItem(`${LOGS_STORAGE_PREFIX}${filterKey}`);
    } catch {
      // Ignore storage errors
    }
    return;
  }

  memoryLogsCache.clear();
  if (!storage || typeof storage.length !== "number" || typeof storage.key !== "function") {
    return;
  }
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k && k.startsWith(LOGS_STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      storage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Merges incoming logs against existing cached logs comparing `_id`, `timestamp`, and `visits`.
 * If zero new or updated records exist, returns `changed: false` and the exact `existing` array reference
 * so React/memo consumers can skip state updates cleanly.
 */
export function mergeLogEntriesIncremental(
  existing: NormalizedLogEntry[],
  incoming: ILogEntry[]
): IncrementalMergeResult {
  if (incoming.length === 0) {
    return {
      changed: false,
      entries: existing,
      addedCount: 0,
      updatedCount: 0,
      affectedMonthKeys: [],
    };
  }

  const byId = new Map<string, NormalizedLogEntry>();
  for (const item of existing) {
    byId.set(item._id, item);
  }

  let addedCount = 0;
  let updatedCount = 0;
  const affectedMonths = new Set<string>();

  for (const rawItem of incoming) {
    const item = normalizeLogEntry(rawItem);
    const prev = byId.get(item._id);
    if (!prev) {
      addedCount += 1;
      byId.set(item._id, item);
      affectedMonths.add(getUtcMonthKey(item.timestamp));
      continue;
    }

    const isUpdated =
      prev.timestamp !== item.timestamp ||
      prev.visits !== item.visits ||
      prev.message !== item.message ||
      prev.statusCode !== item.statusCode;

    if (isUpdated) {
      updatedCount += 1;
      byId.set(item._id, item);
      affectedMonths.add(getUtcMonthKey(prev.timestamp));
      affectedMonths.add(getUtcMonthKey(item.timestamp));
    }
  }

  if (addedCount === 0 && updatedCount === 0) {
    return {
      changed: false,
      entries: existing,
      addedCount: 0,
      updatedCount: 0,
      affectedMonthKeys: [],
    };
  }

  const merged = Array.from(byId.values()).sort((a, b) => {
    const diff = parseTimestampMs(b.timestamp) - parseTimestampMs(a.timestamp);
    if (diff !== 0) return diff;
    return b._id.localeCompare(a._id);
  });

  return {
    changed: true,
    entries: merged,
    addedCount,
    updatedCount,
    affectedMonthKeys: Array.from(affectedMonths),
  };
}

export interface LogsFetchOptions {
  forceRefresh?: boolean;
  page?: number;
  limit?: number;
  storage?: StorageLike | null;
  fetcher?: (params?: LogFilterParams) => Promise<ILogsResponse>;
  shouldCommit?: () => boolean;
}

/**
 * Loads logs from memory/`sessionStorage` cache when available unless `forceRefresh` is set,
 * otherwise fetches `GET /api/v1/admin/logs` with default `limit = 200` and populates cache.
 */
export async function fetchLogsInitialOrCached(
  filters: ServerLogFilters = {},
  options: LogsFetchOptions = {}
): Promise<{ dataset: CachedLogsDataset; fromCache: boolean }> {
  const normalized = normalizeServerFilters(filters);
  const filterKey = buildLogsFilterKey(normalized);
  const storage = options.storage !== undefined ? options.storage : getDefaultSessionStorage();
  const page = options.page ?? 1;
  const limit = options.limit ?? LOGS_DEFAULT_PAGE_LIMIT;

  if (!options.forceRefresh && page === 1) {
    const cached = readLogsCache(filterKey, storage);
    if (cached) {
      return { dataset: cached, fromCache: true };
    }
  }

  const fetcher = options.fetcher ?? ((params?: LogFilterParams) => getLogs(params));
  const response = await fetcher({
    ...normalized,
    page,
    limit,
  });

  const existing = readLogsCache(filterKey, storage);
  const normalizedEntries = response.data.map(normalizeLogEntry);

  const dataset: CachedLogsDataset = {
    filterKey,
    entries: normalizedEntries,
    total: response.total,
    loadedPage: response.page || page,
    totalPages: Math.max(1, response.totalPages || 1),
    lastFetchedAt: Date.now(),
    version: existing ? existing.version + 1 : 1,
  };

  writeLogsCache(dataset, storage);
  return { dataset, fromCache: false };
}

/**
 * Loads the next older page (`currentDataset.loadedPage + 1`) and appends into cache without duplicates.
 */
export async function fetchOlderLogsPage(
  currentDataset: CachedLogsDataset,
  filters: ServerLogFilters = {},
  options: Omit<LogsFetchOptions, "forceRefresh" | "page"> = {}
): Promise<CachedLogsDataset> {
  if (currentDataset.loadedPage >= currentDataset.totalPages) {
    return currentDataset;
  }

  const normalized = normalizeServerFilters(filters);
  const expectedFilterKey = buildLogsFilterKey(normalized);
  if (currentDataset.filterKey !== expectedFilterKey) {
    return currentDataset;
  }

  const storage = options.storage !== undefined ? options.storage : getDefaultSessionStorage();
  const fetcher = options.fetcher ?? ((params?: LogFilterParams) => getLogs(params));
  const nextPage = currentDataset.loadedPage + 1;

  const response = await fetcher({
    ...normalized,
    page: nextPage,
    limit: options.limit ?? LOGS_DEFAULT_PAGE_LIMIT,
  });

  if (options.shouldCommit && !options.shouldCommit()) {
    return currentDataset;
  }

  const merge = mergeLogEntriesIncremental(currentDataset.entries, response.data);
  const nextDataset: CachedLogsDataset = {
    filterKey: currentDataset.filterKey,
    entries: merge.entries,
    total: response.total,
    loadedPage: response.page || nextPage,
    totalPages: Math.max(currentDataset.totalPages, response.totalPages || nextPage),
    lastFetchedAt: Date.now(),
    version: merge.changed ? currentDataset.version + 1 : currentDataset.version,
  };

  writeLogsCache(nextDataset, storage);
  return nextDataset;
}

/**
 * Executes a background incremental poll (`page=1&limit=50`) and merges new/updated logs.
 * Skips version bump and returns `diff.changed === false` if nothing changed on backend.
 */
export async function pollLogsIncremental(
  currentDataset: CachedLogsDataset | null,
  filters: ServerLogFilters = {},
  options: Omit<LogsFetchOptions, "forceRefresh" | "page"> = {}
): Promise<{ dataset: CachedLogsDataset; diff: IncrementalMergeResult }> {
  const normalized = normalizeServerFilters(filters);
  const expectedFilterKey = buildLogsFilterKey(normalized);
  if (currentDataset && currentDataset.filterKey !== expectedFilterKey) {
    return {
      dataset: currentDataset,
      diff: {
        changed: false,
        entries: currentDataset.entries,
        addedCount: 0,
        updatedCount: 0,
        affectedMonthKeys: [],
      },
    };
  }

  const filterKey = currentDataset?.filterKey ?? expectedFilterKey;
  const storage = options.storage !== undefined ? options.storage : getDefaultSessionStorage();
  const fetcher = options.fetcher ?? ((params?: LogFilterParams) => getLogs(params));

  const response = await fetcher({
    ...normalized,
    page: 1,
    limit: options.limit ?? LOGS_SYNC_POLL_LIMIT,
  });

  const existingEntries = currentDataset?.entries ?? [];
  if (options.shouldCommit && !options.shouldCommit()) {
    return {
      dataset: currentDataset ?? {
        filterKey,
        entries: existingEntries,
        total: response.total,
        loadedPage: 1,
        totalPages: 1,
        lastFetchedAt: Date.now(),
        version: 0,
      },
      diff: {
        changed: false,
        entries: existingEntries,
        addedCount: 0,
        updatedCount: 0,
        affectedMonthKeys: [],
      },
    };
  }

  const diff = mergeLogEntriesIncremental(existingEntries, response.data);

  if (!diff.changed && currentDataset) {
    const refreshedTimestampOnly: CachedLogsDataset = {
      ...currentDataset,
      total: response.total,
      totalPages: Math.max(currentDataset.totalPages, response.totalPages || 1),
      lastFetchedAt: Date.now(),
    };
    writeLogsCache(refreshedTimestampOnly, storage);
    return { dataset: refreshedTimestampOnly, diff };
  }

  const nextDataset: CachedLogsDataset = {
    filterKey,
    entries: diff.entries,
    total: response.total,
    loadedPage: currentDataset?.loadedPage ?? (response.page || 1),
    totalPages: Math.max(currentDataset?.totalPages ?? 1, response.totalPages || 1),
    lastFetchedAt: Date.now(),
    version: (currentDataset?.version ?? 0) + 1,
  };

  writeLogsCache(nextDataset, storage);
  return { dataset: nextDataset, diff };
}

export interface LogsSyncControllerOptions {
  intervalMs?: number;
  getDataset: () => CachedLogsDataset | null;
  getFilters: () => ServerLogFilters;
  onIncrementalUpdate: (nextDataset: CachedLogsDataset, diff: IncrementalMergeResult) => void;
  onPollError?: (error: unknown) => void;
  fetcher?: (params?: LogFilterParams) => Promise<ILogsResponse>;
  storage?: StorageLike | null;
}

/**
 * Background 5-minute incremental log poller that pauses while `document.hidden === true`
 * and skips calling `onIncrementalUpdate` unless new/updated log entries actually exist.
 */
export function createLogsSyncController(options: LogsSyncControllerOptions): {
  runNow: () => Promise<boolean>;
  stop: () => void;
} {
  const intervalMs = options.intervalMs ?? LOGS_SYNC_INTERVAL_MS;
  let stopped = false;
  let inFlight = false;
  let lastAttemptAt = Date.now();

  const runNow = async (): Promise<boolean> => {
    if (stopped || inFlight) return false;
    if (typeof document !== "undefined" && document.hidden) {
      return false;
    }

    const datasetBeforePoll = options.getDataset();
    const filtersBeforePoll = normalizeServerFilters(options.getFilters());
    const expectedFilterKey = buildLogsFilterKey(filtersBeforePoll);
    if (datasetBeforePoll && datasetBeforePoll.filterKey !== expectedFilterKey) {
      return false;
    }

    const isPollStillValid = () =>
      !stopped &&
      options.getDataset() === datasetBeforePoll &&
      buildLogsFilterKey(normalizeServerFilters(options.getFilters())) === expectedFilterKey;

    inFlight = true;
    lastAttemptAt = Date.now();
    try {
      const { dataset, diff } = await pollLogsIncremental(
        datasetBeforePoll,
        filtersBeforePoll,
        {
          fetcher: options.fetcher,
          storage: options.storage,
          shouldCommit: isPollStillValid,
        }
      );
      if (isPollStillValid() && diff.changed) {
        options.onIncrementalUpdate(dataset, diff);
        return true;
      }
      return false;
    } catch (err) {
      if (isPollStillValid()) {
        options.onPollError?.(err);
      }
      return false;
    } finally {
      inFlight = false;
    }
  };

  const timer = setInterval(() => {
    void runNow();
  }, intervalMs);

  const onVisibilityChange = () => {
    if (stopped || typeof document === "undefined" || document.hidden) return;
    if (Date.now() - lastAttemptAt >= intervalMs) {
      void runNow();
    }
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  return {
    runNow,
    stop: () => {
      stopped = true;
      clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    },
  };
}

/**
 * Applies client-side search, HTTP method filter, repeated visits filter, and sort order
 * over loaded/cached entries.
 */
export function applyClientFiltersAndSort(
  entries: NormalizedLogEntry[],
  clientState: ClientLogFilterState
): NormalizedLogEntry[] {
  const query = clientState.search.trim().toLowerCase();
  const targetMethod = clientState.method.trim().toUpperCase();

  const filtered = entries.filter((entry) => {
    if (targetMethod && targetMethod !== "ALL" && entry.method.toUpperCase() !== targetMethod) {
      return false;
    }

    if (clientState.repeatedOnly && entry.visits <= 1) {
      return false;
    }

    if (!query) return true;

    const ua = resolveLogUserAgent(entry).toLowerCase();
    const haystack = [
      entry._id,
      entry.level,
      entry.method,
      entry.endpoint,
      String(entry.statusCode),
      entry.ip,
      ua,
      entry.dayKey ?? "",
      entry.message,
      hasLogMetadata(entry.metadata) ? JSON.stringify(entry.metadata) : "",
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    const ta = parseTimestampMs(a.timestamp);
    const tb = parseTimestampMs(b.timestamp);

    if (clientState.sort === "oldest") {
      return ta !== tb ? ta - tb : a._id.localeCompare(b._id);
    }
    if (clientState.sort === "visits") {
      if (b.visits !== a.visits) return b.visits - a.visits;
      return tb - ta;
    }
    if (clientState.sort === "status") {
      if (b.statusCode !== a.statusCode) return b.statusCode - a.statusCode;
      return tb - ta;
    }
    // default "newest"
    return tb !== ta ? tb - ta : b._id.localeCompare(a._id);
  });

  return sorted;
}

/**
 * Groups filtered logs into reverse-chronological (newest -> oldest) UTC months
 * while keeping chronological log entries within each month.
 * Used by Compact Circuit Timeline mode regardless of Full mode sort order.
 */
export function buildChronologicalMonthBuckets(
  entries: ReadonlyArray<ILogEntry>
): UtcMonthBucket[] {
  const byMonth = new Map<string, NormalizedLogEntry[]>();
  for (const rawEntry of entries) {
    const entry = normalizeLogEntry(rawEntry);
    const monthKey = getUtcMonthKey(entry.timestamp);
    if (monthKey === "unknown") continue;
    const list = byMonth.get(monthKey);
    if (list) {
      list.push(entry);
    } else {
      byMonth.set(monthKey, [entry]);
    }
  }

  const monthKeys = Array.from(byMonth.keys()).sort((a, b) => b.localeCompare(a));
  return monthKeys.map((monthKey) => {
    const logs = [...(byMonth.get(monthKey) ?? [])].sort((a, b) => {
      const diff = parseTimestampMs(a.timestamp) - parseTimestampMs(b.timestamp);
      return diff !== 0 ? diff : a._id.localeCompare(b._id);
    });
    return {
      monthKey,
      label: formatMonthShortLabel(monthKey),
      year: monthKey.slice(0, 4),
      logs,
    };
  });
}

/**
 * Reads/writes persisted NERV logs view mode (`"detail"` default on first visit).
 */
export function readPersistedLogsViewMode(): LogsViewMode {
  if (typeof window === "undefined") return "detail";
  try {
    const raw = window.localStorage.getItem(LOGS_VIEW_MODE_STORAGE_KEY);
    return raw === "compact" ? "compact" : "detail";
  } catch {
    return "detail";
  }
}

export function writePersistedLogsViewMode(mode: LogsViewMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOGS_VIEW_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export interface CatalogEndpointDef {
  method: string;
  path: string;
}

/**
 * Verified `about-core` endpoint catalog from `.agents/backend mem/API_HANDOFF.md` (§3).
 */
export const ABOUT_CORE_ENDPOINT_CATALOG: ReadonlyArray<CatalogEndpointDef> = [
  { method: "GET", path: "/health" },
  { method: "GET", path: "/api/v1/health" },
  { method: "GET", path: "/api/v1/projects" },
  { method: "GET", path: "/api/v1/projects/categories" },
  { method: "GET", path: "/api/v1/projects/:slug" },
  { method: "POST", path: "/api/v1/projects" },
  { method: "PUT", path: "/api/v1/projects/:id" },
  { method: "DELETE", path: "/api/v1/projects/:id" },
  { method: "GET", path: "/api/v1/admin/projects" },
  { method: "POST", path: "/api/v1/projects/:slug/versions" },
  { method: "PUT", path: "/api/v1/projects/:slug/versions/:versionId" },
  { method: "DELETE", path: "/api/v1/projects/:slug/versions/:versionId" },
  { method: "POST", path: "/api/v1/projects/:slug/gallery" },
  { method: "PUT", path: "/api/v1/projects/:slug/gallery/order" },
  { method: "PUT", path: "/api/v1/projects/:slug/gallery/:imageId" },
  { method: "DELETE", path: "/api/v1/projects/:slug/gallery/:imageId" },
  { method: "POST", path: "/api/v1/projects/:slug/versions/:versionId/gallery" },
  { method: "PUT", path: "/api/v1/projects/:slug/versions/:versionId/gallery/order" },
  { method: "PUT", path: "/api/v1/projects/:slug/versions/:versionId/gallery/:imageId" },
  { method: "DELETE", path: "/api/v1/projects/:slug/versions/:versionId/gallery/:imageId" },
  { method: "GET", path: "/api/v1/people" },
  { method: "GET", path: "/api/v1/people/:id" },
  { method: "POST", path: "/api/v1/people" },
  { method: "PUT", path: "/api/v1/people/:id" },
  { method: "DELETE", path: "/api/v1/people/:id" },
  { method: "GET", path: "/api/v1/skills" },
  { method: "GET", path: "/api/v1/skills/:id" },
  { method: "POST", path: "/api/v1/skills" },
  { method: "PUT", path: "/api/v1/skills/:id" },
  { method: "DELETE", path: "/api/v1/skills/:id" },
  { method: "GET", path: "/api/v1/certificates" },
  { method: "GET", path: "/api/v1/certificates/:id" },
  { method: "POST", path: "/api/v1/certificates" },
  { method: "PUT", path: "/api/v1/certificates/:id" },
  { method: "DELETE", path: "/api/v1/certificates/:id" },
  { method: "GET", path: "/api/v1/achievements" },
  { method: "GET", path: "/api/v1/achievements/:id" },
  { method: "POST", path: "/api/v1/achievements" },
  { method: "PUT", path: "/api/v1/achievements/:id" },
  { method: "DELETE", path: "/api/v1/achievements/:id" },
  { method: "GET", path: "/api/v1/experiences" },
  { method: "GET", path: "/api/v1/experiences/:id" },
  { method: "POST", path: "/api/v1/experiences" },
  { method: "POST", path: "/api/v1/experiences/:organization/positions" },
  { method: "PUT", path: "/api/v1/experiences/:id" },
  { method: "DELETE", path: "/api/v1/experiences/:id" },
  { method: "GET", path: "/api/v1/config" },
  { method: "POST", path: "/api/v1/config" },
  { method: "PUT", path: "/api/v1/config" },
  { method: "POST", path: "/api/v1/config/resume" },
  { method: "GET", path: "/api/v1/admin/logs" },
];

export interface ApiVisitSummaryItem {
  routeKey: string; // e.g. "GET /api/v1/projects/:slug"
  visits: number;
}

export interface DailyTelemetrySummary {
  errRate: string; // e.g. "1.42"
  errCount: number;
  successRate: string; // e.g. "98.58"
  successCount: number;
  requests: number;
  uniqueVisitors: number;
  visitedApis: ApiVisitSummaryItem[];
  unvisitedApis: string[];
}

function splitPathSegments(pathStr: string): string[] {
  const withoutQuery = pathStr.split("?")[0] || "/";
  const trimmed =
    withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, "") : withoutQuery;
  if (trimmed === "/") return [];
  return trimmed.split("/").filter(Boolean);
}

/**
 * Strips query parameters and matches incoming `(method, endpoint)` against the verified
 * `about-core` endpoint catalog (preferring static segments over `:param` wildcards).
 */
export function normalizeEndpointToCatalogRoute(
  method: string,
  endpoint: string
): string {
  const upperMethod = (method || "GET").trim().toUpperCase();
  const actualSegments = splitPathSegments(endpoint);
  const strippedPath =
    actualSegments.length === 0 ? "/" : `/${actualSegments.join("/")}`;

  let bestMatch: { routeKey: string; literalMatches: number } | null = null;

  for (const def of ABOUT_CORE_ENDPOINT_CATALOG) {
    if (def.method !== upperMethod) continue;
    const defSegments = splitPathSegments(def.path);
    if (defSegments.length !== actualSegments.length) continue;

    let literalMatches = 0;
    let isMatch = true;
    for (let i = 0; i < defSegments.length; i += 1) {
      const patternSeg = defSegments[i];
      const actualSeg = actualSegments[i];
      if (patternSeg.startsWith(":")) {
        if (!actualSeg) {
          isMatch = false;
          break;
        }
      } else if (patternSeg === actualSeg) {
        literalMatches += 1;
      } else {
        isMatch = false;
        break;
      }
    }

    if (isMatch && (!bestMatch || literalMatches > bestMatch.literalMatches)) {
      bestMatch = {
        routeKey: `${def.method} ${def.path}`,
        literalMatches,
      };
    }
  }

  return bestMatch ? bestMatch.routeKey : `${upperMethod} ${strippedPath}`;
}

/**
 * Computes Daily Telemetry Summary metrics for a UTC date group without mixing unvisited routes
 * into `visitedApis`.
 */
export function summarizeDailyTelemetry(entries: ILogEntry[]): DailyTelemetrySummary {
  let requests = 0;
  let errCount = 0;
  let successCount = 0;
  const distinctIps = new Set<string>();
  const visitCounts = new Map<string, number>();

  for (const entry of entries) {
    const weight =
      typeof entry.visits === "number" && Number.isFinite(entry.visits) && entry.visits >= 1
        ? entry.visits
        : 1;

    requests += weight;
    if (entry.level === "ERROR" || entry.statusCode >= 500) {
      errCount += weight;
    }
    if (entry.statusCode < 400) {
      successCount += weight;
    }
    const cleanIp = entry.ip?.trim();
    if (cleanIp) {
      distinctIps.add(cleanIp);
    }

    const routeKey = normalizeEndpointToCatalogRoute(entry.method, entry.endpoint);
    visitCounts.set(routeKey, (visitCounts.get(routeKey) ?? 0) + weight);
  }

  const errRate =
    requests === 0 ? "0.00" : ((errCount / requests) * 100).toFixed(2);
  const successRate =
    requests === 0 ? "0.00" : ((successCount / requests) * 100).toFixed(2);

  const visitedApis: ApiVisitSummaryItem[] = Array.from(visitCounts.entries())
    .map(([routeKey, visits]) => ({ routeKey, visits }))
    .sort((a, b) =>
      b.visits !== a.visits ? b.visits - a.visits : a.routeKey.localeCompare(b.routeKey)
    );

  const unvisitedApis: string[] = [];
  for (const def of ABOUT_CORE_ENDPOINT_CATALOG) {
    const key = `${def.method} ${def.path}`;
    if (!visitCounts.has(key)) {
      unvisitedApis.push(key);
    }
  }

  return {
    errRate,
    errCount,
    successRate,
    successCount,
    requests,
    uniqueVisitors: distinctIps.size,
    visitedApis,
    unvisitedApis,
  };
}
