import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import React from "react";
import { renderToString } from "react-dom/server";
import { Person, Project, Skill } from "@/lib/api/types";
import { createPerson } from "@/lib/api/peopleService";
import { createProject, getAdminProjects } from "@/lib/api/projectService";
import DeleteConfirmModal from "@/app/admin/skills-achievements/components/DeleteConfirmModal";
import { PeoplePicker } from "@/app/admin/projects/components/PeoplePicker";
import { HostForkControls } from "@/app/admin/projects/components/HostForkControls";
import { ProjectMediaDropzone } from "@/app/admin/projects/components/ProjectMediaDropzone";
import { AddProjectForm } from "@/app/admin/projects/components/AddProjectForm";
import { ProjectCard } from "@/app/admin/projects/components/ProjectCard";
import { PastProjectsGrid } from "@/app/admin/projects/components/PastProjectsGrid";
import ProjectsAdminPage from "@/app/admin/projects/page";
import { validateProjectForm } from "@/app/admin/projects/utils";

const samplePeople: Person[] = [
  {
    _id: "670fa123456789abcdef0011",
    name: "Shinji Ikari",
    profilePicUrl: "https://cdn.example.com/shinji.png",
    profileLink: "https://github.com/shinji",
  },
  {
    _id: "670fa123456789abcdef0022",
    name: "Misato Katsuragi",
    profilePicUrl: "https://cdn.example.com/misato.png",
    profileLink: null,
  },
];

const sampleSkills: Skill[] = [
  { _id: "670fa123456789abcdef1001", name: "TypeScript", type: "language", weight: 5 },
  { _id: "670fa123456789abcdef1002", name: "Three.js", type: "framework", weight: 4 },
];

