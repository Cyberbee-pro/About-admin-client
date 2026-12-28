import { describe, test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { ILogEntry } from "@/lib/api/types";
import {
  clearCompactCircuitGeometryCache,
  computeCompactCircuitBuildTimeline,
  computeCompactCircuitGeometry,
  computeCompactCollapseExtinguishDelayMs,
  computeDynamicBarsPerColumn,
  computeSlidingWindowSlots,
  reversePolylinePathD,
} from "@/app/admin/logs/circuitLayout";
import { LogsCompactCircuitView, resolveFocusedMonthIndex } from "@/app/admin/logs/components/LogsCompactCircuitView";
import { LogsDetailView } from "@/app/admin/logs/components/LogsDetailView";
import { OpIndTooltip } from "@/app/admin/logs/components/OpIndTooltip";

function makeLog(overrides: Partial<ILogEntry> = {}): ILogEntry {
  return {
    _id: "670fa123456789abcdef2001",
    timestamp: "2026-01-10T09:00:00.000Z",
    level: "INFO",
    method: "GET",
    endpoint: "/api/v1/projects",
    statusCode: 200,
    ip: "127.0.0.1",
    userAgent: "Mozilla/5.0",
    visits: 1,
    message: "GET /api/v1/projects 200",
    metadata: {},
    stack: null,
    ...overrides,
  };
}

function makeMonthLogs(
  monthPrefix: string,
  count: number,
  extra?: Partial<ILogEntry>
): ILogEntry[] {
  const list: ILogEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    const day = String((i % 27) + 1).padStart(2, "0");
    const min = String(i % 59).padStart(2, "0");
    list.push(
      makeLog({
        _id: `${monthPrefix}-${i + 1}`,
        timestamp: `${monthPrefix}-${day}T10:${min}:00.000Z`,
        endpoint: `/api/v1/projects/${i + 1}`,
        ...extra,
      })
    );
  }
  return list;
}

