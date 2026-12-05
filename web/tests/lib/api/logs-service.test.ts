import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  getLogs,
  normalizeLogEntry,
  serializeLogQueryParams,
} from "@/lib/api/logService";
import { ILogEntry, ILogsResponse, NormalizedLogEntry } from "@/lib/api/types";
import {
  applyClientFiltersAndSort,
  buildChronologicalMonthBuckets,
  buildLogsFilterKey,
  clearLogsCache,
  createLogsSyncController,
  fetchLogsInitialOrCached,
  fetchOlderLogsPage,
  formatMonthShortLabel,
  formatUtcTimeShort,
  formatUtcTimestamp,
  hasLogMetadata,
  hasLogStack,
  LOGS_DEFAULT_PAGE_LIMIT,
  LOGS_SYNC_INTERVAL_MS,
  LOGS_SYNC_POLL_LIMIT,
  mergeLogEntriesIncremental,
  pollLogsIncremental,
  readLogsCache,
  resolveLogUserAgent,
  StorageLike,
} from "@/app/admin/logs/logsService";

class MockStorage implements StorageLike {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

function makeLog(overrides: Partial<ILogEntry> = {}): NormalizedLogEntry {
  return {
    _id: "670fa123456789abcdef0001",
    timestamp: "2026-10-17T09:42:00.000Z",
    level: "INFO",
    method: "GET",
    endpoint: "/api/v1/projects",
    statusCode: 200,
    ip: "127.0.0.1",
    userAgent: "Mozilla/5.0",
    dayKey: "2026-10-17",
    visits: 1,
    message: "GET /api/v1/projects 200",
    metadata: {},
    stack: null,
    ...overrides,
  };
}

function makePaginatedResponse(
  data: ILogEntry[],
  opts: Partial<ILogsResponse> = {}
): ILogsResponse {
  return {
    success: true,
    count: data.length,
    total: opts.total ?? data.length,
    page: opts.page ?? 1,
    totalPages: opts.totalPages ?? 1,
    data,
  };
}

describe("Phase 1 — Logs Service, Query Serialization & Normalization", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = "https://api.about.example.com";
    process.env.ADMIN_SECRET = "test-admin-secret";
    clearLogsCache(undefined, null);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    clearLogsCache(undefined, null);
  });

  test("serializeLogQueryParams enforces date > month > year precedence and clamps limits/page", () => {
    assert.deepEqual(
      serializeLogQueryParams({
        date: "2026-10-17",
        month: "2026-10",
        year: "2026",
        level: "WARN",
        page: 0,
        limit: 999,
      }),
      {
        date: "2026-10-17",
        month: undefined,
        year: undefined,
        level: "WARN",
        page: 1,
        limit: 500,
      }
    );

    assert.deepEqual(
      serializeLogQueryParams({
        month: "2026-10",
        year: "2026",
        limit: 0,
      }),
      {
        date: undefined,
        month: "2026-10",
        year: undefined,
        level: undefined,
        page: undefined,
        limit: 1,
      }
    );

    assert.deepEqual(
      serializeLogQueryParams({
        year: "2026",
        page: 3,
        limit: 200,
      }),
      {
        date: undefined,
        month: undefined,
        year: "2026",
        level: undefined,
        page: 3,
        limit: 200,
      }
    );
  });

  test("getLogs serializes params and normalizes missing visits to 1", async () => {
    let requestedUrl = "";
    global.fetch = (async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      const rawEntry: ILogEntry = {
        _id: "id-1",
        timestamp: "2026-10-17T08:00:00.000Z",
        level: "INFO",
        method: "GET",
        endpoint: "/api/v1/health",
        statusCode: 200,
        ip: "::1",
        message: "ok",
      };
      return new Response(
        JSON.stringify(makePaginatedResponse([rawEntry])),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const res = await getLogs({
      month: "2026-10",
      year: "2026", // overridden by month
      level: "INFO",
      page: 2,
      limit: 200,
    });

    assert.equal(
      requestedUrl,
      "https://api.about.example.com/api/v1/admin/logs?month=2026-10&level=INFO&page=2&limit=200"
    );
    assert.equal(res.data[0].visits, 1);
    assert.equal(normalizeLogEntry(makeLog({ visits: 5 })).visits, 5);
  });
});