function makeSampleProject(overrides: Partial<Project> = {}): Project {
  return {
    _id: "670fa123456789abcdef2001",
    title: "EVA Core Telemetry",
    slug: "eva-core-telemetry",
    category: "systems",
    description: "Real-time synchronization console.",
    image: "https://res.cloudinary.com/demo/image/upload/v1/eva-cover.png",
    featured: true,
    tags: ["nextjs", "webgl"],
    skills: ["670fa123456789abcdef1001"],
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: null,
    status: "active",
    host: "self",
    hostedBy: [],
    forkedFrom: null,
    contributors: [],
    socialLinks: [],
    videoDemo: null,
    deployedLink: "https://telemetry.example.com",
    githubLink: "https://github.com/nerv/eva-core-telemetry",
    threeDModel: {
      fileUrl: "https://res.cloudinary.com/demo/raw/upload/v1700000000/model-asset",
      initialRotation: [0, 0, 0],
      enableExplodedView: true,
    },
    versions: [],
    gallery: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("Projects Admin Phase 2 UI & Integration", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_API_URL: "https://api.about.example.com",
      ADMIN_SECRET: "mock-backend-secret",
    };
    global.fetch = (async () =>
      new Response(JSON.stringify({ success: true, count: 0, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  describe("PeoplePicker Component", () => {
    test("renders selected contributors with resolved name, role input max 40 chars, and remove control", () => {
      const html = renderToString(
        React.createElement(PeoplePicker, {
          people: samplePeople,
          selectedContributors: [
            { contributor: samplePeople[0]._id, role: "Lead Pilot" },
            { contributor: "670fa123456789abcdef9999", role: "Guest" },
          ],
          onChange: () => {},
          onPersonCreated: () => {},
        })
      );

      assert.ok(html.includes("Shinji Ikari"));
      assert.ok(html.includes("Lead Pilot"));
      assert.ok(html.includes('maxLength="40"'));
      assert.ok(html.includes("670fa123456789abcdef9999"));
      assert.ok(html.includes("+ Add Contributor"));
    });
  });

  describe("HostForkControls Component", () => {
    test("renders Original active cleanly without host picker when host is self", () => {
      const html = renderToString(
        React.createElement(HostForkControls, {
          host: "self",
          hostedBy: [],
          forkedFrom: "",
          people: samplePeople,
          onHostChange: () => {},
          onHostedByChange: () => {},
          onForkedFromChange: () => {},
          onPersonCreated: () => {},
        })
      );

      assert.ok(html.includes("creator / Host :"));
      assert.ok(html.includes("+Add ppl data"));
      assert.ok(html.includes("Original"));
      assert.ok(html.includes("forked from:"));
      assert.ok(!html.includes('data-testid="hosted-by-picker"'));
    });

    test("renders host picker, selected hosts, and forkedFrom invalid notice when host is people", () => {
      const html = renderToString(
        React.createElement(HostForkControls, {
          host: "people",
          hostedBy: [samplePeople[1]._id],
          forkedFrom: "ftp://invalid-scheme",
          people: samplePeople,
          onHostChange: () => {},
          onHostedByChange: () => {},
          onForkedFromChange: () => {},
          onPersonCreated: () => {},
        })
      );

      assert.ok(html.includes('data-testid="hosted-by-picker"'));
      assert.ok(html.includes("Misato Katsuragi"));
      assert.ok(html.includes("Forked From URL must start with http:// or https://"));
    });
  });

  describe("ProjectMediaDropzone & AddProjectForm", () => {
    test("renders 4 colored tabs, Add Project form fields, live slug fallback, and avoids hardcoded samples", () => {
      const html = renderToString(
        React.createElement(AddProjectForm, {
          availableSkills: sampleSkills,
          availablePeople: samplePeople,
          existingCategories: ["systems", "tools"],
          onPersonCreated: () => {},
          onSuccess: async () => {},
          onErrorNotice: () => {},
          onSuccessNotice: () => {},
        })
      );

      assert.ok(html.includes("Add Project. . . ."));
      assert.ok(html.includes("[auto from title]"));
      assert.ok(html.includes("PLANNING"));
      assert.ok(html.includes("IN PROGRESS"));
      assert.ok(html.includes("ON HOLD"));
      assert.ok(html.includes("ACTIVE"));
      assert.ok(html.includes("INVISIBLE"));
      assert.ok(html.includes("ongoing"));
      assert.ok(html.includes("ADD PROJECT"));
      assert.ok(html.includes("Image *"));
      assert.ok(html.includes("Video"));
      assert.ok(html.includes("3d"));
      assert.ok(html.includes("Gallery"));
      assert.ok(!html.includes("#6D3DF2"));
      assert.ok(!html.includes("Project Name"));
      assert.ok(!html.includes("img1.jpg"));
      assert.ok(!html.includes("Past Experiences"));
    });

    test("renders gallery staging metadata controls on gallery tab", () => {
      const mockFile = new File(["img"], "shot.png", { type: "image/png" });
      const html = renderToString(
        React.createElement(ProjectMediaDropzone, {
          activeTab: "gallery",
          onTabChange: () => {},
          imageFile: null,
          videoFile: null,
          threeDFile: null,
          galleryFiles: [
            {
              id: "g-1",
              file: mockFile,
              previewUrl: "blob:mock-1",
              tags: ["hud", "ui"],
              caption: "HUD telemetry",
            },
          ],
          threeDConfig: { initialRotation: [0, 0, 0], enableExplodedView: false },
          onImageSelect: () => {},
          onVideoSelect: () => {},
          onThreeDSelect: () => {},
          onThreeDConfigChange: () => {},
          onGalleryAdd: () => {},
          onGalleryRemove: () => {},
          onGalleryMetaChange: () => {},
        })
      );

      assert.ok(html.includes("shot.png"));
      assert.ok(html.includes("hud"));
      assert.ok(html.includes("HUD telemetry"));
    });

    test("disables _blank opener for staged image/svg+xml files in ProjectMediaDropzone", () => {
      const svgFile = new File(["<svg onload=alert(1)></svg>"], "badge.svg", {
        type: "image/svg+xml",
      });
      const html = renderToString(
        React.createElement(ProjectMediaDropzone, {
          activeTab: "image",
          onTabChange: () => {},
          imageFile: svgFile,
          videoFile: null,
          threeDFile: null,
          galleryFiles: [],
          threeDConfig: { initialRotation: [0, 0, 0], enableExplodedView: false },
          onImageSelect: () => {},
          onVideoSelect: () => {},
          onThreeDSelect: () => {},
          onThreeDConfigChange: () => {},
          onGalleryAdd: () => {},
          onGalleryRemove: () => {},
          onGalleryMetaChange: () => {},
        })
      );

      assert.ok(html.includes("badge.svg"), "SVG filename/preview remains visible");
      assert.strictEqual(
        html.includes("Open staged asset preview in new tab"),
        false,
        "Must not render target=_blank blob opener for SVG files"
      );
    });

    test("validateProjectForm blocks missing cover image and missing host people", () => {
      const noImage = validateProjectForm({
        title: "Test Project",
        category: "tools",
        description: "Build tools",
        startDateInput: "01/01/2026",
        endDateInput: "",
        isOngoing: true,
        hasCoverImage: false,
        host: "self",
        hostedBy: [],
      });
      assert.equal(noImage.isValid, false);
      assert.equal(noImage.field, "image");

      const noHostPeople = validateProjectForm({
        title: "Test Project",
        category: "tools",
        description: "Build tools",
        startDateInput: "01/01/2026",
        endDateInput: "",
        isOngoing: true,
        hasCoverImage: true,
        host: "people",
        hostedBy: [],
      });
      assert.equal(noHostPeople.isValid, false);
      assert.equal(noHostPeople.field, "hostedBy");
    });
  });

  describe("ProjectCard & PastProjectsGrid", () => {
    test("renders ACTIVE, featured, green 3D badge without .glb suffix, UTC dates, GH & deployed links", () => {
      const project = makeSampleProject();
      const html = renderToString(
        React.createElement(ProjectCard, {
          project,
          onEdit: () => {},
          onDelete: () => {},
        })
      );

      assert.ok(html.includes("EVA Core Telemetry"));
      assert.ok(html.includes("systems · nextjs · webgl"));
      assert.ok(html.includes("ACTIVE"));
      assert.ok(html.includes("★ featured"));
      assert.ok(html.includes(">3D<"));
      assert.ok(html.includes("01/01/2026 - ongoing"));
      assert.ok(html.includes("https://github.com/nerv/eva-core-telemetry"));
      assert.ok(html.includes("https://telemetry.example.com"));
      assert.ok(html.includes("EDIT"));
      assert.ok(html.includes("DEL"));
    });

    test("renders INVISIBLE dashed variant, PLANNING badge, and omits invalid/missing links", () => {
      const invisibleProject = makeSampleProject({
        _id: "p-inv",
        slug: "hidden-proto",
        title: "Hidden Proto",
        status: "invisible",
        featured: false,
        threeDModel: undefined,
        githubLink: null,
        deployedLink: null,
        endDate: "2026-02-02T00:00:00.000Z",
      });
      const planningProject = makeSampleProject({
        _id: "p-plan",
        slug: "next-plan",
        status: "planning",
        featured: false,
      });

      const invisibleHtml = renderToString(
        React.createElement(ProjectCard, {
          project: invisibleProject,
          onEdit: () => {},
          onDelete: () => {},
        })
      );
      assert.ok(invisibleHtml.includes("INVISIBLE"));
      assert.ok(invisibleHtml.includes("border-dashed"));
      assert.ok(invisibleHtml.includes("01/01/2026 - 02/02/2026"));
      assert.ok(!invisibleHtml.includes(">3D<"));
      assert.ok(!invisibleHtml.includes("GitHub repository"));

      const planningHtml = renderToString(
        React.createElement(ProjectCard, {
          project: planningProject,
          onEdit: () => {},
          onDelete: () => {},
        })
      );
      assert.ok(planningHtml.includes("PLANNING"));
    });

    test("PastProjectsGrid renders AsciiSkeleton on loading, retry on error, empty state, and ProjectsAdminPage cleanly", () => {
      const loadingHtml = renderToString(
        React.createElement(PastProjectsGrid, {
          projects: [],
          loading: true,
          error: null,
          onRetry: () => {},
          onEdit: () => {},
          onDelete: () => {},
        })
      );
      assert.ok(loadingHtml.includes("Past Projects"));
      assert.ok(loadingHtml.includes('data-testid="projects-loading-skeleton"'));

      const errorHtml = renderToString(
        React.createElement(PastProjectsGrid, {
          projects: [],
          loading: false,
          error: "Gateway timeout",
          onRetry: () => {},
          onEdit: () => {},
          onDelete: () => {},
        })
      );
      assert.ok(errorHtml.includes("Gateway timeout"));
      assert.ok(errorHtml.includes("[RETRY CONNECTION]"));

      const pageHtml = renderToString(React.createElement(ProjectsAdminPage));
      assert.ok(pageHtml.includes("Add Project. . . ."));
      assert.ok(pageHtml.includes("Past Projects"));
    });

    test("DeleteConfirmModal supports project itemType with Cloudinary asset retention note", () => {
      const html = renderToString(
        React.createElement(DeleteConfirmModal, {
          isOpen: true,
          itemType: "project",
          itemName: "EVA Core Telemetry",
          onConfirm: () => {},
          onCancel: () => {},
        })
      );
      assert.ok(html.includes("EVA Core Telemetry"));
      assert.ok(html.includes("Uploaded assets in Cloudinary are retained."));
    });
  });

  describe("Real HTTP Loopback Integration (FormData + Admin Listing Reload)", () => {
    test("createPerson, createProject, and getAdminProjects round-trip against live local HTTP server", async () => {
      const captured: Array<{
        method?: string;
        url?: string;
        contentType?: string;
        bodyText: string;
      }> = [];
      const dbProjects: Project[] = [];

      const server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => {
          const bodyText = Buffer.concat(chunks).toString("utf8");
          captured.push({
            method: req.method,
            url: req.url,
            contentType: req.headers["content-type"],
            bodyText,
          });

          if (req.method === "POST" && req.url === "/api/v1/people") {
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                success: true,
                data: {
                  _id: "670fa123456789abcdef3333",
                  name: "Rei Ayanami",
                  profilePicUrl: "https://cdn.example.com/rei.png",
                  profileLink: null,
                },
              })
            );
            return;
          }

          if (req.method === "POST" && req.url === "/api/v1/projects") {
            const created = makeSampleProject({
              _id: "670fa123456789abcdef4444",
              title: "Unit 00 Diagnostics",
              slug: "unit-00-diagnostics",
              status: "invisible",
              host: "self",
              hostedBy: [],
            });
            dbProjects.push(created);
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: created }));
            return;
          }

          if (req.method === "GET" && req.url === "/api/v1/admin/projects") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                success: true,
                count: dbProjects.length,
                data: dbProjects,
              })
            );
            return;
          }

          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: false, message: "Not found" }));
        });
      });

      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const address = server.address();
      assert.ok(address && typeof address === "object");

      const prevEnvUrl = process.env.NEXT_PUBLIC_API_URL;
      process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${address.port}`;
      global.fetch = originalFetch;

      try {
        const avatarFile = new File(["avatar"], "rei.png", { type: "image/png" });
        const personRes = await createPerson(
          { name: "Rei Ayanami" },
          { profilePicUrl: avatarFile },
          { adminToken: "test-secret" }
        );
        assert.equal(personRes.data?.name, "Rei Ayanami");

        const coverFile = new File(["cover"], "cover.png", { type: "image/png" });
        const galleryFile = new File(["shot"], "shot1.png", { type: "image/png" });
        await createProject(
          {
            title: "Unit 00 Diagnostics",
            category: "tools",
            description: "Sync utility",
            status: "invisible",
            startDate: "2026-01-01T00:00:00.000Z",
            host: "self",
            hostedBy: ["should-be-stripped"],
            contributors: [{ contributor: personRes.data!._id, role: "Tester" }],
            galleryMeta: [{ tags: ["hud"], caption: "Overview" }],
          },
          {
            image: coverFile,
            galleryImages: [galleryFile],
          },
          { adminToken: "test-secret" }
        );

        const listRes = await getAdminProjects(undefined, {
          adminToken: "test-secret",
        });
        assert.equal(listRes.data.length, 1);
        assert.equal(listRes.data[0].status, "invisible");

        const projectPost = captured.find(
          (entry) => entry.method === "POST" && entry.url === "/api/v1/projects"
        );
        assert.ok(projectPost?.contentType?.includes("multipart/form-data"));
        assert.ok(!projectPost?.bodyText.includes("should-be-stripped"));
        assert.ok(projectPost?.bodyText.includes('[{"tags":["hud"],"caption":"Overview"}]'));
      } finally {
        process.env.NEXT_PUBLIC_API_URL = prevEnvUrl;
        await new Promise<void>((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve()))
        );
      }
    });
  });
});