describe("Phase 3 — Procedural Compact Circuit Geometry & Memoization", () => {
  beforeEach(() => {
    clearCompactCircuitGeometryCache();
  });

  test("groups reverse-chronological UTC months (current -> previous -> prev of prev), alternates column directions, computes severity bridges, and memoizes cache hits", () => {
    const logs: ILogEntry[] = [
      // Out-of-order input -> should build APR, Feb, Jan left-to-right (newest -> oldest)
      ...makeMonthLogs("2026-01", 3, { level: "INFO", statusCode: 200 }),
      ...makeMonthLogs("2026-04", 10, { level: "WARN", statusCode: 404 }),
      ...makeMonthLogs("2026-02", 5, { level: "ERROR", statusCode: 500 }),
    ];

    const geom1 = computeCompactCircuitGeometry({
      logs,
      filterKey: "ALL|date:|month:|year:",
      datasetVersion: 1,
      barsPerColumn: 8,
      expandedMonths: {},
    });

    // Months sorted reverse-chronologically left-to-right
    assert.deepEqual(
      geom1.months.map((m) => `${m.monthKey}:${m.label}`),
      ["2026-04:APR", "2026-02:Feb", "2026-01:Jan"]
    );
    // Column count adapts dynamically: 10 logs -> 2 cols (down -> up), 5 logs -> 1 col, 3 logs -> 1 col
    assert.equal(geom1.months[0].columns.length, 2);
    assert.equal(geom1.months[0].columns[0].direction, "down");
    assert.equal(geom1.months[0].columns[1].direction, "up");
    assert.equal(geom1.months[0].columns[0].bars.length, 8);
    assert.equal(geom1.months[0].columns[1].bars.length, 2);
    assert.equal(geom1.months[1].columns.length, 1);
    assert.equal(geom1.months[2].columns.length, 1);

    // Bridges carry severity color of preceding (left-side) month
    assert.equal(geom1.bridges.length, 2);
    assert.equal(geom1.bridges[0].separatorColorVar, "var(--eva-orange)");
    assert.equal(geom1.bridges[1].separatorColorVar, "var(--eva-red)");

    // Exact cache hit preserves object identity
    const geomCached = computeCompactCircuitGeometry({
      logs,
      filterKey: "ALL|date:|month:|year:",
      datasetVersion: 1,
      barsPerColumn: 8,
      expandedMonths: {},
    });
    assert.strictEqual(geomCached, geom1);
  });

  test("renders overflow op-ind on Column 3's final N-th slot when month > 3*barsPerColumn, expands up to +2 columns max, and extends terminal trace at midY to full right", () => {
    const heavyMonth = makeMonthLogs("2026-03", 50); // 3*8 = 24 base, 5*8 = 40 max

    const collapsed = computeCompactCircuitGeometry({
      logs: heavyMonth,
      filterKey: "heavy",
      datasetVersion: 1,
      barsPerColumn: 8,
      expandedMonths: {},
    });

    assert.equal(collapsed.months[0].columns.length, 3);
    assert.equal(collapsed.months[0].columns[0].bars.length, 8);
    assert.equal(collapsed.months[0].columns[1].bars.length, 8);
    assert.equal(collapsed.months[0].columns[2].bars.length, 7);
    assert.ok(collapsed.months[0].overflowNode);
    assert.equal(collapsed.months[0].overflowNode.isExpanded, false);
    assert.equal(collapsed.months[0].overflowNode.x, collapsed.months[0].columns[2].x);
    assert.equal(
      collapsed.months[0].overflowNode.y,
      collapsed.months[0].columns[1].bars[0].y
    );
    assert.ok(collapsed.months[0].overflowNode.y < collapsed.bottomY);
    assert.equal(collapsed.months[0].overflowNode.hiddenCount, 27);
    const expectedMidY = Math.round((collapsed.topY + collapsed.bottomY) / 2);
    assert.equal(collapsed.midY, expectedMidY);
    assert.equal(collapsed.trailingClusterPoint?.y, expectedMidY);
    assert.ok(
      collapsed.trailingTerminalPathD.endsWith(`L ${collapsed.svgWidth} ${expectedMidY}`)
    );

    const expanded = computeCompactCircuitGeometry({
      logs: heavyMonth,
      filterKey: "heavy",
      datasetVersion: 1,
      barsPerColumn: 8,
      expandedMonths: { "2026-03": true },
    });

    assert.equal(expanded.months[0].columns.length, 5); // +2 lines max
    assert.equal(expanded.months[0].columns[2].bars.length, 8); // N-th slot on Col 3 restored
    assert.equal(expanded.months[0].columns[3].direction, "up");
    assert.equal(expanded.months[0].columns[4].direction, "down");
    assert.equal(expanded.months[0].columns[4].bars.length, 7);
    assert.ok(expanded.months[0].overflowNode);
    assert.equal(expanded.months[0].overflowNode.isExpanded, true);
    // Overflow node sits on Column 5's vertical spine immediately below its 7th bar
    assert.equal(expanded.months[0].overflowNode.x, expanded.months[0].columns[4].x);
    assert.equal(
      expanded.months[0].overflowNode.y,
      expanded.months[0].columns[4].bars[6].y + 36
    );
    assert.ok(expanded.months[0].overflowNode.y < expanded.bottomY);
    assert.equal(expanded.months[0].overflowNode.hiddenCount, 11);

    // Concrete case (37 logs, barsPerColumn=12): expanded places stat++.svg on Col 4 vertical spine above 37th bar,
    // keeps Col 3 -> Col 4 bottom turn flat at bottomY, and routes 4-col inter-month bridge vertically through stat -- hazz.svg
    const novExpanded = computeCompactCircuitGeometry({
      logs: [...makeMonthLogs("2026-10", 5), ...makeMonthLogs("2026-11", 37)],
      filterKey: "nov-37-bridged",
      datasetVersion: 1,
      barsPerColumn: 12,
      expandedMonths: { "2026-11": true },
    });
    assert.equal(novExpanded.months[0].columns.length, 4);
    assert.equal(novExpanded.months[0].columns[3].direction, "up");
    assert.equal(novExpanded.months[0].columns[3].bars.length, 1);
    assert.ok(novExpanded.months[0].overflowNode);
    assert.equal(novExpanded.months[0].overflowNode.x, novExpanded.months[0].columns[3].x);
    assert.equal(
      novExpanded.months[0].overflowNode.y,
      novExpanded.months[0].columns[3].bars[0].y - 36
    );
    assert.equal(novExpanded.months[0].overflowNode.hiddenCount, 0);
    // Col 3 -> Col 4 bottom turn is a flat horizontal line at y = bottomY
    const col3X = novExpanded.months[0].columns[2].x;
    const col4X = novExpanded.months[0].columns[3].x;
    assert.ok(
      novExpanded.months[0].spinePathD.includes(
        `L ${col3X} ${novExpanded.bottomY} L ${col4X} ${novExpanded.bottomY} L ${col4X} ${novExpanded.topY}`
      )
    );
    // 4-col bridge routes directly from (terminalX, topY) through bridgeRiserX without an extra drop line,
    // enters next month at bottomY, and alternates next month's columns bottom -> top
    const bridgeNov = novExpanded.bridges[0];
    assert.ok(bridgeNov);
    assert.equal(bridgeNov.cornerHexes.length, 1);
    assert.equal(bridgeNov.cornerHexes[0].x, bridgeNov.riserX);
    assert.equal(bridgeNov.cornerHexes[0].y, novExpanded.bottomY);
    assert.equal(
      bridgeNov.pathD,
      `M ${col4X} ${novExpanded.topY} L ${bridgeNov.riserX} ${novExpanded.topY} L ${bridgeNov.riserX} ${novExpanded.bottomY} L ${novExpanded.months[1].startX} ${novExpanded.bottomY}`
    );
    assert.equal(novExpanded.months[1].entryHexY, novExpanded.bottomY);
    assert.equal(novExpanded.months[1].columns[0].direction, "up");

    // Concrete case (65 logs, barsPerColumn=12): expanded places stat++.svg at slot 59 on Col 5 vertical spine
    const decExpanded = computeCompactCircuitGeometry({
      logs: makeMonthLogs("2026-12", 65),
      filterKey: "dec-65",
      datasetVersion: 1,
      barsPerColumn: 12,
      expandedMonths: { "2026-12": true },
    });
    assert.equal(decExpanded.months[0].columns.length, 5);
    assert.equal(decExpanded.months[0].columns[4].direction, "down");
    assert.equal(decExpanded.months[0].columns[4].bars.length, 11);
    assert.ok(decExpanded.months[0].overflowNode);
    assert.equal(decExpanded.months[0].overflowNode.x, decExpanded.months[0].columns[4].x);
    assert.equal(
      decExpanded.months[0].overflowNode.y,
      decExpanded.months[0].columns[4].bars[10].y + 36
    );
    assert.equal(decExpanded.months[0].overflowNode.hiddenCount, 6);
  });

  test("computeDynamicBarsPerColumn, resolveFocusedMonthIndex, and computeSlidingWindowSlots enforce non-clipping bounds & monthKey focus", () => {
    assert.equal(computeDynamicBarsPerColumn(0), 8);
    assert.equal(computeDynamicBarsPerColumn(200), 4);
    const narrowBars = computeDynamicBarsPerColumn(500);
    assert.equal(narrowBars, 9);
    assert.equal(computeDynamicBarsPerColumn(600), 12);

    // Narrow height 500px produces geometry whose svgHeight fits inside 500px without clipping bottom bars
    const narrowGeom = computeCompactCircuitGeometry({
      logs: makeMonthLogs("2026-01", 25),
      filterKey: "narrow-500",
      datasetVersion: 1,
      barsPerColumn: narrowBars,
      expandedMonths: {},
    });
    assert.ok(narrowGeom.svgHeight <= 500);

    // Focused month persists by monthKey when older months are appended on the right after pagination
    const beforeAppend = [{ monthKey: "2026-02" }, { monthKey: "2026-01" }];
    const afterAppend = [
      { monthKey: "2026-02" },
      { monthKey: "2026-01" },
      { monthKey: "2025-12" },
      { monthKey: "2025-11" },
    ];
    assert.equal(resolveFocusedMonthIndex(beforeAppend, null), 0);
    assert.equal(resolveFocusedMonthIndex(beforeAppend, "2026-02"), 0);
    assert.equal(resolveFocusedMonthIndex(afterAppend, "2026-02"), 0);
    assert.equal(resolveFocusedMonthIndex(afterAppend, "2026-01"), 1);

    assert.deepEqual(computeSlidingWindowSlots(4, 0), [
      "active",
      "active",
      "active",
      "active",
      "cursor",
    ]);
    assert.deepEqual(computeSlidingWindowSlots(6, 0), [
      "active",
      "active",
      "active",
      "active",
      "cursor",
    ]);
    assert.deepEqual(computeSlidingWindowSlots(6, 2), [
      "active",
      "active",
      "cursor",
      "active",
      "active",
    ]);
  });
});

