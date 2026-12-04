import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import React from "react";
import { renderToString } from "react-dom/server";
import { GalleryImage, Project, ProjectVersion } from "@/lib/api/types";
import { buildGalleryHandlers } from "@/app/admin/projects/galleryActions";
import { ProjectMediaManager } from "@/app/admin/projects/components/ProjectMediaManager";
import {
  GalleryCarouselPreview,
  GalleryUploadManager,
} from "@/app/admin/projects/components/GalleryManagerSection";
import {
  normalizeGalleryTag,
  validateGalleryBatch,
  validateGalleryCaption,
  validateGalleryTags,
} from "@/app/admin/projects/utils";

const imgA: GalleryImage = {
  _id: "670fa123456789abcdef5001",
  url: "https://res.cloudinary.com/demo/image/upload/v1/shot-alpha.png",
  tags: ["hud", "overview"],
  caption: "Primary console layout",
};

const imgB: GalleryImage = {
  _id: "670fa123456789abcdef5002",
  url: "https://res.cloudinary.com/demo/image/upload/v1/shot-beta.png",
  tags: ["telemetry"],
  caption: "Graph telemetry view",
};

function makeProjectWithGallery(): Project {
  const ver: ProjectVersion = {
    _id: "670fa123456789abcdef3001",
    versionTag: "1.0.0",
    changelog: ["Init"],
    isLatest: true,
    gallery: [imgA, imgB],
    image: "https://res.cloudinary.com/demo/image/upload/v1/ver-cover.png",
    videoDemo: "https://res.cloudinary.com/demo/video/upload/v1/ver-demo.mp4",
  };

  return {
    _id: "670fa123456789abcdef2001",
    title: "EVA Core",
    slug: "eva-core",
    category: "systems",
    description: "Control interface",
    image: "https://res.cloudinary.com/demo/image/upload/v1/eva-cover.jpg",
    videoDemo: "https://res.cloudinary.com/demo/video/upload/v1/demo.mp4",
    featured: true,
    tags: ["ui"],
    skills: [],
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: null,
    status: "active",
    host: "self",
    hostedBy: [],
    forkedFrom: null,
    contributors: [],
    socialLinks: [],
    versions: [ver],
    gallery: [imgA, imgB],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };
}

