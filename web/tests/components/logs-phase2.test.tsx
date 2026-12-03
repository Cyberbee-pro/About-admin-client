import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { ApiClientError } from "@/lib/api/client";
import { ILogEntry } from "@/lib/api/types";
import AdminLogsPage, { classifyLogsError } from "@/app/admin/logs/page";
import { LogsDetailView } from "@/app/admin/logs/components/LogsDetailView";
import { LogsToolbar } from "@/app/admin/logs/components/LogsToolbar";
import { LogsFilterPopover } from "@/app/admin/logs/components/LogsFilterPopover";
import { LogsSortMenu } from "@/app/admin/logs/components/LogsSortMenu";
import {
  LOGS_VIEW_MODE_STORAGE_KEY,
  readPersistedLogsViewMode,
  writePersistedLogsViewMode,
} from "@/app/admin/logs/logsService";

function makeLog(overrides: Partial<ILogEntry> = {}): ILogEntry {
  return {
    _id: "670fa123456789abcdef1001",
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

describe("Phase 2 — Logs Page Default State, localStorage Persistence & Error Mapping", () => {
  test("AdminLogsPage defaults to Full Mode on initial SSR render and keeps toolbar + loading viewport separate", () => {
    const html = renderToString(<AdminLogsPage />);
    assert.match(html, /\[Full mode\]/);
    assert.match(html, /data-testid="logs-toolbar"/);
    assert.match(html, /data-testid="logs-loading-state"/);
    assert.match(html, /SYNCING MAGI SYSTEM LOGS/);
    assert.match(html, /haz_strip\.svg/);
  });

  test("HeaderTitle maps /admin/logs segment cleanly to Dashboard > logs breadcrumb", () => {
    const headerSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/HeaderTitle.tsx"),
      "utf8"
    );
    assert.match(headerSrc, /logs:\s*"logs"/);
  });

  test("readPersistedLogsViewMode defaults to detail and persists toggle in nerv_logs_view_mode", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;

    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    };

    try {
      assert.equal(readPersistedLogsViewMode(), "detail");
      writePersistedLogsViewMode("compact");
      assert.equal(store.get(LOGS_VIEW_MODE_STORAGE_KEY), "compact");
      assert.equal(readPersistedLogsViewMode(), "compact");
      writePersistedLogsViewMode("detail");
      assert.equal(readPersistedLogsViewMode(), "detail");
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  test("classifyLogsError maps 401 Unauthorized to NERV auth error without exposing secrets", () => {
    const authErr = classifyLogsError(new ApiClientError(401, "Invalid token"));
    assert.equal(authErr.status, 401);
    assert.equal(authErr.message, "ADMIN AUTH REQUIRED / INVALID TOKEN");

    const serverErr = classifyLogsError(new ApiClientError(500, "Upstream Mongo failure"));
    assert.equal(serverErr.status, 500);
    assert.equal(serverErr.message, "Upstream Mongo failure");
  });
});

describe("Phase 2 — Toolbar, Filter Popover & Sort Menu Components", () => {
  test("LogsToolbar renders search input, filter count badge, sort button, and switch mode button", () => {
    const html = renderToString(
      <LogsToolbar
        searchQuery="/api/v1/projects"
        onSearchQueryChange={() => {}}
        serverFilters={{ level: "ERROR", date: "2026-10-17" }}
        onServerFiltersChange={() => {}}
        methodFilter="POST"
        onMethodFilterChange={() => {}}
        repeatedOnly={true}
        onRepeatedOnlyChange={() => {}}
        sortOrder="visits"
        onSortOrderChange={() => {}}
        viewMode="detail"
        onToggleViewMode={() => {}}
        onResetFilters={() => {}}
      />
    );

    assert.match(html, /Search logs/);
    assert.match(html, /\[FILTER:4\]/);
    assert.match(html, /\[SORT\]/);
    assert.match(html, /\[Switch Mode\]/);
  });

  test("LogsFilterPopover renders ALL/INFO/WARN/ERROR, UTC date/month/year, HTTP method, visits>1, and reset", () => {
    const html = renderToString(
      <LogsFilterPopover
        isOpen={true}
        onClose={() => {}}
        serverFilters={{ level: "WARN", month: "2026-10" }}
        onServerFiltersChange={() => {}}
        methodFilter="GET"
        onMethodFilterChange={() => {}}
        repeatedOnly={true}
        onRepeatedOnlyChange={() => {}}
        onResetFilters={() => {}}
      />
    );

    assert.match(html, /data-testid="logs-filter-popover"/);
    assert.match(html, />ALL</);
    assert.match(html, />INFO</);
    assert.match(html, />WARN</);
    assert.match(html, />ERROR</);
    assert.match(html, /Filter by UTC date/);
    assert.match(html, /Filter by UTC month/);
    assert.match(html, /Filter by UTC year/);
    assert.match(html, /Filter by HTTP method/);
    assert.match(html, /Repeated GET visits only/);
    assert.match(html, /\[RESET FILTERS\]/);
  });

  test("LogsSortMenu renders all 4 sort options with active radio state", () => {
    const html = renderToString(
      <LogsSortMenu
        isOpen={true}
        sortOrder="visits"
        onSortChange={() => {}}
        onClose={() => {}}
      />
    );

    assert.match(html, /Newest first/);
    assert.match(html, /Oldest first/);
    assert.match(html, /Most visits/);
    assert.match(html, /Highest status code/);
    assert.match(html, /aria-checked="true"[^>]*><span>Most visits<\/span>/);
  });
});

describe("Phase 2 — LogsDetailView Cards, Fallbacks, Scrollbar & Pagination", () => {
  test("renders cards with data-log-id, eva-custom-scrollbar, visits badge, n/a fallbacks, and pagination", () => {
    const logWithDetails = makeLog({
      _id: "log-full-1",
      timestamp: "2026-10-17T09:42:00.000Z",
      level: "INFO",
      method: "GET",
      endpoint: "/api/v1/projects",
      statusCode: 200,
      ip: "10.0.0.4",
      userAgent: "Firefox/131.0",
      visits: 6,
      metadata: { cached: true, region: "us-east" },
      stack: null,
    });

    const logWithMissingAndError = makeLog({
      _id: "log-err-2",
      timestamp: "2026-10-16T18:15:30.000Z",
      level: "ERROR",
      method: "POST",
      endpoint: "/api/v1/admin/upload",
      statusCode: 500,
      ip: "192.168.1.99",
      userAgent: "",
      dayKey: "2026-10-16",
      visits: 1,
      metadata: {},
      stack: "Error: Multer overflow\n at upload.ts:88",
    });

    const html = renderToString(
      <LogsDetailView
        logs={[logWithDetails, logWithMissingAndError]}
        sortOrder="newest"
        loadedPage={1}
        totalPages={3}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        highlightedLogId="log-err-2"
      />
    );

    assert.match(html, /eva-custom-scrollbar/);
    assert.match(html, /data-log-id="log-full-1"/);
    assert.match(html, /data-log-id="log-err-2"/);
    assert.match(html, /2026-10-17 \[1\]/);
    assert.match(html, /2026-10-16 \[1\]/);
    assert.match(html, /\[INFO\]/);
    assert.match(html, /\[ERROR\]/);
    assert.match(html, /2026-10-17 09:42:00 UTC/);
    assert.match(html, /×6/);
    assert.match(html, /text-eva-teal[^>]*>200</);
    assert.match(html, /text-eva-red[^>]*>500</);
    assert.match(html, /Firefox\/131\.0/);
    assert.match(html, />n\/a</);
    assert.match(html, /Multer overflow/);
    assert.match(html, /\[expand stack\]/);
    assert.match(html, /Load older logs/);
    assert.match(html, /ring-2 ring-eva-teal/);
  });

  test("omits Load older logs button on final page and renders Ranked Stream header for visits sort", () => {
    const html = renderToString(
      <LogsDetailView
        logs={[makeLog({ _id: "only-1", visits: 4 })]}
        sortOrder="visits"
        loadedPage={2}
        totalPages={2}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
      />
    );

    assert.match(html, /RANKED STREAM \(VISITS\) \[1\]/);
    assert.doesNotMatch(html, /Load older logs/);
  });
});