describe("Phase 3 — Compact Circuit View, @floating-ui/react Tooltip & Cross-Mode Jump", () => {
  beforeEach(() => {
    clearCompactCircuitGeometryCache();
  });

  test("LogsCompactCircuitView renders SVG circuit nodes, overflow purple-slashed op-ind, bridges, and Load next>>>>>>>>>>>>", () => {
    const logs = [
      ...makeMonthLogs("2026-01", 30, { visits: 4 }), // triggers overflow (> 24 for barsPerColumn=8)
      ...makeMonthLogs("2026-02", 4, { level: "ERROR", statusCode: 500 }),
    ];

    const html = renderToString(
      <LogsCompactCircuitView
        logs={logs}
        filterKey="ALL|date:|month:|year:|m:ALL|r:0|q:"
        datasetVersion={1}
        loadedPage={1}
        totalPages={3}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        onSelectLog={() => {}}
      />
    );

    assert.match(html, /data-testid="logs-compact-viewport"/);
    assert.match(html, /data-testid="logs-compact-scroll-container"/);
    assert.match(html, /justify-start/);
    assert.match(html, /eva-custom-scrollbar/);
    assert.match(html, /data-testid="logs-compact-svg"/);
    assert.match(html, /role="group"/);
    assert.match(html, /preserveAspectRatio="xMinYMin meet"/);
    assert.match(html, /focus-visible:outline/);
    assert.match(html, /data-testid="circuit-month-2026-01"/);
    assert.match(html, /data-columns="3"/);
    assert.match(html, /data-svg-asset="stat\.svg"/);
    assert.match(html, /data-testid="overflow-op-ind-2026-01"/);
    assert.match(html, /data-svg-asset="stat\+\+\.svg"/);
    assert.match(html, /#7B47DC/);
    assert.match(html, /data-testid="circuit-bridge-2026-02"/);
    assert.match(html, /data-svg-asset="stat -- hazz\.svg"/);
    assert.match(html, /data-svg-asset="pent-set\.svg"/);
    assert.match(html, /data-testid="end-node-pents"/);
    assert.match(html, /data-svg-asset="end_node_pents\.svg"/);
    assert.match(html, /data-testid="sliding-window-indicator"/);
    assert.doesNotMatch(html, /Trackpad or Shift\+Scroll to pan/);
    assert.match(html, /Load next&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;/);

    // Trailing exit node always renders end_node_pents.svg regardless of page/month count
    const singlePageHtml = renderToString(
      <LogsCompactCircuitView
        logs={logs}
        filterKey="single"
        datasetVersion={1}
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        onSelectLog={() => {}}
      />
    );
    assert.match(singlePageHtml, /data-testid="end-node-pents"/);
    assert.match(singlePageHtml, /data-svg-asset="end_node_pents\.svg"/);
    assert.match(singlePageHtml, /data-svg-asset="pent-set\.svg"/);
  });

  test("OpIndTooltip renders @floating-ui/react cursor-following pill with pointer-events-none", () => {
    const tooltipSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/logs/components/OpIndTooltip.tsx"),
      "utf8"
    );
    assert.match(tooltipSrc, /from "@floating-ui\/react"/);
    assert.match(tooltipSrc, /autoUpdate/);
    assert.match(tooltipSrc, /whileElementsMounted:\s*autoUpdate/);
    assert.match(tooltipSrc, /useFloating/);
    assert.match(tooltipSrc, /useClientPoint/);
    assert.match(tooltipSrc, /useHover/);
    assert.match(tooltipSrc, /offset\(14\)/);
    assert.match(tooltipSrc, /flip\(\)/);
    assert.match(tooltipSrc, /shift\(/);

    const html = renderToString(
      <OpIndTooltip
        payload={{
          kind: "log",
          accentColorVar: "var(--eva-red)",
          primaryText: "[ERROR] · 12:34:56 UTC · POST /api/v1/projects · 500 · ×2",
          secondaryText: "Multer limit",
        }}
        pointerPoint={{ x: 420, y: 210 }}
      />
    );

    assert.match(html, /data-testid="op-ind-floating-tooltip"/);
    assert.match(html, /pointer-events-none/);
    assert.match(html, /POST \/api\/v1\/projects · 500 · ×2/);
  });

  test("Cross-mode click-to-jump preserves data-log-id scrollIntoView + date auto-expand and Shift+Wheel panning", () => {
    const compactSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/logs/components/LogsCompactCircuitView.tsx"),
      "utf8"
    );
    assert.match(compactSrc, /e\.shiftKey/);
    assert.match(compactSrc, /scrollLeft \+= e\.deltaY/);

    const detailSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/logs/components/LogsDetailView.tsx"),
      "utf8"
    );
    assert.match(detailSrc, /scrollIntoView\(\{ behavior: "smooth", block: "center" \}\)/);

    const pageSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/logs/page.tsx"),
      "utf8"
    );
    assert.match(pageSrc, /handleSelectLogFromCompact/);
    assert.match(pageSrc, /writePersistedLogsViewMode\("detail"\)/);
    assert.match(pageSrc, /2000\)/);

    // LogsDetailView marks highlighted target card cleanly
    const logs = [
      makeLog({
        _id: "jump-target-99",
        timestamp: "2026-10-17T08:00:00.000Z",
        dayKey: "2026-10-17",
      }),
    ];
    const html = renderToString(
      <LogsDetailView
        logs={logs}
        sortOrder="newest"
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        highlightedLogId="jump-target-99"
      />
    );
    assert.match(html, /data-log-id="jump-target-99"/);
    assert.match(html, /ring-2 ring-eva-teal/);
  });

  test("Right-to-left circuit light-strip timeline, sequential op-ind ignition delays, and interactive attributes", () => {
    assert.equal(
      reversePolylinePathD("M 10 20 L 30 20 L 30 50"),
      "M 30 50 L 30 20 L 10 20"
    );

    const multiMonthLogs: ILogEntry[] = [
      ...makeMonthLogs("2026-01", 6),
      ...makeMonthLogs("2026-02", 8),
      ...makeMonthLogs("2026-04", 28),
    ];

    const geom = computeCompactCircuitGeometry({
      logs: multiMonthLogs,
      filterKey: "anim-order",
      datasetVersion: 1,
      barsPerColumn: 8,
      expandedMonths: {},
    });

    const timeline = computeCompactCircuitBuildTimeline(geom);
    assert.equal(timeline.trailingDelayMs, 0);
    assert.ok(timeline.endNodePentsDelayMs > 0);

    const janTiming = timeline.monthTimingByKey.get("2026-01");
    const febTiming = timeline.monthTimingByKey.get("2026-02");
    const aprTiming = timeline.monthTimingByKey.get("2026-04");
    assert.ok(janTiming && febTiming && aprTiming);

    // Rightmost month (2026-01) energizes before middle (2026-02) and leftmost current month (2026-04)
    assert.equal(janTiming.reverseOrder, 0);
    assert.equal(febTiming.reverseOrder, 1);
    assert.equal(aprTiming.reverseOrder, 2);
    assert.ok(janTiming.spineDelayMs < febTiming.spineDelayMs);
    assert.ok(febTiming.spineDelayMs < aprTiming.spineDelayMs);
    assert.ok(janTiming.barStartDelayMs < febTiming.barStartDelayMs);

    // Within a month, op-ind bars step sequentially and stat++.svg ignites right after the final visible bar
    const aprBars = geom.months[0].columns.flatMap((c) => c.bars);
    for (let i = 1; i < aprBars.length; i += 1) {
      const prevBar = timeline.barTimingById.get(aprBars[i - 1].id);
      const currBar = timeline.barTimingById.get(aprBars[i].id);
      assert.ok(prevBar && currBar);
      assert.ok(currBar.delayMs > prevBar.delayMs);
    }
    const lastAprBar = timeline.barTimingById.get(aprBars[aprBars.length - 1].id);
    assert.ok(lastAprBar && aprTiming.overflowDelayMs !== null);
    assert.ok(aprTiming.overflowDelayMs > lastAprBar.delayMs);

    // Dec -> Nov -> Oct render left-to-right (smallest x -> middle x -> largest x) with valid bridge connectors
    const decNovOctLogs: ILogEntry[] = [
      ...makeMonthLogs("2026-10", 4, { level: "INFO", statusCode: 200 }),
      ...makeMonthLogs("2026-12", 5, { level: "ERROR", statusCode: 500 }),
      ...makeMonthLogs("2026-11", 6, { level: "WARN", statusCode: 404 }),
    ];
    const decNovOctGeom = computeCompactCircuitGeometry({
      logs: decNovOctLogs,
      filterKey: "dec-nov-oct",
      datasetVersion: 1,
      barsPerColumn: 8,
      expandedMonths: {},
    });
    assert.deepEqual(
      decNovOctGeom.months.map((m) => `${m.monthKey}:${m.label}`),
      ["2026-12:Dec", "2026-11:Nov", "2026-10:Oct"]
    );
    const [decM, novM, octM] = decNovOctGeom.months;
    assert.ok(decM.startX < novM.startX && novM.startX < octM.startX);
    assert.equal(decNovOctGeom.bridges.length, 2);
    assert.equal(decNovOctGeom.bridges[0].monthKey, "2026-12");
    assert.equal(decNovOctGeom.bridges[1].monthKey, "2026-11");
    assert.ok(decNovOctGeom.bridges[0].riserX > decM.endX && decNovOctGeom.bridges[0].riserX < novM.startX);
    assert.ok(decNovOctGeom.bridges[1].riserX > novM.endX && decNovOctGeom.bridges[1].riserX < octM.startX);
    assert.ok(decNovOctGeom.trailingClusterPoint && decNovOctGeom.trailingClusterPoint.x > octM.endX);

    const decNovOctHtml = renderToString(
      <LogsCompactCircuitView
        logs={decNovOctLogs}
        filterKey="dec-nov-oct"
        datasetVersion={1}
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        onSelectLog={() => {}}
      />
    );
    const decLabelXMatch = /<text x="(\d+(?:\.\d+)?)"[^>]*>Dec<\/text>/.exec(decNovOctHtml);
    const novLabelXMatch = /<text x="(\d+(?:\.\d+)?)"[^>]*>Nov<\/text>/.exec(decNovOctHtml);
    const octLabelXMatch = /<text x="(\d+(?:\.\d+)?)"[^>]*>Oct<\/text>/.exec(decNovOctHtml);
    assert.ok(decLabelXMatch && novLabelXMatch && octLabelXMatch);
    assert.ok(Number(decLabelXMatch[1]) < Number(novLabelXMatch[1]));
    assert.ok(Number(novLabelXMatch[1]) < Number(octLabelXMatch[1]));

    // Expanded 60-bar heavy month still completes cleanly inside ~1.4s-1.8s budget
    const heavyGeom = computeCompactCircuitGeometry({
      logs: makeMonthLogs("2026-05", 65),
      filterKey: "heavy-65-timing",
      datasetVersion: 1,
      barsPerColumn: 12,
      expandedMonths: { "2026-05": true },
    });
    const heavyTimeline = computeCompactCircuitBuildTimeline(heavyGeom);
    const heavyMonthTiming = heavyTimeline.monthTimingByKey.get("2026-05");
    assert.ok(heavyMonthTiming && heavyMonthTiming.overflowDelayMs !== null);
    assert.ok(heavyMonthTiming.overflowDelayMs + 260 <= 1800);

    // Rendered SVG embeds trace paths, ambient pulse overlays, sequential build steps, and interactive buttons
    const html = renderToString(
      <LogsCompactCircuitView
        logs={multiMonthLogs}
        filterKey="anim-order"
        datasetVersion={1}
        loadedPage={1}
        totalPages={1}
        isLoadingOlder={false}
        onLoadOlder={() => {}}
        onSelectLog={() => {}}
      />
    );

    assert.match(html, /data-nerv-circuit-root="compact"/);
    assert.match(html, /data-trace-role="trailing"/);
    assert.match(html, /data-trace-role="spine"/);
    assert.match(html, /data-trace-role="bridge"/);
    assert.match(html, /data-trace-role="pulse"/);
    assert.match(html, /nerv-trace-draw/);
    assert.match(html, /nerv-trace-pulse/);
    assert.match(html, /nerv-op-ind-ignite/);
    assert.match(html, /nerv-node-pulse/);
    assert.match(html, /data-build-step="0"/);
    assert.match(html, /animation-delay:\d+ms/);
    assert.match(html, /pointer-events:auto/);
    assert.match(html, /data-testid="circuit-month-2026-01"[^>]*data-trace-order="0"/);
    assert.match(html, /data-testid="circuit-month-2026-04"[^>]*data-trace-order="2"/);

    // Compact collapse extinguish stagger runs tail-to-front (last bar = 0ms, earlier bars increase)
    const tailCollapse = computeCompactCollapseExtinguishDelayMs(34, 23, 35);
    const midCollapse = computeCompactCollapseExtinguishDelayMs(28, 23, 35);
    const cutoffCollapse = computeCompactCollapseExtinguishDelayMs(23, 23, 35);
    assert.equal(tailCollapse.barDelayMs, 0);
    assert.ok(midCollapse.barDelayMs > tailCollapse.barDelayMs);
    assert.ok(cutoffCollapse.barDelayMs > midCollapse.barDelayMs);
    assert.ok(cutoffCollapse.totalCollapseMs <= 420);
  });

  test("LogsCompactCircuitView isolates per-month collapses, honors +16ms cutoff deadline, and keeps stable overflow button instance", async () => {
    class CompactFakeNode {
      nodeType: number;
      nodeName: string;
      tagName: string;
      parentNode: CompactFakeNode | null = null;
      childNodes: CompactFakeNode[] = [];
      attributes = new Map<string, string>();
      style: Record<string, unknown> = {
        setProperty(k: string, v: string) { this[k] = v; },
        removeProperty(k: string) { delete this[k]; },
      };
      listeners = new Map<string, Set<(e: unknown) => void>>();
      ownerDocument: CompactFakeDoc;
      private _text = "";
      constructor(nodeType: number, nodeName: string, ownerDocument: CompactFakeDoc) {
        this.nodeType = nodeType;
        this.nodeName = nodeName;
        this.tagName = nodeName;
        this.ownerDocument = ownerDocument;
      }
      get firstChild(): CompactFakeNode | null { return this.childNodes[0] ?? null; }
      get nextSibling(): CompactFakeNode | null {
        if (!this.parentNode) return null;
        const idx = this.parentNode.childNodes.indexOf(this);
        return idx >= 0 ? this.parentNode.childNodes[idx + 1] ?? null : null;
      }
      get nodeValue() { return this._text; }
      set nodeValue(v: string) { this._text = String(v ?? ""); }
      get textContent(): string {
        if (this.nodeType === 3 || this.nodeType === 8) return this._text;
        return this.childNodes.map((c) => c.textContent).join("");
      }
      set textContent(v: string) {
        this._text = String(v ?? "");
        if (this.nodeType === 1) this.childNodes = [];
      }
      appendChild(c: CompactFakeNode) {
        if (c.parentNode) c.parentNode.removeChild(c);
        c.parentNode = this;
        this.childNodes.push(c);
        return c;
      }
      insertBefore(c: CompactFakeNode, ref: CompactFakeNode | null) {
        if (!ref) return this.appendChild(c);
        if (c.parentNode) c.parentNode.removeChild(c);
        const i = this.childNodes.indexOf(ref);
        if (i === -1) return this.appendChild(c);
        c.parentNode = this;
        this.childNodes.splice(i, 0, c);
        return c;
      }
      removeChild(c: CompactFakeNode) {
        const i = this.childNodes.indexOf(c);
        if (i >= 0) { this.childNodes.splice(i, 1); c.parentNode = null; }
        return c;
      }
      setAttribute(k: string, v: string) { this.attributes.set(k, String(v)); }
      getAttribute(k: string) { return this.attributes.get(k) ?? null; }
      removeAttribute(k: string) { this.attributes.delete(k); }
      addEventListener(t: string, fn: (e: unknown) => void) {
        let s = this.listeners.get(t);
        if (!s) { s = new Set(); this.listeners.set(t, s); }
        s.add(fn);
      }
      removeEventListener(t: string, fn: (e: unknown) => void) { this.listeners.get(t)?.delete(fn); }
      dispatchEvent(evt: Record<string, unknown>) {
        const e: {
          [key: string]: unknown;
          target: CompactFakeNode;
          currentTarget: CompactFakeNode;
          bubbles: boolean;
          cancelable: boolean;
          preventDefault: () => void;
          stopPropagation: () => void;
        } = {
          ...evt,
          target: this,
          currentTarget: this,
          bubbles: true,
          cancelable: true,
          preventDefault() {},
          stopPropagation() {},
        };
        let cur: CompactFakeNode | null = e.target;
        while (cur) {
          e.currentTarget = cur;
          for (const fn of Array.from(cur.listeners.get(String(evt.type)) ?? [])) fn(e);
          cur = cur.parentNode;
        }
        return true;
      }
      querySelector(sel: string): CompactFakeNode | null {
        const m = /^\[([a-zA-Z0-9_-]+)="([^"]+)"\]$/.exec(sel);
        const q = [...this.childNodes];
        while (q.length > 0) {
          const n = q.shift()!;
          if (n.nodeType === 1 && m && n.getAttribute(m[1]) === m[2]) return n;
          q.unshift(...n.childNodes);
        }
        return null;
      }
    }
    class CompactFakeDoc {
      documentElement: CompactFakeNode;
      body: CompactFakeNode;
      defaultView: unknown = null;
      activeElement: CompactFakeNode | null = null;
      constructor() {
        this.documentElement = new CompactFakeNode(1, "HTML", this);
        this.body = new CompactFakeNode(1, "BODY", this);
        this.documentElement.appendChild(this.body);
      }
      createElement(tag: string) { return new CompactFakeNode(1, tag.toUpperCase(), this); }
      createElementNS(_ns: string, tag: string) { return new CompactFakeNode(1, tag, this); }
      createTextNode(t: string) { const n = new CompactFakeNode(3, "#text", this); n.nodeValue = t; return n; }
      createComment(t: string) { const n = new CompactFakeNode(8, "#comment", this); n.nodeValue = t; return n; }
      addEventListener() {}
      removeEventListener() {}
    }

    const doc = new CompactFakeDoc();
    const g = globalThis as Record<string, unknown>;
    const prev = {
      window: g.window,
      document: g.document,
      Node: g.Node,
      Element: g.Element,
      HTMLElement: g.HTMLElement,
      SVGElement: g.SVGElement,
      HTMLIFrameElement: g.HTMLIFrameElement,
      IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    };

    const scheduledDelays: number[] = [];
    const FakeIFrame = class {};
    const compactWin = {
      document: doc,
      HTMLIFrameElement: FakeIFrame,
      getComputedStyle: () => ({}),
      matchMedia: () => ({ matches: false }),
      setTimeout: (fn: (...args: unknown[]) => void, ms?: number, ...rest: unknown[]) => {
        if (typeof ms === "number") scheduledDelays.push(ms);
        return globalThis.setTimeout(fn, ms, ...rest);
      },
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      addEventListener() {},
      removeEventListener() {},
    };
    doc.defaultView = compactWin;

    g.window = compactWin;
    g.document = doc;
    g.Node = CompactFakeNode;
    g.Element = CompactFakeNode;
    g.HTMLElement = CompactFakeNode;
    g.SVGElement = CompactFakeNode;
    g.HTMLIFrameElement = FakeIFrame;
    g.IS_REACT_ACT_ENVIRONMENT = true;

    const twoOverflowMonths = [
      ...makeMonthLogs("2026-01", 26),
      ...makeMonthLogs("2026-02", 26),
    ];

    const container = doc.createElement("div");
    doc.body.appendChild(container);
    const root = createRoot(container as unknown as Element);

    try {
      await act(async () => {
        root.render(
          <LogsCompactCircuitView
            logs={twoOverflowMonths}
            filterKey="two-overflow"
            datasetVersion={1}
            loadedPage={1}
            totalPages={1}
            isLoadingOlder={false}
            onLoadOlder={() => {}}
            onSelectLog={() => {}}
            initialExpandedMonths={{ "2026-01": true, "2026-02": true }}
          />
        );
      });

      const janBtnBefore = container.querySelector('[data-testid="overflow-op-ind-2026-01"]');
      const febBtn = container.querySelector('[data-testid="overflow-op-ind-2026-02"]');
      assert.ok(janBtnBefore && febBtn);

      // Trigger simultaneous collapse of both expanded months back-to-back
      await act(async () => {
        janBtnBefore.dispatchEvent({ type: "click" });
        febBtn.dispatchEvent({ type: "click" });
      });

      const janMonth = container.querySelector('[data-testid="circuit-month-2026-01"]');
      const febMonth = container.querySelector('[data-testid="circuit-month-2026-02"]');
      assert.equal(janMonth?.getAttribute("data-collapsing"), "true");
      assert.equal(febMonth?.getAttribute("data-collapsing"), "true");

      // Cutoff bar (localIndex 23 of 26 -> barDelayMs 36ms) includes +16ms offset -> 272ms deadline
      const expectedTotalWithOffset = computeCompactCollapseExtinguishDelayMs(23, 23, 26).totalCollapseMs + 16;
      assert.equal(expectedTotalWithOffset, 272);
      assert.ok(
        scheduledDelays.includes(expectedTotalWithOffset),
        `collapse deadline must include +16ms offset (${expectedTotalWithOffset}ms), got [${scheduledDelays.join(", ")}]`
      );

      // Well before 272ms finishes (~100ms), 4th column & cutoff bar stay mounted
      await act(async () => {
        await new Promise((r) => setTimeout(r, 100));
      });
      assert.equal(
        container.querySelector('[data-testid="circuit-month-2026-01"]')?.getAttribute("data-columns"),
        "4"
      );

      // Wait remaining window so both finish cleanly and confirm overflow button node identity persisted
      await act(async () => {
        await new Promise((r) => setTimeout(r, 220));
      });
      const janBtnAfter = container.querySelector('[data-testid="overflow-op-ind-2026-01"]');
      assert.strictEqual(janBtnAfter, janBtnBefore, "overflow button DOM node must stay stable across collapse");
      assert.equal(
        container.querySelector('[data-testid="circuit-month-2026-01"]')?.getAttribute("data-columns"),
        "3"
      );
      assert.equal(
        container.querySelector('[data-testid="circuit-month-2026-02"]')?.getAttribute("data-columns"),
        "3"
      );

      // Re-expand 2026-01, then double-click during collapse -> cancels pending collapse and stays expanded
      await act(async () => {
        janBtnAfter.dispatchEvent({ type: "click" });
      });
      assert.equal(
        container.querySelector('[data-testid="circuit-month-2026-01"]')?.getAttribute("data-columns"),
        "4"
      );
      await act(async () => {
        janBtnAfter.dispatchEvent({ type: "click" });
      });
      assert.equal(
        container.querySelector('[data-testid="circuit-month-2026-01"]')?.getAttribute("data-collapsing"),
        "true"
      );
      await act(async () => {
        janBtnAfter.dispatchEvent({ type: "click" });
      });
      assert.equal(
        container.querySelector('[data-testid="circuit-month-2026-01"]')?.getAttribute("data-collapsing"),
        null
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 320));
      });
      assert.equal(
        container.querySelector('[data-testid="circuit-month-2026-01"]')?.getAttribute("data-columns"),
        "4",
        "second click during collapse must return immediately and keep month expanded"
      );
    } finally {
      await act(async () => {
        root.unmount();
      });
      g.window = prev.window;
      g.document = prev.document;
      g.Node = prev.Node;
      g.Element = prev.Element;
      g.HTMLElement = prev.HTMLElement;
      g.SVGElement = prev.SVGElement;
      g.HTMLIFrameElement = prev.HTMLIFrameElement;
      g.IS_REACT_ACT_ENVIRONMENT = prev.IS_REACT_ACT_ENVIRONMENT;
    }
  });
});