describe("Projects Admin Phase 3b (ProjectMediaManager & Gallery CRUD)", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_API_URL: "https://api.about.example.com",
      ADMIN_SECRET: "mock-backend-secret",
    };
    global.fetch = (async () =>
      new Response(JSON.stringify({ success: true, data: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  describe("ProjectMediaManager Preview Wireframe Surfaces", () => {
    const baseProps = {
      imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/eva-cover.jpg",
      videoUrl: "https://res.cloudinary.com/demo/video/upload/v1/demo.mp4",
      threeDModel: null,
      threeDFileUrl: null,
      gallery: [imgA, imgB],
      stagedImage: null,
      stagedVideo: null,
      stagedThreeD: null,
      onStageImage: () => {},
      onStageVideo: () => {},
      onStageThreeD: () => {},
      onGalleryUpload: async () => {},
      onGalleryUpdateItem: async () => {},
      onGalleryReorder: async () => {},
      onGalleryDeleteItem: async () => {},
      onModeChange: () => {},
      onTabChange: () => {},
    };

    test("Preview + Image renders orange container with filename and open/upload/download controls", () => {
      const html = renderToString(
        React.createElement(ProjectMediaManager, {
          ...baseProps,
          mode: "preview",
          activeTab: "image",
        })
      );
      assert.ok(html.includes("bg-eva-orange"));
      assert.ok(html.includes("eva-cover.jpg"));
      assert.ok(html.includes("Open cover image in new tab"));
      assert.ok(html.includes("Upload replacement cover image"));
      assert.ok(html.includes("Download cover image"));
    });

    test("Preview + Video renders teal container with video player and filename", () => {
      const html = renderToString(
        React.createElement(ProjectMediaManager, {
          ...baseProps,
          mode: "preview",
          activeTab: "video",
        })
      );
      assert.ok(html.includes("bg-eva-teal"));
      assert.ok(html.includes("<video"));
      assert.ok(html.includes("demo.mp4"));
      assert.ok(html.includes("Download video"));
    });

    test("Preview + Gallery renders blue carousel with prev/next arrows, filename, and tag/caption strip", () => {
      const html = renderToString(
        React.createElement(ProjectMediaManager, {
          ...baseProps,
          mode: "preview",
          activeTab: "gallery",
        })
      );
      assert.ok(html.includes("bg-[#1740A2]"));
      assert.ok(html.includes('data-testid="gallery-carousel-preview"'));
      assert.ok(html.includes("Previous gallery image"));
      assert.ok(html.includes("Next gallery image"));
      assert.ok(html.includes("shot-alpha.png (1/2)"));
      assert.ok(html.includes('data-testid="gallery-preview-meta-strip"'));
      assert.ok(html.includes("Primary console layout"));
      assert.ok(html.includes("hud"));
      assert.ok(html.includes("overview"));

      const emptyHtml = renderToString(
        React.createElement(GalleryCarouselPreview, {
          gallery: [],
          onSwitchToUpload: () => {},
        })
      );
      assert.ok(emptyHtml.includes('data-testid="gallery-carousel-empty"'));
    });

    test("rejects javascript:/data: URLs in ProjectMediaManager and GalleryCarouselPreview, and blocks _blank opener on staged SVG", () => {
      const unsafeMediaHtml = renderToString(
        React.createElement(ProjectMediaManager, {
          ...baseProps,
          mode: "preview",
          activeTab: "image",
          imageUrl: "javascript:alert(1)",
          videoUrl: "data:text/html,<script>alert(1)</script>",
          gallery: [{ _id: "bad-1", url: "javascript:alert(2)", tags: [], caption: "" }],
        })
      );
      assert.strictEqual(unsafeMediaHtml.includes("javascript:alert(1)"), false);
      assert.strictEqual(unsafeMediaHtml.includes("Open cover image in new tab"), false);

      const unsafeGalleryHtml = renderToString(
        React.createElement(GalleryCarouselPreview, {
          gallery: [{ _id: "bad-1", url: "data:text/html,evil", tags: [], caption: "" }],
          onSwitchToUpload: () => {},
        })
      );
      assert.strictEqual(unsafeGalleryHtml.includes("data:text/html,evil"), false);
      assert.ok(unsafeGalleryHtml.includes("Invalid gallery asset URL"));

      const svgFile = new File(["<svg></svg>"], "icon.svg", { type: "image/svg+xml" });
      const svgMediaHtml = renderToString(
        React.createElement(ProjectMediaManager, {
          ...baseProps,
          mode: "preview",
          activeTab: "image",
          stagedImage: svgFile,
        })
      );
      assert.strictEqual(svgMediaHtml.includes("Open cover image in new tab"), false);
      assert.strictEqual(svgMediaHtml.includes('target="_blank"'), false);
    });
  });

  describe("ProjectMediaManager Upload > Gallery Manager", () => {
    test("renders per-image rows with removable tag chips, 200-char caption, Move Up/Down, Replace, and Del", () => {
      const html = renderToString(
        React.createElement(GalleryUploadManager, {
          gallery: [imgA, imgB],
          onGalleryUpload: async () => {},
          onGalleryUpdateItem: async () => {},
          onGalleryReorder: async () => {},
          onGalleryDeleteItem: async () => {},
          isBusy: false,
          onError: () => {},
        })
      );

      assert.ok(html.includes('data-testid="gallery-upload-manager"'));
      assert.ok(html.includes("Saved: 2/30 • Max 10/batch"));
      assert.ok(html.includes(`data-testid="saved-gallery-row-${imgA._id}"`));
      assert.ok(html.includes(`data-testid="saved-gallery-row-${imgB._id}"`));
      assert.ok(html.includes("#1 shot-alpha.png"));
      assert.ok(html.includes("#2 shot-beta.png"));
      assert.ok(html.includes('maxLength="200"'));
      assert.ok(html.includes("Move gallery image 1 up"));
      assert.ok(html.includes("Move gallery image 1 down"));
      assert.ok(html.includes("Remove tag hud"));
      assert.ok(html.includes("Save metadata for gallery image 1"));
      assert.ok(html.includes("Replace image 1"));
      assert.ok(html.includes("Delete gallery image 1"));
    });

    test("enforces gallery tag normalization, 8-tag cap, 24-char limit, 200-char caption, and 10/30 image limits", () => {
      assert.equal(normalizeGalleryTag("  Neon   HUD  "), "neon-hud");
      assert.equal(validateGalleryTags(["bad!tag"]).valid, false);
      assert.equal(validateGalleryTags(["a".repeat(25)]).valid, false);
      assert.equal(
        validateGalleryTags(["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9"]).valid,
        false
      );
      assert.equal(validateGalleryCaption("a".repeat(201)).valid, false);

      const nonImage = new File(["bin"], "demo.mp4", { type: "video/mp4" });
      assert.ok(validateGalleryBatch([nonImage], 0));
    });
  });

  describe("Real HTTP Loopback Integration (Project & Version Gallery CRUD + Reload)", () => {
    test("executes upload, meta update, reorder, and delete on both project and version galleries and reloads authoritative state", async () => {
      const requests: Array<{
        method?: string;
        url?: string;
        contentType?: string;
        bodyText: string;
      }> = [];

      let projectState = makeProjectWithGallery();
      let getSlugCount = 0;

      const server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => {
          const bodyText = Buffer.concat(chunks).toString("utf8");
          requests.push({
            method: req.method,
            url: req.url,
            contentType: req.headers["content-type"],
            bodyText,
          });

          const sendProject = (status = 200) => {
            res.writeHead(status, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: projectState }));
          };

          // Authoritative reload endpoint
          if (req.method === "GET" && req.url === `/api/v1/projects/${projectState.slug}`) {
            getSlugCount += 1;
            sendProject(200);
            return;
          }

          // Project gallery routes
          if (req.method === "POST" && req.url === `/api/v1/projects/${projectState.slug}/gallery`) {
            const added: GalleryImage = {
              _id: "670fa123456789abcdef5003",
              url: "https://res.cloudinary.com/demo/image/upload/v1/shot-gamma.png",
              tags: ["batch-shot"],
              caption: "Uploaded shot",
            };
            projectState = { ...projectState, gallery: [...projectState.gallery, added] };
            sendProject(201);
            return;
          }

          if (req.method === "PUT" && req.url === `/api/v1/projects/${projectState.slug}/gallery/order`) {
            const parsed = JSON.parse(bodyText) as { order: string[] };
            const byId = new Map(projectState.gallery.map((g) => [g._id, g]));
            projectState = {
              ...projectState,
              gallery: parsed.order.map((id) => byId.get(id)!).filter(Boolean),
            };
            sendProject(200);
            return;
          }

          if (req.method === "PUT" && req.url === `/api/v1/projects/${projectState.slug}/gallery/${imgA._id}`) {
            const parsed = JSON.parse(bodyText) as { tags: string[]; caption: string };
            projectState = {
              ...projectState,
              gallery: projectState.gallery.map((g) =>
                g._id === imgA._id ? { ...g, tags: parsed.tags, caption: parsed.caption } : g
              ),
            };
            sendProject(200);
            return;
          }

          if (req.method === "DELETE" && req.url === `/api/v1/projects/${projectState.slug}/gallery/${imgB._id}`) {
            projectState = {
              ...projectState,
              gallery: projectState.gallery.filter((g) => g._id !== imgB._id),
            };
            sendProject(200);
            return;
          }

          // Version gallery routes
          const verId = projectState.versions[0]._id!;
          const verBase = `/api/v1/projects/${projectState.slug}/versions/${verId}/gallery`;

          if (req.method === "POST" && req.url === verBase) {
            const added: GalleryImage = {
              _id: "670fa123456789abcdef6003",
              url: "https://res.cloudinary.com/demo/image/upload/v1/ver-gamma.png",
              tags: ["v1-shot"],
              caption: "Version gallery shot",
            };
            projectState = {
              ...projectState,
              versions: projectState.versions.map((v) =>
                v._id === verId ? { ...v, gallery: [...v.gallery, added] } : v
              ),
            };
            sendProject(201);
            return;
          }

          if (req.method === "PUT" && req.url === `${verBase}/order`) {
            const parsed = JSON.parse(bodyText) as { order: string[] };
            const byId = new Map(projectState.versions[0].gallery.map((g) => [g._id, g]));
            projectState = {
              ...projectState,
              versions: projectState.versions.map((v) =>
                v._id === verId
                  ? { ...v, gallery: parsed.order.map((id) => byId.get(id)!).filter(Boolean) }
                  : v
              ),
            };
            sendProject(200);
            return;
          }

          if (req.method === "PUT" && req.url === `${verBase}/${imgA._id}`) {
            projectState = {
              ...projectState,
              versions: projectState.versions.map((v) =>
                v._id === verId
                  ? {
                      ...v,
                      gallery: v.gallery.map((g) =>
                        g._id === imgA._id
                          ? { ...g, url: "https://res.cloudinary.com/demo/image/upload/v1/replaced.png", tags: ["replaced"] }
                          : g
                      ),
                    }
                  : v
              ),
            };
            sendProject(200);
            return;
          }

          if (req.method === "DELETE" && req.url === `${verBase}/${imgB._id}`) {
            projectState = {
              ...projectState,
              versions: projectState.versions.map((v) =>
                v._id === verId
                  ? { ...v, gallery: v.gallery.filter((g) => g._id !== imgB._id) }
                  : v
              ),
            };
            sendProject(200);
            return;
          }

          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: false, message: "Not found" }));
        });
      });

      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const address = server.address();
      assert.ok(address && typeof address === "object");

      process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${address.port}`;
      global.fetch = originalFetch;

      const busyTransitions: boolean[] = [];
      const notices: Array<{ type: string; message: string }> = [];
      let latestAuthoritative: Project = projectState;

      try {
        // 1. Project gallery handlers
        const projHandlers = buildGalleryHandlers({
          target: { kind: "project", slug: projectState.slug },
          setBusy: (b) => busyTransitions.push(b),
          onAuthoritativeProject: async (p) => {
            latestAuthoritative = p;
          },
          onNotice: (n) => notices.push(n),
        });

        await projHandlers.onGalleryUpload(
          [new File(["shot"], "shot-gamma.png", { type: "image/png" })],
          [{ tags: ["batch-shot"], caption: "Uploaded shot" }]
        );
        assert.equal(latestAuthoritative.gallery.length, 3);

        await projHandlers.onGalleryUpdateItem(imgA._id, {
          tags: ["hero-shot"],
          caption: "Updated caption",
        });
        assert.equal(latestAuthoritative.gallery[0].caption, "Updated caption");
        assert.deepEqual(latestAuthoritative.gallery[0].tags, ["hero-shot"]);

        await projHandlers.onGalleryReorder([
          "670fa123456789abcdef5003",
          imgB._id,
          imgA._id,
        ]);
        assert.equal(latestAuthoritative.gallery[0]._id, "670fa123456789abcdef5003");

        await projHandlers.onGalleryDeleteItem(imgB._id);
        assert.equal(
          latestAuthoritative.gallery.some((g) => g._id === imgB._id),
          false
        );

        // 2. Version gallery handlers
        const verId = projectState.versions[0]._id!;
        const verHandlers = buildGalleryHandlers({
          target: { kind: "version", slug: projectState.slug, versionId: verId },
          setBusy: (b) => busyTransitions.push(b),
          onAuthoritativeProject: async (p) => {
            latestAuthoritative = p;
          },
          onNotice: (n) => notices.push(n),
        });

        await verHandlers.onGalleryUpload(
          [new File(["vshot"], "ver-gamma.png", { type: "image/png" })],
          [{ tags: ["v1-shot"], caption: "Version gallery shot" }]
        );
        assert.equal(latestAuthoritative.versions[0].gallery.length, 3);

        await verHandlers.onGalleryUpdateItem(
          imgA._id,
          { tags: ["replaced"], caption: "Replaced v1 shot" },
          new File(["rep"], "replaced.png", { type: "image/png" })
        );
        assert.ok(
          latestAuthoritative.versions[0].gallery
            .find((g) => g._id === imgA._id)
            ?.url.includes("replaced.png")
        );

        await verHandlers.onGalleryReorder([
          imgB._id,
          "670fa123456789abcdef6003",
          imgA._id,
        ]);
        assert.equal(latestAuthoritative.versions[0].gallery[0]._id, imgB._id);

        await verHandlers.onGalleryDeleteItem(imgB._id);
        assert.equal(
          latestAuthoritative.versions[0].gallery.some((g) => g._id === imgB._id),
          false
        );

        // Authoritative GET /api/v1/projects/:slug reload ran after all 8 mutations
        assert.equal(getSlugCount, 8);
        assert.equal(busyTransitions.filter((b) => b === false).length, 8);
        assert.equal(notices.filter((n) => n.type === "success").length, 8);

        const putReplaceReq = requests.find(
          (r) =>
            r.method === "PUT" &&
            r.url === `/api/v1/projects/${projectState.slug}/versions/${verId}/gallery/${imgA._id}`
        );
        assert.ok(putReplaceReq?.contentType?.includes("multipart/form-data"));
        assert.ok(putReplaceReq?.bodyText.includes('name="galleryImage"'));
      } finally {
        await new Promise<void>((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve()))
        );
      }
    });

    test("surfaces backend 413 error messages (Multer CL_MAX_SIZE and Cloudinary provider limit) verbatim without overriding", async () => {
      const serverMessages = [
        "File size limit exceeded (CL_MAX_SIZE=10MB)",
        "File size too large. Got 28584128. Maximum is 10485760.",
      ];
      let attempt = 0;

      const server = http.createServer((_req, res) => {
        const msg = serverMessages[Math.min(attempt, serverMessages.length - 1)];
        attempt += 1;
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: false, message: msg }));
      });

      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const address = server.address();
      assert.ok(address && typeof address === "object");

      process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${address.port}`;
      global.fetch = originalFetch;

      const notices: Array<{ type: string; message: string }> = [];
      let busy = false;

      try {
        const handlers = buildGalleryHandlers({
          target: { kind: "project", slug: "eva-core" },
          setBusy: (b) => {
            busy = b;
          },
          onAuthoritativeProject: async () => {},
          onNotice: (n) => notices.push(n),
        });

        await assert.rejects(
          () =>
            handlers.onGalleryUpload(
              [new File(["x"], "huge1.png", { type: "image/png" })],
              [{ tags: [], caption: "" }]
            ),
          (err: unknown) =>
            err instanceof Error && err.message === serverMessages[0]
        );
        assert.equal(busy, false);

        await assert.rejects(
          () =>
            handlers.onGalleryUpload(
              [new File(["x"], "huge2.png", { type: "image/png" })],
              [{ tags: [], caption: "" }]
            ),
          (err: unknown) =>
            err instanceof Error && err.message === serverMessages[1]
        );
        assert.equal(busy, false);

        assert.deepEqual(notices, [
          { type: "error", message: serverMessages[0] },
          { type: "error", message: serverMessages[1] },
        ]);
      } finally {
        await new Promise<void>((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve()))
        );
      }
    });
  });
});
