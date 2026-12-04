import { describe, test } from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { ASCII_LOADER_FRAMES, AsciiLoader } from "@/components/AsciiLoader";
import { SkillsList } from "@/app/admin/skills-achievements/components/SkillsList";
import { AchievementsList } from "@/app/admin/skills-achievements/components/AchievementsList";
import { SkillUploadBox } from "@/app/admin/skills-achievements/components/SkillUploadBox";
import { CertificatesGrid } from "@/app/admin/certificates/components/CertificatesGrid";
import { CertificateUploadBox } from "@/app/admin/certificates/components/CertificateUploadBox";
import { ExperiencesGrid } from "@/app/admin/experiences/components/ExperiencesGrid";
import { PastProjectsGrid } from "@/app/admin/projects/components/PastProjectsGrid";
import { ProfileDetails } from "@/app/admin/overview/components/ProfileDetails";
import { TopSkillsCard } from "@/app/admin/overview/components/TopSkillsCard";
import { ProfileAvatarCard } from "@/app/admin/overview/components/ProfileAvatarCard";
import AdminLogsPage from "@/app/admin/logs/page";

function assertUniformWhiteLoaderHtml(html: string, contextName: string) {
  assert.ok(html.includes('role="status"'), `${contextName} must render role="status"`);
  assert.ok(html.includes('aria-live="polite"'), `${contextName} must set aria-live="polite"`);
  assert.ok(html.includes("data-ascii-loader"), `${contextName} must use canonical AsciiLoader`);
  assert.ok(html.includes("data-ascii-skeleton"), `${contextName} must render AsciiSkeleton`);
  assert.ok(html.includes("tabular-nums"), `${contextName} must enforce tabular-nums alignment`);
  assert.ok(
    html.includes("color:var(--foreground)"),
    `${contextName} must enforce uniform white foreground color`
  );
  assert.ok(
    html.includes("--ascii-skeleton:var(--foreground)") &&
      html.includes("--ascii-accent:var(--foreground)"),
    `${contextName} must override ascii-reveal tokens to uniform white`
  );
  assert.strictEqual(
    /eva-lime|text-green-|text-emerald-|#52d053/i.test(html),
    false,
    `${contextName} must not contain any green color overrides in loader markup`
  );
}