describe("Phase 1 — Two-Tier Cache & Pagination", () => {
  beforeEach(() => {
    clearLogsCache(undefined, null);
  });

  test("fetchLogsInitialOrCached hits memory and sessionStorage cache without repeat fetches", async () => {
    const storage = new MockStorage();
    let fetchCount = 0;
    const log1 = makeLog({ _id: "a1", visits: 3 });

    const fetcher = async (params?: Parameters<typeof getLogs>[0]) => {
      fetchCount += 1;
      assert.equal(params?.limit, LOGS_DEFAULT_PAGE_LIMIT);
      assert.equal(params?.level, "INFO");
      return makePaginatedResponse([log1], { total: 1, page: 1, totalPages: 1 });
    };

    const first = await fetchLogsInitialOrCached(
      { level: "INFO" },
      { storage, fetcher }
    );
    assert.equal(fetchCount, 1);
    assert.equal(first.fromCache, false);
    assert.equal(first.dataset.entries.length, 1);
    assert.equal(first.dataset.version, 1);

    // Second call hits in-memory cache (0 network calls)
    const second = await fetchLogsInitialOrCached(
      { level: "INFO" },
      { storage, fetcher }
    );
    assert.equal(fetchCount, 1);
    assert.equal(second.fromCache, true);
    assert.equal(second.dataset.entries[0]._id, "a1");

    // Clear in-memory map while keeping sessionStorage intact -> hydrates from sessionStorage cleanly
    clearLogsCache(undefined, null);
    const key = buildLogsFilterKey({ level: "INFO" });
    const hydrated = readLogsCache(key, storage);
    assert.ok(hydrated);
    assert.equal(hydrated.entries[0].visits, 3);

    const third = await fetchLogsInitialOrCached(
      { level: "INFO" },
      { storage, fetcher }
    );
    assert.equal(fetchCount, 1);
    assert.equal(third.fromCache, true);

    // Distinct filter key triggers a fresh fetch
    const errorFetch = await fetchLogsInitialOrCached(
      { level: "ERROR" },
      {
        storage,
        fetcher: async (params) => {
          fetchCount += 1;
          assert.equal(params?.level, "ERROR");
          return makePaginatedResponse([makeLog({ _id: "e1", level: "ERROR", statusCode: 500 })]);
        },
      }
    );
    assert.equal(fetchCount, 2);
    assert.equal(errorFetch.fromCache, false);
  });

  test("fetchOlderLogsPage appends page 2 without duplicating existing entries", async () => {
    const storage = new MockStorage();
    const log1 = makeLog({ _id: "n1", timestamp: "2026-10-17T12:00:00.000Z" });
    const log2 = makeLog({ _id: "n2", timestamp: "2026-10-16T12:00:00.000Z" });

    const { dataset: page1 } = await fetchLogsInitialOrCached(
      {},
      {
        storage,
        fetcher: async () =>
          makePaginatedResponse([log1], { page: 1, totalPages: 2, total: 2 }),
      }
    );

    const page2 = await fetchOlderLogsPage(
      page1,
      {},
      {
        storage,
        fetcher: async (params) => {
          assert.equal(params?.page, 2);
          // Backend returns log1 overlap plus older log2
          return makePaginatedResponse([log1, log2], { page: 2, totalPages: 2, total: 2 });
        },
      }
    );

    assert.equal(page2.loadedPage, 2);
    assert.equal(page2.entries.length, 2);
    assert.deepEqual(
      page2.entries.map((e) => e._id),
      ["n1", "n2"]
    );
    assert.equal(page2.version, 2);
  });

  test("fetchOlderLogsPage ignores mismatched filterKey without network calls or storage mutation", async () => {
    const storage = new MockStorage();
    const { dataset: infoPage1 } = await fetchLogsInitialOrCached(
      { level: "INFO" },
      {
        storage,
        fetcher: async () =>
          makePaginatedResponse([makeLog({ _id: "i1" })], {
            page: 1,
            totalPages: 2,
            total: 2,
          }),
      }
    );

    let fetchCalled = false;
    const result = await fetchOlderLogsPage(
      infoPage1,
      { level: "ERROR" },
      {
        storage,
        fetcher: async () => {
          fetchCalled = true;
          return makePaginatedResponse([]);
        },
      }
    );

    assert.equal(fetchCalled, false);
    assert.strictEqual(result, infoPage1);
  });
});

