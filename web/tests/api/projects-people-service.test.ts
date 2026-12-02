import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {
  getAdminProjects,
  getProjects,
  createProject,
  updateProject,
  appendProjectVersion,
  updateProjectVersion,
  deleteProjectVersion,
  addProjectGallery,
  reorderProjectGallery,
  updateProjectGalleryImage,
  deleteProjectGalleryImage,
  addVersionGallery,
  reorderVersionGallery,
  updateVersionGalleryImage,
  deleteVersionGalleryImage,
} from "@/lib/api/projectService";
import {
  getPeople,
  getPersonById,
  createPerson,
  updatePerson,
  deletePerson,
} from "@/lib/api/peopleService";

describe("Projects & People API Services (Contract & Real HTTP Serialization)", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_API_URL: "https://api.about.example.com",
      ADMIN_SECRET: "mock-backend-secret",
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  describe("Project & Admin Project Listing", () => {
    test("getAdminProjects calls GET /api/v1/admin/projects with auth and all filter params", async () => {
      let capturedUrl = "";
      let capturedHeaders: Record<string, string> = {};

      global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        capturedUrl = String(input);
        capturedHeaders = (init?.headers || {}) as Record<string, string>;
        return new Response(JSON.stringify({ success: true, count: 0, data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      await getAdminProjects({
        status: "invisible",
        category: "systems",
        featured: true,
        tag: "3d",
        host: "people",
        forked: false,
      });

      assert.strictEqual(
        capturedUrl,
        "https://api.about.example.com/api/v1/admin/projects?status=invisible&category=systems&featured=true&tag=3d&host=people&forked=false"
      );
      assert.strictEqual(capturedHeaders["Authorization"], "Bearer mock-backend-secret");
    });

    test("getProjects passes host and forked filters to /api/v1/projects", async () => {
      let capturedUrl = "";

      global.fetch = (async (input: RequestInfo | URL) => {
        capturedUrl = String(input);
        return new Response(JSON.stringify({ success: true, count: 0, data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      await getProjects({ host: "self", forked: true });
      assert.strictEqual(
        capturedUrl,
        "https://api.about.example.com/api/v1/projects?host=self&forked=true"
      );
    });
  });

  describe("Project Create & Update Payload Boundaries", () => {
    test("createProject serializes arrays/objects as JSON strings in FormData, attaches galleryImages + galleryMeta, and omits hostedBy when host === 'self'", async () => {
      let capturedBody: unknown;
      let capturedHeaders: Record<string, string> = {};

      global.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        capturedHeaders = (init?.headers || {}) as Record<string, string>;
        capturedBody = init?.body;
        return new Response(JSON.stringify({ success: true, data: { _id: "p1", slug: "eva-proj" } }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      const coverBlob = new Blob(["img"], { type: "image/png" });
      const galleryBlob1 = new Blob(["g1"], { type: "image/png" });
      const galleryBlob2 = new Blob(["g2"], { type: "image/jpeg" });

      await createProject(
        {
          title: "EVA Proj",
          category: "web",
          description: "Complex description, with commas, and punctuation!",
          tags: ["react", "3d"],
          skills: ["670fa123456789abcdef0010"],
          host: "self",
          hostedBy: ["670fa123456789abcdef0099"], // Must be stripped when host === "self"
          forkedFrom: "https://github.com/upstream/repo",
          contributors: [{ contributor: "670fa123456789abcdef0099", role: "Lead" }],
          socialLinks: [{ platform: "Docs", url: "https://docs.example.com" }],
          threeDModel: { initialRotation: [0, 1.57, 0], enableExplodedView: true },
          galleryMeta: [
            { tags: ["hero"], caption: "First shot" },
            { tags: ["ui", "dark"], caption: "Second shot" },
          ],
        },
        {
          image: coverBlob,
          galleryImages: [galleryBlob1, galleryBlob2],
        }
      );

      assert.ok(capturedBody instanceof FormData);
      const fd = capturedBody as FormData;
      assert.strictEqual(capturedHeaders["Content-Type"], undefined, "Must let runtime set multipart boundary");
      assert.strictEqual(fd.get("host"), "self");
      assert.strictEqual(fd.get("hostedBy"), null, "Must never send hostedBy when host === 'self'");
      assert.strictEqual(fd.get("description"), "Complex description, with commas, and punctuation!");
      assert.strictEqual(fd.get("tags"), JSON.stringify(["react", "3d"]));
      assert.strictEqual(fd.get("skills"), JSON.stringify(["670fa123456789abcdef0010"]));
      assert.strictEqual(
        fd.get("contributors"),
        JSON.stringify([{ contributor: "670fa123456789abcdef0099", role: "Lead" }])
      );
      assert.strictEqual(
        fd.get("threeDModel"),
        JSON.stringify({ initialRotation: [0, 1.57, 0], enableExplodedView: true })
      );
      assert.strictEqual(
        fd.get("galleryMeta"),
        JSON.stringify([
          { tags: ["hero"], caption: "First shot" },
          { tags: ["ui", "dark"], caption: "Second shot" },
        ])
      );
      assert.strictEqual(fd.getAll("galleryImages").length, 2);
      assert.strictEqual(fd.get("versions"), null);
    });

    test("updateProject NEVER sends versions or gallery in JSON or FormData, preserves empty string clearing, and addresses by _id", async () => {
      let capturedUrl = "";
      let capturedJsonBody = "";

      global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        capturedUrl = String(input);
        capturedJsonBody = String(init?.body || "");
        return new Response(JSON.stringify({ success: true, data: { _id: "670fa123456789abcdef0001" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      // Cast through unknown to simulate dirty caller object containing versions/gallery
      const dirtyPayload = {
        title: "Updated Title",
        endDate: "",
        githubLink: "",
        deployedLink: "",
        forkedFrom: "",
        host: "self" as const,
        hostedBy: ["should-be-stripped"],
        threeDModel: {
          fileUrl: "https://res.cloudinary.com/demo/raw/upload/model_1",
          initialRotation: [0.5, 1.0, 0] as [number, number, number],
          enableExplodedView: true,
        },
        versions: [{ versionTag: "v1.0.0" }],
        gallery: [{ url: "https://example.com/a.png" }],
      } as unknown as Parameters<typeof updateProject>[1];

      await updateProject("670fa123456789abcdef0001", dirtyPayload);

      assert.strictEqual(
        capturedUrl,
        "https://api.about.example.com/api/v1/projects/670fa123456789abcdef0001"
      );
      const parsed = JSON.parse(capturedJsonBody) as Record<string, unknown>;
      assert.strictEqual("versions" in parsed, false, "PUT project must never contain versions");
      assert.strictEqual("gallery" in parsed, false, "PUT project must never contain gallery");
      assert.strictEqual("hostedBy" in parsed, false, "PUT project with host='self' must not send hostedBy");
      assert.strictEqual(parsed.endDate, "");
      assert.strictEqual(parsed.githubLink, "");
      assert.strictEqual(parsed.deployedLink, "");
      assert.strictEqual(parsed.forkedFrom, "");
      assert.deepStrictEqual(parsed.threeDModel, {
        fileUrl: "https://res.cloudinary.com/demo/raw/upload/model_1",
        initialRotation: [0.5, 1.0, 0],
        enableExplodedView: true,
      });

      // Also test FormData branch on updateProject
      let capturedFd: unknown = null;
      global.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        capturedFd = init?.body ?? null;
        return new Response(JSON.stringify({ success: true, data: { _id: "670fa123456789abcdef0001" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      await updateProject(
        "670fa123456789abcdef0001",
        dirtyPayload,
        { image: new Blob(["new-img"], { type: "image/png" }) }
      );

      assert.ok(capturedFd instanceof FormData);
      const fd = capturedFd as FormData;
      assert.strictEqual(fd.get("versions"), null);
      assert.strictEqual(fd.get("gallery"), null);
      assert.strictEqual(fd.get("galleryImages"), null);
      assert.strictEqual(fd.get("endDate"), "");
      assert.strictEqual(fd.get("forkedFrom"), "");
    });
  });

  describe("Version CRUD & Route Addressing (slug + versionId)", () => {
    test("appendProjectVersion, updateProjectVersion, and deleteProjectVersion address by slug + versionId", async () => {
      const calls: Array<{ url: string; method: string; body: unknown }> = [];

      global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(input),
          method: init?.method || "GET",
          body: init?.body,
        });
        return new Response(JSON.stringify({ success: true, data: { slug: "eva-01", versions: [] } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      await appendProjectVersion(
        "eva-01",
        {
          versionTag: "  v1.2.0  ",
          changelog: ["Added explosion mode", "Fixed camera reset"],
          isLatest: true,
          status: "active",
          contributors: [{ contributor: "670fa123456789abcdef0099", role: "3D" }],
        },
        { threeDModel: new Blob(["glb"], { type: "model/gltf-binary" }) }
      );

      await updateProjectVersion("eva-01", "670fa123456789abcdef0055", {
        versionTag: " v1.2.1 ",
        changelog: ["Line 1", "Line 2"],
        endDate: "",
        githubLink: "",
        deployedLink: "",
        isLatest: false,
      });

      await deleteProjectVersion("eva-01", "670fa123456789abcdef0055");

      assert.strictEqual(calls.length, 3);
      assert.strictEqual(calls[0].method, "POST");
      assert.strictEqual(calls[0].url, "https://api.about.example.com/api/v1/projects/eva-01/versions");
      assert.ok(calls[0].body instanceof FormData);
      const createFd = calls[0].body as FormData;
      assert.strictEqual(createFd.get("versionTag"), "v1.2.0");
      assert.strictEqual(
        createFd.get("changelog"),
        JSON.stringify(["Added explosion mode", "Fixed camera reset"])
      );

      assert.strictEqual(calls[1].method, "PUT");
      assert.strictEqual(
        calls[1].url,
        "https://api.about.example.com/api/v1/projects/eva-01/versions/670fa123456789abcdef0055"
      );
      const updateJson = JSON.parse(String(calls[1].body)) as Record<string, unknown>;
      assert.strictEqual(updateJson.versionTag, "v1.2.1");
      assert.strictEqual(updateJson.endDate, "");
      assert.strictEqual(updateJson.githubLink, "");
      assert.strictEqual(updateJson.deployedLink, "");

      assert.strictEqual(calls[2].method, "DELETE");
      assert.strictEqual(
        calls[2].url,
        "https://api.about.example.com/api/v1/projects/eva-01/versions/670fa123456789abcdef0055"
      );
    });
  });

  describe("Gallery Endpoints (Project & Version)", () => {
    test("project & version gallery add, reorder, update, and delete hit exact routes", async () => {
      const calls: Array<{ url: string; method: string; body: unknown }> = [];

      global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), method: init?.method || "GET", body: init?.body });
        return new Response(JSON.stringify({ success: true, data: { slug: "eva-01" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      const img = new Blob(["png"], { type: "image/png" });
      await addProjectGallery("eva-01", {
        files: [img],
        galleryMeta: [{ tags: ["ui"], caption: "Screen 1" }],
      });
      await reorderProjectGallery("eva-01", ["id2", "id1"]);
      await updateProjectGalleryImage("eva-01", "id1", { tags: [], caption: "" });
      await deleteProjectGalleryImage("eva-01", "id1");

      await addVersionGallery("eva-01", "vId1", {
        items: [{ url: "https://example.com/v.png", tags: ["release"], caption: "V1" }],
      });
      await reorderVersionGallery("eva-01", "vId1", ["vidB", "vidA"]);
      await updateVersionGalleryImage(
        "eva-01",
        "vId1",
        "vidA",
        { tags: ["updated"], caption: "Replaced" },
        img
      );
      await deleteVersionGalleryImage("eva-01", "vId1", "vidA");

      assert.strictEqual(calls[0].url, "https://api.about.example.com/api/v1/projects/eva-01/gallery");
      assert.strictEqual(calls[0].method, "POST");
      assert.ok(calls[0].body instanceof FormData);

      assert.strictEqual(calls[1].url, "https://api.about.example.com/api/v1/projects/eva-01/gallery/order");
      assert.strictEqual(calls[1].method, "PUT");
      assert.deepStrictEqual(JSON.parse(String(calls[1].body)), { order: ["id2", "id1"] });

      assert.strictEqual(calls[2].url, "https://api.about.example.com/api/v1/projects/eva-01/gallery/id1");
      assert.strictEqual(calls[2].method, "PUT");

      assert.strictEqual(calls[3].url, "https://api.about.example.com/api/v1/projects/eva-01/gallery/id1");
      assert.strictEqual(calls[3].method, "DELETE");

      assert.strictEqual(
        calls[4].url,
        "https://api.about.example.com/api/v1/projects/eva-01/versions/vId1/gallery"
      );
      assert.strictEqual(calls[4].method, "POST");
      assert.deepStrictEqual(JSON.parse(String(calls[4].body)), {
        items: [{ url: "https://example.com/v.png", tags: ["release"], caption: "V1" }],
      });

      assert.strictEqual(
        calls[5].url,
        "https://api.about.example.com/api/v1/projects/eva-01/versions/vId1/gallery/order"
      );
      assert.strictEqual(calls[5].method, "PUT");
      assert.deepStrictEqual(JSON.parse(String(calls[5].body)), { order: ["vidB", "vidA"] });

      assert.strictEqual(
        calls[6].url,
        "https://api.about.example.com/api/v1/projects/eva-01/versions/vId1/gallery/vidA"
      );
      assert.strictEqual(calls[6].method, "PUT");
      assert.ok(calls[6].body instanceof FormData);

      assert.strictEqual(
        calls[7].url,
        "https://api.about.example.com/api/v1/projects/eva-01/versions/vId1/gallery/vidA"
      );
      assert.strictEqual(calls[7].method, "DELETE");
    });
  });

  describe("People Service", () => {
    test("getPeople, getPersonById, createPerson, updatePerson, and deletePerson match /api/v1/people contract", async () => {
      const calls: Array<{ url: string; method: string; body: unknown }> = [];

      global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), method: init?.method || "GET", body: init?.body });
        return new Response(JSON.stringify({ success: true, data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      await getPeople();
      await getPersonById("670fa123456789abcdef0099");
      await createPerson(
        { name: "  Ada Lovelace  ", profileLink: "https://ada.dev" },
        { profilePicUrl: new Blob(["avatar"], { type: "image/png" }) }
      );
      await updatePerson("670fa123456789abcdef0099", { profileLink: "" });
      await deletePerson("670fa123456789abcdef0099");

      assert.strictEqual(calls[0].url, "https://api.about.example.com/api/v1/people");
      assert.strictEqual(calls[1].url, "https://api.about.example.com/api/v1/people/670fa123456789abcdef0099");

      assert.strictEqual(calls[2].method, "POST");
      assert.ok(calls[2].body instanceof FormData);
      const fd = calls[2].body as FormData;
      assert.strictEqual(fd.get("name"), "Ada Lovelace");
      assert.strictEqual(fd.get("profileLink"), "https://ada.dev");
      assert.ok(fd.get("profilePicUrl"));

      assert.strictEqual(calls[3].method, "PUT");
      assert.deepStrictEqual(JSON.parse(String(calls[3].body)), { profileLink: "" });

      assert.strictEqual(calls[4].method, "DELETE");
      assert.strictEqual(calls[4].url, "https://api.about.example.com/api/v1/people/670fa123456789abcdef0099");
    });
  });

  describe("Real HTTP Loopback Multipart & Clearing Round-Trip", () => {
    test("real HTTP server receives valid multipart/form-data boundary, JSON fields, and reload state after update", async () => {
      const receivedRequests: Array<{
        method: string;
        url: string;
        contentType: string;
        auth: string;
        rawBody: string;
      }> = [];

      const storedProject = {
        _id: "670fa123456789abcdef0001",
        title: "Loopback Project",
        slug: "loopback-project",
        category: "systems",
        description: "Initial",
        image: "https://res.cloudinary.com/demo/image/upload/init.png",
        featured: false,
        tags: ["ts"],
        skills: [],
        startDate: "2026-01-01T00:00:00.000Z",
        endDate: "2026-02-01T00:00:00.000Z" as string | null,
        status: "active",
        host: "people",
        hostedBy: [{ _id: "p1", name: "Ada", profilePicUrl: "https://ada.dev/p.png", profileLink: null }],
        forkedFrom: "https://github.com/upstream/repo" as string | null,
        contributors: [],
        socialLinks: [],
        versions: [],
        gallery: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };

      const server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => {
          const rawBody = Buffer.concat(chunks).toString("utf8");
          receivedRequests.push({
            method: req.method || "",
            url: req.url || "",
            contentType: req.headers["content-type"] || "",
            auth: req.headers["authorization"] || "",
            rawBody,
          });

          if (req.method === "POST" && req.url === "/api/v1/projects") {
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: storedProject }));
            return;
          }

          if (req.method === "PUT" && req.url === "/api/v1/projects/670fa123456789abcdef0001") {
            const payload = JSON.parse(rawBody) as Record<string, unknown>;
            if (payload.forkedFrom === "") storedProject.forkedFrom = null;
            if (payload.endDate === "") storedProject.endDate = null;
            if (payload.host === "self") {
              storedProject.host = "self";
              storedProject.hostedBy = [];
            }
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: storedProject }));
            return;
          }

          if (req.method === "GET" && req.url === "/api/v1/admin/projects") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, count: 1, data: [storedProject] }));
            return;
          }

          res.writeHead(404);
          res.end();
        });
      });

      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const addr = server.address();
      assert.ok(addr && typeof addr === "object");
      process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${addr.port}`;

      try {
        // 1. Real multipart createProject over TCP
        await createProject(
          {
            title: "Loopback Project",
            category: "systems",
            description: "Contains, commas, and: colons",
            host: "people",
            hostedBy: ["670fa123456789abcdef0099"],
            tags: ["ts", "3d"],
          },
          { image: new Blob(["fake-png"], { type: "image/png" }) }
        );

        assert.match(receivedRequests[0].contentType, /^multipart\/form-data; boundary=/);
        assert.strictEqual(receivedRequests[0].auth, "Bearer mock-backend-secret");
        assert.match(receivedRequests[0].rawBody, /\["ts","3d"\]/);
        assert.match(receivedRequests[0].rawBody, /\["670fa123456789abcdef0099"\]/);
        assert.match(receivedRequests[0].rawBody, /Contains, commas, and: colons/);

        // 2. Real PUT clearing optional fields & switching host to self
        await updateProject("670fa123456789abcdef0001", {
          host: "self",
          forkedFrom: "",
          endDate: "",
        });

        // 3. Reload authoritative data via getAdminProjects and verify state
        const reloaded = await getAdminProjects();
        assert.strictEqual(reloaded.data[0].host, "self");
        assert.deepStrictEqual(reloaded.data[0].hostedBy, []);
        assert.strictEqual(reloaded.data[0].forkedFrom, null);
        assert.strictEqual(reloaded.data[0].endDate, null);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });
});