describe("Uniform White AsciiLoader & Consolidated Admin Loaders", () => {
  test("AsciiLoader renders deterministic white ASCII frame, accessibility attrs, and all variants", () => {
    for (const variant of ["list", "panel", "overlay", "viewport", "inline"] as const) {
      const html = renderToString(
        <AsciiLoader
          variant={variant}
          label="SYNCING TELEMETRY..."
          subtitle="Standby"
        />
      );
      assertUniformWhiteLoaderHtml(html, `AsciiLoader(${variant})`);
      assert.ok(
        html.includes(ASCII_LOADER_FRAMES[0]),
        `AsciiLoader(${variant}) must render initial ASCII grid frame`
      );
      assert.ok(
        html.includes("SYNCING TELEMETRY..."),
        `AsciiLoader(${variant}) must display label`
      );
    }
  });

  test("all admin loading components consolidate onto uniform white AsciiLoader", () => {
    const cases: Array<{ name: string; element: React.ReactElement }> = [
      {
        name: "SkillsList",
        element: (
          <SkillsList
            skills={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "AchievementsList",
        element: (
          <AchievementsList
            achievements={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "SkillUploadBox(isUploading)",
        element: (
          <SkillUploadBox
            onFileSelect={() => {}}
            isUploading={true}
          />
        ),
      },
      {
        name: "CertificatesGrid",
        element: (
          <CertificatesGrid
            certificates={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "CertificateUploadBox(isUploading)",
        element: (
          <CertificateUploadBox
            onFileSelect={() => {}}
            isUploading={true}
          />
        ),
      },
      {
        name: "ExperiencesGrid",
        element: (
          <ExperiencesGrid
            experiences={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "PastProjectsGrid",
        element: (
          <PastProjectsGrid
            projects={[]}
            loading={true}
            error={null}
            onRetry={() => {}}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "ProfileDetails",
        element: <ProfileDetails />,
      },
      {
        name: "TopSkillsCard",
        element: <TopSkillsCard />,
      },
      {
        name: "ProfileAvatarCard",
        element: <ProfileAvatarCard isLoading={true} />,
      },
      {
        name: "AdminLogsPage",
        element: <AdminLogsPage />,
      },
    ];

    for (const c of cases) {
      const html = renderToString(c.element);
      assertUniformWhiteLoaderHtml(html, c.name);
    }
  });

  test("AsciiLoader subscribes to prefers-reduced-motion changes and halts/restarts interval cleanly", async () => {
    class MiniNode {
      nodeType: number;
      nodeName: string;
      tagName: string;
      ownerDocument: unknown;
      parentNode: MiniNode | null = null;
      childNodes: MiniNode[] = [];
      attributes = new Map<string, string>();
      style: Record<string, unknown> = {
        setProperty(k: string, v: string) { this[k] = v; },
        removeProperty(k: string) { delete this[k]; },
      };
      private _text = "";
      constructor(nodeType: number, nodeName: string, ownerDocument: unknown) {
        this.nodeType = nodeType;
        this.nodeName = nodeName;
        this.tagName = nodeName;
        this.ownerDocument = ownerDocument;
      }
      get nodeValue() { return this._text; }
      set nodeValue(v: string) { this._text = String(v ?? ""); }
      get textContent(): string {
        if (this.nodeType === 3) return this._text;
        return this.childNodes.map((c) => c.textContent).join("");
      }
      set textContent(v: string) {
        this._text = String(v ?? "");
        if (this.nodeType === 1) this.childNodes = [];
      }
      appendChild(c: MiniNode) { c.parentNode = this; this.childNodes.push(c); return c; }
      insertBefore(c: MiniNode, ref: MiniNode | null) {
        if (!ref) return this.appendChild(c);
        const i = this.childNodes.indexOf(ref);
        if (i === -1) return this.appendChild(c);
        c.parentNode = this;
        this.childNodes.splice(i, 0, c);
        return c;
      }
      removeChild(c: MiniNode) {
        const i = this.childNodes.indexOf(c);
        if (i >= 0) { this.childNodes.splice(i, 1); c.parentNode = null; }
        return c;
      }
      remove() {
        if (this.parentNode) this.parentNode.removeChild(this);
      }
      setAttribute(k: string, v: string) { this.attributes.set(k, String(v)); }
      removeAttribute(k: string) { this.attributes.delete(k); }
      addEventListener() {}
      removeEventListener() {}
      getBoundingClientRect() { return { width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40 }; }
      getContext() {
        return {
          clearRect() {},
          fillRect() {},
          fillText() {},
          save() {},
          restore() {},
          scale() {},
          measureText: () => ({ width: 8 }),
          font: "",
          fillStyle: "",
          textBaseline: "",
        };
      }
    }

    let intervalSeq = 0;
    const activeIntervals = new Set<number>();
    const motionListeners = new Set<(e: { matches: boolean }) => void>();
    const mql = {
      matches: false,
      addEventListener: (_type: string, fn: (e: { matches: boolean }) => void) => {
        motionListeners.add(fn);
      },
      removeEventListener: (_type: string, fn: (e: { matches: boolean }) => void) => {
        motionListeners.delete(fn);
      },
    };

    const g = globalThis as Record<string, unknown>;
    const prev = {
      window: g.window,
      document: g.document,
      Node: g.Node,
      Element: g.Element,
      HTMLElement: g.HTMLElement,
      HTMLIFrameElement: g.HTMLIFrameElement,
      requestAnimationFrame: g.requestAnimationFrame,
      cancelAnimationFrame: g.cancelAnimationFrame,
      IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
    };

    const rafStub = () => 1;
    const cancelRafStub = () => {};

    class FakeIFrame {}
    const winObj: Record<string, unknown> = {
      matchMedia: () => mql,
      HTMLIFrameElement: FakeIFrame,
      requestAnimationFrame: rafStub,
      cancelAnimationFrame: cancelRafStub,
      setInterval: () => {
        intervalSeq += 1;
        activeIntervals.add(intervalSeq);
        return intervalSeq;
      },
      clearInterval: (id: number) => {
        activeIntervals.delete(id);
      },
    };
    const doc: {
      nodeType: number;
      defaultView: unknown;
      documentElement: MiniNode | null;
      head: MiniNode | null;
      body: MiniNode | null;
      addEventListener: () => void;
      removeEventListener: () => void;
      querySelector: () => null;
      querySelectorAll: () => MiniNode[];
      createElement: (tag: string) => MiniNode;
      createTextNode: (t: string) => MiniNode;
      createComment: (t: string) => MiniNode;
    } = {
      nodeType: 9,
      defaultView: winObj,
      documentElement: null,
      head: null,
      body: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag: string) => new MiniNode(1, tag.toUpperCase(), doc),
      createTextNode: (t: string) => { const n = new MiniNode(3, "#text", doc); n.nodeValue = t; return n; },
      createComment: (t: string) => { const n = new MiniNode(8, "#comment", doc); n.nodeValue = t; return n; },
    };
    doc.documentElement = new MiniNode(1, "HTML", doc);
    doc.head = new MiniNode(1, "HEAD", doc);
    doc.body = new MiniNode(1, "BODY", doc);
    doc.documentElement.appendChild(doc.head);
    doc.documentElement.appendChild(doc.body);
    winObj.document = doc;

    g.window = winObj;
    g.document = doc;
    g.Node = MiniNode;
    g.Element = MiniNode;
    g.HTMLElement = MiniNode;
    g.HTMLIFrameElement = FakeIFrame;
    g.requestAnimationFrame = rafStub;
    g.cancelAnimationFrame = cancelRafStub;
    g.IS_REACT_ACT_ENVIRONMENT = true;

    const container = doc.createElement("div");
    const root = createRoot(container as unknown as Element);

    try {
      await act(async () => {
        root.render(<AsciiLoader variant="list" label="SYNCING..." />);
      });

      assert.equal(activeIntervals.size, 1);
      assert.equal(motionListeners.size, 1);

      for (const fn of Array.from(motionListeners)) {
        fn({ matches: true });
      }
      assert.equal(activeIntervals.size, 0, "interval must stop immediately when reduced motion turns on");

      for (const fn of Array.from(motionListeners)) {
        fn({ matches: false });
      }
      assert.equal(activeIntervals.size, 1, "interval must restart when reduced motion turns off");
    } finally {
      await act(async () => {
        root.unmount();
      });
      assert.equal(activeIntervals.size, 0);
      assert.equal(motionListeners.size, 0);
      g.window = prev.window;
      g.document = prev.document;
      g.Node = prev.Node;
      g.Element = prev.Element;
      g.HTMLElement = prev.HTMLElement;
      g.HTMLIFrameElement = prev.HTMLIFrameElement;
      g.requestAnimationFrame = prev.requestAnimationFrame;
      g.cancelAnimationFrame = prev.cancelAnimationFrame;
      g.IS_REACT_ACT_ENVIRONMENT = prev.IS_REACT_ACT_ENVIRONMENT;
    }
  });
});