describe("Phase 1 — 5-Minute Incremental Diff & Background Sync", () => {
  beforeEach(() => {
    clearLogsCache(undefined, null);
  });

  test("mergeLogEntriesIncremental preserves reference when nothing changed and updates only on new/updated logs", () => {
    const base = [
      makeLog({
        _id: "m1",
        timestamp: "2026-04-02T10:00:00.000Z",
        visits: 2,
      }),
      makeLog({
        _id: "m2",
        timestamp: "2026-03-15T08:00:00.000Z",
        level: "WARN",
        statusCode: 404,
      }),
    ];

    // Identical poll -> no mutation, exact array reference preserved
    const unchanged = mergeLogEntriesIncremental(base, [
      makeLog({
        _id: "m1",
        timestamp: "2026-04-02T10:00:00.000Z",
        visits: 2,
      }),
    ]);
    assert.equal(unchanged.changed, false);
    assert.strictEqual(unchanged.entries, base);
    assert.equal(unchanged.addedCount, 0);
    assert.equal(unchanged.updatedCount, 0);
    assert.deepEqual(unchanged.affectedMonthKeys, []);

    // Deduped GET log increments visits 2 -> 3 & refreshes timestamp
    const updatedVisits = mergeLogEntriesIncremental(base, [
      makeLog({
        _id: "m1",
        timestamp: "2026-04-02T11:30:00.000Z",
        visits: 3,
        message: "GET /api/v1/projects 200 (visits: 3)",
      }),
    ]);
    assert.equal(updatedVisits.changed, true);
    assert.equal(updatedVisits.addedCount, 0);
    assert.equal(updatedVisits.updatedCount, 1);
    assert.equal(updatedVisits.entries[0].visits, 3);
    assert.deepEqual(updatedVisits.affectedMonthKeys, ["2026-04"]);

    // New error log arrives in May
    const added = mergeLogEntriesIncremental(updatedVisits.entries, [
      makeLog({
        _id: "m3",
        timestamp: "2026-05-01T00:05:00.000Z",
        level: "ERROR",
        method: "POST",
        statusCode: 500,
      }),
    ]);
    assert.equal(added.changed, true);
    assert.equal(added.addedCount, 1);
    assert.equal(added.entries.length, 3);
    assert.equal(added.entries[0]._id, "m3");
    assert.deepEqual(added.affectedMonthKeys, ["2026-05"]);
  });

  test("pollLogsIncremental skips version bump on identical logs and createLogsSyncController notifies only on changes", async () => {
    const storage = new MockStorage();
    assert.equal(LOGS_SYNC_INTERVAL_MS, 300_000);

    const initialLog = makeLog({
      _id: "sync-1",
      timestamp: "2026-10-17T09:00:00.000Z",
      visits: 1,
    });
    const { dataset } = await fetchLogsInitialOrCached(
      {},
      {
        storage,
        fetcher: async () => makePaginatedResponse([initialLog]),
      }
    );

    let activeDataset = dataset;
    let pollStep = 0;
    const notifications: number[] = [];

    const controller = createLogsSyncController({
      intervalMs: 300_000,
      getDataset: () => activeDataset,
      getFilters: () => ({}),
      storage,
      fetcher: async (params) => {
        assert.equal(params?.page, 1);
        assert.equal(params?.limit, LOGS_SYNC_POLL_LIMIT);
        pollStep += 1;
        if (pollStep === 1) {
          // Step 1: Identical log
          return makePaginatedResponse([initialLog]);
        }
        // Step 2: New log arrived
        return makePaginatedResponse([
          makeLog({
            _id: "sync-2",
            timestamp: "2026-10-17T09:05:00.000Z",
            level: "ERROR",
            statusCode: 500,
          }),
          initialLog,
        ]);
      },
      onIncrementalUpdate: (next, diff) => {
        activeDataset = next;
        notifications.push(diff.addedCount);
      },
    });

    try {
      const changed1 = await controller.runNow();
      assert.equal(changed1, false);
      assert.equal(notifications.length, 0);
      assert.equal(activeDataset.version, 1);

      const changed2 = await controller.runNow();
      assert.equal(changed2, true);
      assert.deepEqual(notifications, [1]);
      assert.equal(activeDataset.version, 2);
      assert.equal(activeDataset.entries.length, 2);
    } finally {
      controller.stop();
    }

    // Verify pollLogsIncremental skips version bump explicitly
    const noChangeRes = await pollLogsIncremental(
      activeDataset,
      {},
      {
        storage,
        fetcher: async () => makePaginatedResponse(activeDataset.entries),
      }
    );
    assert.equal(noChangeRes.diff.changed, false);
    assert.equal(noChangeRes.dataset.version, activeDataset.version);
  });

  test("createLogsSyncController drops mismatched or superseded filter polls without corrupting storage", async () => {
    const storage = new MockStorage();
    const { dataset: infoDataset } = await fetchLogsInitialOrCached(
      { level: "INFO" },
      {
        storage,
        fetcher: async () => makePaginatedResponse([makeLog({ _id: "info-1", level: "INFO" })]),
      }
    );
    const { dataset: errDataset } = await fetchLogsInitialOrCached(
      { level: "ERROR" },
      {
        storage,
        fetcher: async () =>
          makePaginatedResponse([makeLog({ _id: "err-1", level: "ERROR", statusCode: 500 })]),
      }
    );

    let activeDataset = infoDataset;
    let activeFilters: { level?: "INFO" | "ERROR" } = { level: "ERROR" };
    let pollCalls = 0;
    const emitted: string[] = [];

    const controller = createLogsSyncController({
      intervalMs: 300_000,
      getDataset: () => activeDataset,
      getFilters: () => activeFilters,
      storage,
      fetcher: async () => {
        pollCalls += 1;
        // Filter switches while this poll is in flight
        activeDataset = errDataset;
        return makePaginatedResponse([
          makeLog({ _id: "stale-new-info", level: "INFO", timestamp: "2026-10-18T00:00:00.000Z" }),
        ]);
      },
      onIncrementalUpdate: (next) => {
        emitted.push(next.filterKey);
      },
    });

    try {
      // Mismatched filterKey before poll: skipped without calling fetcher
      const skippedMismatch = await controller.runNow();
      assert.equal(skippedMismatch, false);
      assert.equal(pollCalls, 0);

      // Align filter, then switch activeDataset mid-flight during fetch -> dropped before storage commit
      activeFilters = { level: "INFO" };
      const droppedInFlight = await controller.runNow();
      assert.equal(droppedInFlight, false);
      assert.equal(pollCalls, 1);
      assert.equal(emitted.length, 0);

      const persistedInfo = readLogsCache(buildLogsFilterKey({ level: "INFO" }), storage);
      assert.equal(persistedInfo?.entries.length, 1);
      assert.equal(persistedInfo?.entries[0]._id, "info-1");
    } finally {
      controller.stop();
    }
  });
});

