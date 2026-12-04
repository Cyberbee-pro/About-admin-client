import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { ApiClientError } from "@/lib/api/client";
import { ILogEntry } from "@/lib/api/types";
import AdminLogsPage, { classifyLogsError } from "@/app/admin/logs/page";
import {
  computeDetailRowCollapseTiming,
  DailyTelemetrySummaryPanel,
  LogsDetailView,
} from "@/app/admin/logs/components/LogsDetailView";
import { LogsToolbar } from "@/app/admin/logs/components/LogsToolbar";
import { LogsFilterPopover } from "@/app/admin/logs/components/LogsFilterPopover";
import { LogsSortMenu } from "@/app/admin/logs/components/LogsSortMenu";
import {
  ABOUT_CORE_ENDPOINT_CATALOG,
  LOGS_VIEW_MODE_STORAGE_KEY,
  normalizeEndpointToCatalogRoute,
  readPersistedLogsViewMode,
  summarizeDailyTelemetry,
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
    assert.match(html, />FULL MODE</);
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
    assert.match(html, />FILTER \(4\)</);
    assert.match(html, />SORT</);
    assert.match(html, />Switch Mode</);
  });

  test("LogsFilterPopover renders ALL/INFO/WARN/ERROR, Day (UTC) selector only (no Month/Year), HTTP method, visits>1, and reset", () => {
    const html = renderToString(
      <LogsFilterPopover
        isOpen={true}
        onClose={() => {}}
        serverFilters={{ level: "WARN", date: "2026-10-17" }}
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
    assert.match(html, /type="date"/);
    assert.doesNotMatch(html, /Filter by UTC month/);
    assert.doesNotMatch(html, /Filter by UTC year/);
    assert.doesNotMatch(html, /type="month"/);
    assert.match(html, /Filter by HTTP method/);
    assert.match(html, /Repeated GET visits only/);
    assert.match(html, />RESET FILTERS</);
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

function createMinimalDomHarness() {
  type Listener = (event: { type: string; target: FakeNode; currentTarget: FakeNode }) => void;

  class FakeNode {
    nodeType: number;
    nodeName: string;
    tagName: string;
    parentNode: FakeNode | null = null;
    childNodes: FakeNode[] = [];
    attributes = new Map<string, string>();
    style: Record<string, string> = {};
    listeners = new Map<string, Set<Listener>>();
    ownerDocument: FakeDocument;
    private _text = "";

    constructor(nodeType: number, nodeName: string, ownerDocument: FakeDocument) {
      this.nodeType = nodeType;
      this.nodeName = nodeName;
      this.tagName = nodeName;
      this.ownerDocument = ownerDocument;
    }

    get firstChild(): FakeNode | null {
      return this.childNodes[0] ?? null;
    }

    get nextSibling(): FakeNode | null {
      if (!this.parentNode) return null;
      const idx = this.parentNode.childNodes.indexOf(this);
      return idx >= 0 ? this.parentNode.childNodes[idx + 1] ?? null : null;
    }

    get nodeValue(): string {
      return this._text;
    }

    set nodeValue(val: string) {
      this._text = String(val ?? "");
    }

    get textContent(): string {
      if (this.nodeType === 3 || this.nodeType === 8) return this._text;
      return this.childNodes.map((c) => c.textContent).join("");
    }

    set textContent(val: string) {
      const str = String(val ?? "");
      this._text = str;
      if (this.nodeType === 1) {
        this.childNodes = [];
        if (str) {
          const textNode = new FakeNode(3, "#text", this.ownerDocument);
          textNode._text = str;
          textNode.parentNode = this;
          this.childNodes.push(textNode);
        }
      }
    }

    appendChild(child: FakeNode): FakeNode {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }

    insertBefore(newChild: FakeNode, refChild: FakeNode | null): FakeNode {
      if (!refChild) return this.appendChild(newChild);
      if (newChild.parentNode) newChild.parentNode.removeChild(newChild);
      const idx = this.childNodes.indexOf(refChild);
      if (idx === -1) return this.appendChild(newChild);
      newChild.parentNode = this;
      this.childNodes.splice(idx, 0, newChild);
      return newChild;
    }

    removeChild(child: FakeNode): FakeNode {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }

    setAttribute(name: string, value: string): void {
      this.attributes.set(name, String(value));
    }

    getAttribute(name: string): string | null {
      return this.attributes.get(name) ?? null;
    }

    removeAttribute(name: string): void {
      this.attributes.delete(name);
    }

    addEventListener(type: string, fn: Listener): void {
      let set = this.listeners.get(type);
      if (!set) {
        set = new Set();
        this.listeners.set(type, set);
      }
      set.add(fn);
    }

    removeEventListener(type: string, fn: Listener): void {
      this.listeners.get(type)?.delete(fn);
    }

    dispatchEvent(event: { type: string }): boolean {
      const evt: {
        type: string;
        target: FakeNode;
        currentTarget: FakeNode;
        bubbles: boolean;
        cancelable: boolean;
        preventDefault: () => void;
        stopPropagation: () => void;
      } = {
        ...event,
        target: this as FakeNode,
        currentTarget: this as FakeNode,
        bubbles: true,
        cancelable: true,
        preventDefault() {},
        stopPropagation() {},
      };
      let cursor: FakeNode | null = this as FakeNode;
      while (cursor) {
        evt.currentTarget = cursor;
        for (const fn of Array.from(cursor.listeners.get(event.type) ?? [])) {
          fn(evt);
        }
        cursor = cursor.parentNode;
      }
      return true;
    }

    querySelector(selector: string): FakeNode | null {
      const attrMatch = /^\[([a-zA-Z0-9_-]+)="([^"]+)"\]$/.exec(selector);
      const matches = (node: FakeNode): boolean => {
        if (node.nodeType !== 1) return false;
        if (attrMatch) {
          return node.getAttribute(attrMatch[1]) === attrMatch[2];
        }
        return false;
      };
      const queue = [...this.childNodes];
      while (queue.length > 0) {
        const current = queue.shift()!;
        if (matches(current)) return current;
        queue.unshift(...current.childNodes);
      }
      return null;
    }
  }

  class FakeIFrame {}

  class FakeDocument {
    documentElement: FakeNode;
    body: FakeNode;
    activeElement: FakeNode | null = null;
    defaultView: unknown = null;

    constructor() {
      this.documentElement = new FakeNode(1, "HTML", this);
      this.body = new FakeNode(1, "BODY", this);
      this.documentElement.appendChild(this.body);
    }

    createElement(tag: string): FakeNode {
      return new FakeNode(1, tag.toUpperCase(), this);
    }

    createElementNS(_ns: string, tag: string): FakeNode {
      return new FakeNode(1, tag, this);
    }

    createTextNode(text: string): FakeNode {
      const node = new FakeNode(3, "#text", this);
      node.nodeValue = text;
      return node;
    }

    createComment(text: string): FakeNode {
      const node = new FakeNode(8, "#comment", this);
      node.nodeValue = text;
      return node;
    }

    querySelector(selector: string): FakeNode | null {
      return this.body.querySelector(selector);
    }

    addEventListener(): void {}
    removeEventListener(): void {}
  }

  const doc = new FakeDocument();
  const win = {
    document: doc,
    HTMLIFrameElement: FakeIFrame,
    requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0),
    cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
    Event: class {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    },
  };
  doc.defaultView = win;
  return { doc, win, FakeNode, FakeIFrame };
}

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

  test("left-spine op-ind renders 3x size rotated -90deg and date headers toggle Daily Telemetry Summary", () => {
    const logs = [
      makeLog({
        _id: "d1",
        timestamp: "2026-10-17T10:00:00.000Z",
        level: "INFO",
        method: "GET",
        endpoint: "/api/v1/projects/eva-core?full=1",
        statusCode: 200,
        ip: "10.0.0.1",
        visits: 3,
      }),
      makeLog({
        _id: "d2",
        timestamp: "2026-10-17T10:05:00.000Z",
        level: "INFO",
        method: "GET",
        endpoint: "/api/v1/projects/categories",
        statusCode: 200,
        ip: "10.0.0.2",
        visits: 2,
      }),
      makeLog({
        _id: "d3",
        timestamp: "2026-10-17T10:10:00.000Z",
        level: "ERROR",
        method: "PUT",
        endpoint: "/api/v1/projects/eva-core/gallery/order",
        statusCode: 500,
        ip: "10.0.0.1",
        visits: 1,
      }),
    ];

    const expandedHtml = renderToString(
      <LogsDetailView
        logs={logs}
        sortOrder="newest"
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
      />
    );
    assert.match(expandedHtml, /width="48" height="42"/);
    assert.match(expandedHtml, /rotate\(-90deg\)/);
    assert.match(expandedHtml, /data-testid="date-group-toggle-2026-10-17"/);

    // Verify endpoint catalog matching prefers static segments over :slug/:imageId
    assert.equal(
      normalizeEndpointToCatalogRoute("GET", "/api/v1/projects/eva-core?full=1"),
      "GET /api/v1/projects/:slug"
    );
    assert.equal(
      normalizeEndpointToCatalogRoute("GET", "/api/v1/projects/categories"),
      "GET /api/v1/projects/categories"
    );
    assert.equal(
      normalizeEndpointToCatalogRoute("PUT", "/api/v1/projects/eva-core/gallery/order"),
      "PUT /api/v1/projects/:slug/gallery/order"
    );

    const summary = summarizeDailyTelemetry(logs);
    assert.equal(summary.requests, 6);
    assert.equal(summary.errCount, 1);
    assert.equal(summary.successCount, 5);
    assert.equal(summary.errRate, "16.67");
    assert.equal(summary.successRate, "83.33");
    assert.equal(summary.uniqueVisitors, 2);
    assert.deepEqual(summary.visitedApis, [
      { routeKey: "GET /api/v1/projects/:slug", visits: 3 },
      { routeKey: "GET /api/v1/projects/categories", visits: 2 },
      { routeKey: "PUT /api/v1/projects/:slug/gallery/order", visits: 1 },
    ]);
    assert.equal(
      summary.unvisitedApis.length,
      ABOUT_CORE_ENDPOINT_CATALOG.length - 3
    );
    assert.equal(
      summary.unvisitedApis.includes("GET /api/v1/projects/:slug"),
      false
    );

    // Collapsed date group hides cards and renders Daily Telemetry Summary
    const collapsedHtml = renderToString(
      <LogsDetailView
        logs={logs}
        sortOrder="newest"
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        defaultCollapsedDates={["2026-10-17"]}
      />
    );
    assert.doesNotMatch(collapsedHtml, /data-log-id="d1"/);
    assert.match(collapsedHtml, /data-testid="daily-telemetry-summary-2026-10-17"/);
    assert.match(collapsedHtml, /16\.67%/);
    assert.match(collapsedHtml, /83\.33%/);
    assert.match(collapsedHtml, /api visits &gt;/);
    assert.match(collapsedHtml, /unvisited apis &gt;/);

    // Expanded accordions show separate visited vs unvisited endpoint lists and loaded/filtered scope label
    const accordionHtml = renderToString(
      <DailyTelemetrySummaryPanel
        dateLabel="2026-10-17"
        items={logs}
        initialApiVisitsOpen={true}
        initialUnvisitedOpen={true}
      />
    );
    assert.match(accordionHtml, /LOADED STREAM TELEMETRY · based on loaded, filtered logs/);
    assert.match(accordionHtml, /data-testid="daily-api-visits-list-2026-10-17"/);
    assert.match(accordionHtml, /GET \/api\/v1\/projects\/:slug : /);
    assert.match(accordionHtml, /data-testid="daily-unvisited-apis-list-2026-10-17"/);
    assert.match(accordionHtml, /GET \/api\/v1\/admin\/logs/);

    const rankedCollapsedHtml = renderToString(
      <LogsDetailView
        logs={logs}
        sortOrder="visits"
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        defaultCollapsedDates={["RANKED STREAM (VISITS)"]}
      />
    );
    assert.match(
      rankedCollapsedHtml,
      /RANKED STREAM TELEMETRY · based on loaded, filtered logs/
    );
  });

  test("mounting LogsDetailView and clicking date header toggles cards -> summary -> cards cleanly", async () => {
    const { doc, win, FakeNode, FakeIFrame } = createMinimalDomHarness();
    const g = globalThis as Record<string, unknown>;
    const prev = {
      window: g.window,
      document: g.document,
      Element: g.Element,
      HTMLElement: g.HTMLElement,
      HTMLIFrameElement: g.HTMLIFrameElement,
      SVGElement: g.SVGElement,
      Node: g.Node,
      IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    };

    g.window = win;
    g.document = doc;
    g.Node = FakeNode;
    g.Element = FakeNode;
    g.HTMLElement = FakeNode;
    g.HTMLIFrameElement = FakeIFrame;
    g.SVGElement = FakeNode;
    g.IS_REACT_ACT_ENVIRONMENT = true;

    const logs = [
      makeLog({ _id: "mount-1", timestamp: "2026-10-17T10:00:00.000Z", visits: 4 }),
      makeLog({
        _id: "mount-2",
        timestamp: "2026-10-17T09:00:00.000Z",
        level: "ERROR",
        statusCode: 500,
      }),
    ];

    const container = doc.createElement("div");
    doc.body.appendChild(container);
    const root = createRoot(container as unknown as Element);

    try {
      await act(async () => {
        root.render(
          <LogsDetailView
            logs={logs}
            sortOrder="newest"
            loadedPage={1}
            totalPages={1}
            isLoadingOlder={false}
            onLoadOlder={() => {}}
          />
        );
      });

      // Initially expanded -> cards rendered, summary absent
      assert.ok(container.querySelector('[data-log-id="mount-1"]'));
      assert.equal(container.querySelector('[data-testid="daily-telemetry-summary-2026-10-17"]'), null);

      const toggleBtn = container.querySelector('[data-testid="date-group-toggle-2026-10-17"]');
      assert.ok(toggleBtn);
      assert.equal(toggleBtn.getAttribute("aria-expanded"), "true");

      // Click 1 -> collapses to summary with LOADED STREAM TELEMETRY scope
      await act(async () => {
        toggleBtn.dispatchEvent({ type: "click" });
      });
      assert.equal(toggleBtn.getAttribute("aria-expanded"), "false");
      assert.equal(container.querySelector('[data-log-id="mount-1"]'), null);
      const summaryPanel = container.querySelector(
        '[data-testid="daily-telemetry-summary-2026-10-17"]'
      );
      assert.ok(summaryPanel);
      assert.match(summaryPanel.textContent, /LOADED STREAM TELEMETRY/);

      // Click 2 -> expands back to cards
      await act(async () => {
        toggleBtn.dispatchEvent({ type: "click" });
      });
      assert.equal(toggleBtn.getAttribute("aria-expanded"), "true");
      assert.ok(container.querySelector('[data-log-id="mount-1"]'));
      assert.equal(container.querySelector('[data-testid="daily-telemetry-summary-2026-10-17"]'), null);
    } finally {
      await act(async () => {
        root.unmount();
      });
      g.window = prev.window;
      g.document = prev.document;
      g.Node = prev.Node;
      g.Element = prev.Element;
      g.HTMLElement = prev.HTMLElement;
      g.HTMLIFrameElement = prev.HTMLIFrameElement;
      g.SVGElement = prev.SVGElement;
      g.IS_REACT_ACT_ENVIRONMENT = prev.IS_REACT_ACT_ENVIRONMENT;
    }
  });

  test("LogsDetailView renders staggered trace sweeps, sequential op-ind ignition, and globals.css reduced-motion keyframes", () => {
    const logs = Array.from({ length: 22 }, (_, i) =>
      makeLog({
        _id: `stagger-${i}`,
        timestamp: `2026-10-17T10:${String(i).padStart(2, "0")}:00.000Z`,
        level: i % 3 === 0 ? "ERROR" : i % 2 === 0 ? "WARN" : "INFO",
        statusCode: i % 3 === 0 ? 500 : i % 2 === 0 ? 404 : 200,
      })
    );

    const html = renderToString(
      <LogsDetailView
        logs={logs}
        sortOrder="newest"
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
      />
    );

    assert.match(html, /data-nerv-circuit-root="detail"/);
    assert.match(html, /data-trace-role="detail-row-trace"/);
    assert.match(html, /nerv-detail-trace-draw/);
    assert.match(html, /nerv-detail-box-enter/);
    assert.match(html, /nerv-op-ind-ignite/);
    assert.match(html, /data-build-step="0"/);
    assert.match(html, /data-build-step="21"/);
    // Row 0 starts at 45ms and capped rows stay at <= 495ms (450ms trace + 45ms op-ind offset)
    assert.match(html, /animation-delay:0ms/);
    assert.match(html, /animation-delay:45ms/);
    assert.match(html, /animation-delay:450ms/);
    assert.match(html, /animation-delay:495ms/);

    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8"
    );
    assert.match(globalsCss, /@keyframes nervTraceDraw/);
    assert.match(globalsCss, /@keyframes nervLightStripPulse/);
    assert.match(globalsCss, /@keyframes nervOpIndIgnite/);
    assert.match(globalsCss, /@keyframes nervNodePulse/);
    assert.match(globalsCss, /@keyframes nervDetailBoxEnter/);
    assert.match(globalsCss, /@keyframes nervDetailBoxExit/);
    assert.match(globalsCss, /@keyframes nervDetailTraceRetreat/);
    assert.match(globalsCss, /@keyframes nervOpIndExtinguish/);
    assert.match(globalsCss, /prefers-reduced-motion:\s*reduce/);
  });

  test("LogsDetailView plays backwards bottom-to-top collapsing animation before swapping into Daily Telemetry Summary", async () => {
    const r0 = computeDetailRowCollapseTiming(0, 4);
    const r3 = computeDetailRowCollapseTiming(3, 4);
    assert.equal(r3.delayMs, 0);
    assert.ok(r0.delayMs > r3.delayMs);
    assert.ok(r0.totalCollapseMs >= 220 && r0.totalCollapseMs <= 420);

    const { doc, win, FakeNode, FakeIFrame } = createMinimalDomHarness();
    const g = globalThis as Record<string, unknown>;
    const prev = {
      window: g.window,
      document: g.document,
      Element: g.Element,
      HTMLElement: g.HTMLElement,
      HTMLIFrameElement: g.HTMLIFrameElement,
      SVGElement: g.SVGElement,
      Node: g.Node,
      IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    };

    const browserLikeWin = {
      ...win,
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      getComputedStyle: () => ({}),
      matchMedia: () => ({ matches: false }),
    };

    g.window = browserLikeWin;
    g.document = doc;
    g.Node = FakeNode;
    g.Element = FakeNode;
    g.HTMLElement = FakeNode;
    g.HTMLIFrameElement = FakeIFrame;
    g.SVGElement = FakeNode;
    g.IS_REACT_ACT_ENVIRONMENT = true;

    const logs = [
      makeLog({ _id: "rev-0", timestamp: "2026-10-17T10:00:00.000Z" }),
      makeLog({ _id: "rev-1", timestamp: "2026-10-17T09:50:00.000Z" }),
      makeLog({ _id: "rev-2", timestamp: "2026-10-17T09:40:00.000Z" }),
    ];

    const container = doc.createElement("div");
    doc.body.appendChild(container);
    const root = createRoot(container as unknown as Element);

    try {
      await act(async () => {
        root.render(
          <LogsDetailView
            logs={logs}
            sortOrder="newest"
            loadedPage={1}
            totalPages={1}
            isLoadingOlder={false}
            onLoadOlder={() => {}}
          />
        );
      });

      const toggleBtn = container.querySelector('[data-testid="date-group-toggle-2026-10-17"]');
      assert.ok(toggleBtn);

      await act(async () => {
        toggleBtn.dispatchEvent({ type: "click" });
      });

      // Cards play reverse exit animation; aria-expanded remains true until summary replaces cards
      const firstCard = container.querySelector('[data-log-id="rev-0"]');
      const lastCard = container.querySelector('[data-log-id="rev-2"]');
      assert.ok(firstCard && lastCard);
      assert.equal(toggleBtn.getAttribute("aria-expanded"), "true");
      assert.equal(firstCard.getAttribute("data-collapsing"), "true");
      assert.match(firstCard.getAttribute("class") ?? "", /nerv-detail-box-exit/);
      assert.equal(lastCard.style.animationDelay, "0ms");
      assert.ok(parseInt(firstCard.style.animationDelay, 10) > 0);

      // After reverse collapse finishes, DailyTelemetrySummaryPanel mounts and aria-expanded turns false
      await act(async () => {
        await new Promise((r) => setTimeout(r, 340));
      });
      assert.equal(toggleBtn.getAttribute("aria-expanded"), "false");
      assert.equal(container.querySelector('[data-log-id="rev-0"]'), null);
      const summaryPanel = container.querySelector(
        '[data-testid="daily-telemetry-summary-2026-10-17"]'
      );
      assert.ok(summaryPanel);

      // Expanding back plays summary reverse exit and removes it via onAnimationEnd (or 250ms fallback)
      await act(async () => {
        toggleBtn.dispatchEvent({ type: "click" });
      });
      assert.equal(summaryPanel.getAttribute("data-collapsing"), "true");
      assert.match(summaryPanel.getAttribute("class") ?? "", /nerv-detail-box-exit/);

      await act(async () => {
        (summaryPanel as unknown as { dispatchEvent: (e: { type: string; animationName?: string }) => void }).dispatchEvent({
          type: "animationend",
          animationName: "nervDetailBoxExit",
        });
      });
      assert.ok(container.querySelector('[data-log-id="rev-0"]'));

      // Highlight jump while summary is exiting clears collapsingSummaries cleanly and keeps group expanded
      await act(async () => {
        toggleBtn.dispatchEvent({ type: "click" });
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 340));
      });
      await act(async () => {
        toggleBtn.dispatchEvent({ type: "click" });
      });
      const exitingSummary = container.querySelector(
        '[data-testid="daily-telemetry-summary-2026-10-17"]'
      );
      assert.ok(exitingSummary);
      assert.equal(exitingSummary.getAttribute("data-collapsing"), "true");

      await act(async () => {
        root.render(
          <LogsDetailView
            logs={logs}
            sortOrder="newest"
            loadedPage={1}
            totalPages={1}
            isLoadingOlder={false}
            onLoadOlder={() => {}}
            highlightedLogId="rev-1"
          />
        );
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 270));
      });
      assert.equal(
        container.querySelector('[data-testid="daily-telemetry-summary-2026-10-17"]'),
        null
      );
      assert.ok(container.querySelector('[data-log-id="rev-1"]'));
    } finally {
      await act(async () => {
        root.unmount();
      });
      g.window = prev.window;
      g.document = prev.document;
      g.Node = prev.Node;
      g.Element = prev.Element;
      g.HTMLElement = prev.HTMLElement;
      g.HTMLIFrameElement = prev.HTMLIFrameElement;
      g.SVGElement = prev.SVGElement;
      g.IS_REACT_ACT_ENVIRONMENT = prev.IS_REACT_ACT_ENVIRONMENT;
    }
  });
});