describe("Phase 1 — Client Filtering, Sorting, Metadata & UTC Grouping", () => {
  test("applyClientFiltersAndSort supports search, method filter, repeatedOnly, and 4 sort orders", () => {
    const entries: NormalizedLogEntry[] = [
      makeLog({
        _id: "log-get",
        timestamp: "2026-01-10T10:00:00.000Z",
        level: "INFO",
        method: "GET",
        endpoint: "/api/v1/projects",
        statusCode: 200,
        visits: 7,
        ip: "10.0.0.1",
        userAgent: "Curl/8.0",
        metadata: { cache: "hit" },
      }),
      makeLog({
        _id: "log-err",
        timestamp: "2026-04-05T12:30:45.000Z",
        level: "ERROR",
        method: "POST",
        endpoint: "/api/v1/admin/upload",
        statusCode: 500,
        visits: 1,
        ip: "192.168.1.50",
        userAgent: "",
        metadata: { userAgent: "MobileSafari/17", reason: "Cloudinary timeout" },
        stack: "Error: Upload timeout\n at upload.ts:42",
      }),
      makeLog({
        _id: "log-warn",
        timestamp: "2026-02-20T05:15:00.000Z",
        level: "WARN",
        method: "PUT",
        endpoint: "/api/v1/config",
        statusCode: 400,
        visits: 1,
      }),
    ];

    // Text search matches nested metadata + userAgent fallback
    const metaMatch = applyClientFiltersAndSort(entries, {
      search: "Cloudinary timeout",
      method: "ALL",
      repeatedOnly: false,
      sort: "newest",
    });
    assert.deepEqual(
      metaMatch.map((e) => e._id),
      ["log-err"]
    );

    // Method filter + repeatedOnly
    const repeatedOnly = applyClientFiltersAndSort(entries, {
      search: "",
      method: "GET",
      repeatedOnly: true,
      sort: "newest",
    });
    assert.deepEqual(
      repeatedOnly.map((e) => e._id),
      ["log-get"]
    );

    // Sort orders
    assert.deepEqual(
      applyClientFiltersAndSort(entries, {
        search: "",
        method: "ALL",
        repeatedOnly: false,
        sort: "oldest",
      }).map((e) => e._id),
      ["log-get", "log-warn", "log-err"]
    );
    assert.deepEqual(
      applyClientFiltersAndSort(entries, {
        search: "",
        method: "ALL",
        repeatedOnly: false,
        sort: "visits",
      }).map((e) => e._id),
      ["log-get", "log-err", "log-warn"]
    );
    assert.deepEqual(
      applyClientFiltersAndSort(entries, {
        search: "",
        method: "ALL",
        repeatedOnly: false,
        sort: "status",
      }).map((e) => e._id),
      ["log-err", "log-warn", "log-get"]
    );

    // Formatting & metadata/stack guards
    assert.equal(resolveLogUserAgent(entries[1]), "MobileSafari/17");
    assert.equal(resolveLogUserAgent(entries[2]), "Mozilla/5.0");
    assert.equal(hasLogMetadata({}), false);
    assert.equal(hasLogMetadata(entries[0].metadata), true);
    assert.equal(hasLogStack(null), false);
    assert.equal(hasLogStack(entries[1].stack), true);
    assert.equal(formatUtcTimestamp("2026-04-05T12:30:45.000Z"), "2026-04-05 12:30:45 UTC");
    assert.equal(formatUtcTimeShort("2026-04-05T12:30:45.000Z"), "12:30:45");
    assert.equal(formatMonthShortLabel("2026-04"), "APR");

    // Reverse-chronological UTC month buckets (newest -> oldest)
    const buckets = buildChronologicalMonthBuckets(entries);
    assert.deepEqual(
      buckets.map((b) => `${b.monthKey}:${b.label}:${b.logs.length}`),
      ["2026-04:APR:1", "2026-02:Feb:1", "2026-01:Jan:1"]
    );
  });
});
