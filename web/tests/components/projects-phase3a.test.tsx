import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import React from "react";
import { renderToString } from "react-dom/server";
import { Person, Project, ProjectVersion, Skill } from "@/lib/api/types";
import {
  appendProjectVersion,
  deleteProjectVersion,
  updateProject,
  updateProjectVersion,
} from "@/lib/api/projectService";
import { HeaderTitle } from "@/components/admin/HeaderTitle";
import { ProjectMediaDropzone } from "@/app/admin/projects/components/ProjectMediaDropzone";
import { EditProjectDrawer } from "@/app/admin/projects/components/EditProjectDrawer";
import { EditVersionSubView } from "@/app/admin/projects/components/EditVersionSubView";
import { VersionRowsList } from "@/app/admin/projects/components/VersionRowsList";
import {
  buildThreeDModelUpdatePayload,
  collectCloudinarySizeWarnings,
  formatChangelogLines,
  formatDateForInput,
  formatFileSize,
  formatUploadErrorMessage,
  parseChangelogLines,
  validateSocialLinks,
  validateVersionForm,
} from "@/app/admin/projects/utils";

const samplePeople: Person[] = [
  {
    _id: "670fa123456789abcdef0011",
    name: "Asuka Langley",
    profilePicUrl: "https://cdn.example.com/asuka.png",
    profileLink: "https://github.com/asuka",
  },
];

const sampleSkills: Skill[] = [
  { _id: "670fa123456789abcdef1001", name: "Rust", type: "language", weight: 5 },
];

const version10: ProjectVersion = {
  _id: "670fa123456789abcdef3001",
  versionTag: "1.0",
  changelog: ["Initial public launch", "Telemetry calibration"],
  image: "https://cdn.example.com/v1.png",
  videoDemo: null,
  threeDFileUrl: "https://res.cloudinary.com/demo/raw/upload/v1/v1-mesh",
  isLatest: true,
  gallery: [],
  status: "active",
  startDate: "2026-01-01T00:00:00.000Z",
  endDate: "2026-02-02T00:00:00.000Z",
  deployedLink: "https://v1.example.com",
  githubLink: "https://github.com/nerv/proj/tree/v1.0",
  contributors: [
    {
      _id: samplePeople[0]._id,
      name: samplePeople[0].name,
      profilePicUrl: samplePeople[0].profilePicUrl,
      profileLink: samplePeople[0].profileLink ?? null,
      role: "Architect",
    },
  ],
  socialLinks: [{ platform: "docs", url: "https://docs.example.com" }],
};

const version11: ProjectVersion = {
  _id: "670fa123456789abcdef3002",
  versionTag: "1.1",
  changelog: ["Patch release"],
  image: null,
  videoDemo: null,
  threeDFileUrl: null,
  isLatest: false,
  gallery: [],
  status: null,
  startDate: null,
  endDate: null,
  deployedLink: null,
  githubLink: null,
  contributors: [],
  socialLinks: [],
};

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    _id: "670fa123456789abcdef2001",
    title: "MAGI Interface",
    slug: "magi-interface",
    category: "systems",
    description: "Distributed arbitration dashboard.",
    image: "https://cdn.example.com/magi-cover.png",
    featured: true,
    tags: ["telemetry", "sync"],
    skills: ["670fa123456789abcdef1001"],
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: null,
    status: "active",
    host: "self",
    hostedBy: [],
    forkedFrom: null,
    contributors: [
      {
        _id: samplePeople[0]._id,
        name: samplePeople[0].name,
        profilePicUrl: samplePeople[0].profilePicUrl,
        profileLink: samplePeople[0].profileLink ?? null,
        role: "Maintainer",
      },
    ],
    socialLinks: [{ platform: "x", url: "https://x.com/nerv" }],
    videoDemo: "https://cdn.example.com/demo.mp4",
    deployedLink: "https://magi.example.com",
    githubLink: "https://github.com/nerv/magi",
    threeDModel: {
      fileUrl: "https://res.cloudinary.com/demo/raw/upload/v1/magi-mesh",
      initialRotation: [0, 0.5, 0],
      enableExplodedView: true,
    },
    versions: [version10, version11],
    gallery: [
      {
        _id: "670fa123456789abcdef4001",
        url: "https://cdn.example.com/g1.png",
        tags: ["ui"],
        caption: "Terminal console",
      },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("Projects Admin Phase 3a (EditProjectDrawer & EditVersionSubView)", () => {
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

  describe("Version Utilities & Validators", () => {
    test("parseChangelogLines and formatChangelogLines round-trip cleanly", () => {
      const parsed = parseChangelogLines("  First change \n\n  Second change  \n");
      assert.deepEqual(parsed, ["First change", "Second change"]);
      assert.equal(formatChangelogLines(parsed), "First change\nSecond change");
      assert.equal(formatChangelogLines(null), "");
    });

    test("formatDateForInput returns UTC dd/mm/yyyy or blank on null", () => {
      assert.equal(formatDateForInput("2026-02-02T00:00:00.000Z"), "02/02/2026");
      assert.equal(formatDateForInput(null), "");
    });

    test("validateVersionForm validates versionTag, nullable dates, date order, and URLs", () => {
      const missingTag = validateVersionForm({
        versionTag: "   ",
        startDateInput: "",
        endDateInput: "",
        isOngoing: true,
      });
      assert.equal(missingTag.isValid, false);
      assert.equal(missingTag.field, "versionTag");

      const nullableDates = validateVersionForm({
        versionTag: "1.0",
        startDateInput: "",
        endDateInput: "",
        isOngoing: false,
      });
      assert.equal(nullableDates.isValid, true);
      assert.equal(nullableDates.startDateIso, null);
      assert.equal(nullableDates.endDateIso, null);

      const reversedDates = validateVersionForm({
        versionTag: "1.0",
        startDateInput: "10/02/2026",
        endDateInput: "01/02/2026",
        isOngoing: false,
      });
      assert.equal(reversedDates.isValid, false);
      assert.equal(reversedDates.field, "endDate");
    });

    test("validateSocialLinks rejects incomplete row or non-http URL", () => {
      const bad = validateSocialLinks([{ platform: "docs", url: "ftp://bad" }]);
      assert.equal(bad.isValid, false);
      const ok = validateSocialLinks([
        { platform: "", url: "" },
        { platform: "docs", url: "https://docs.example.com" },
      ]);
      assert.equal(ok.isValid, true);
      assert.equal(ok.links.length, 1);
    });

    test("HeaderTitle stays h-16 shrink-0 so SideDrawer top-16 aligns flush without top clipping", () => {
      const html = renderToString(
        React.createElement(HeaderTitle, {
          breadcrumbs: ["Dashboard", "Projects"],
        })
      );
      assert.ok(html.includes("h-16 shrink-0"));
    });

    test("size utilities format bytes cleanly, warn on >10MB image/glb files, and translate Cloudinary rejections", () => {
      assert.equal(formatFileSize(28584128), "27.3 MB");

      const bigGlb = { name: "macroboard.glb", size: 28584128 } as File;
      const warnings = collectCloudinarySizeWarnings({ threeDFile: bigGlb });
      assert.equal(warnings.length, 1);
      assert.ok(warnings[0].includes("27.3 MB"));
      assert.ok(warnings[0].includes("10.0 MB"));

      const dropzoneHtml = renderToString(
        React.createElement(ProjectMediaDropzone, {
          activeTab: "3d",
          onTabChange: () => {},
          imageFile: null,
          videoFile: null,
          threeDFile: bigGlb,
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
      assert.ok(dropzoneHtml.includes('data-testid="cloudinary-size-warning"'));
      assert.ok(dropzoneHtml.includes("macroboard.glb (27.3 MB)"));

      const cloudinaryMsg = "File size too large. Got 28584128. Maximum is 10485760.";
      assert.equal(formatUploadErrorMessage(cloudinaryMsg), cloudinaryMsg);

      const multerMsg = "File exceeds configured CL_MAX_SIZE limit of 10MB";
      assert.equal(formatUploadErrorMessage(multerMsg), multerMsg);
    });
  });

  describe("EditProjectDrawer & Base View", () => {
    test("renders Edit Project (slug), locked slug badge, Preview/Upload pane, versions list, and no sample placeholders", () => {
      const project = makeProject();
      const html = renderToString(
        React.createElement(EditProjectDrawer, {
          project,
          availableSkills: sampleSkills,
          availablePeople: samplePeople,
          existingCategories: ["systems", "tools"],
          onPersonCreated: () => {},
          onClose: () => {},
          onProjectUpdated: async () => {},
          onNotice: () => {},
        })
      );

      assert.ok(html.includes("Edit Project (magi-interface). . . ."));
      assert.ok(html.includes("[locked after create]"));
      assert.ok(html.includes("MAGI Interface"));
      assert.ok(html.includes("Preview"));
      assert.ok(html.includes("Upload"));
      assert.ok(html.includes("Save"));
      assert.ok(html.includes("Ver 1.0"));
      assert.ok(html.includes("Ver 1.1"));
      assert.ok(html.includes("— ~ —"));
      assert.ok(html.includes("latest"));
      assert.ok(html.includes("+ Add Version"));
      assert.ok(!html.includes("#6D3DF2"));
      assert.ok(!html.includes("Project Name"));
      assert.ok(!html.includes("img1.jpg"));
      assert.ok(!html.includes("Date.start"));
    });
  });

  describe("EditVersionSubView & VersionRowsList", () => {
    test("renders Edit Project (slug) ver tag, omits featured checkbox, shows latest toggle and Ver Base row", () => {
      const project = makeProject();
      const html = renderToString(
        React.createElement(EditVersionSubView, {
          project,
          version: version10,
          availablePeople: samplePeople,
          onPersonCreated: () => {},
          onSelectBaseProject: () => {},
          onSelectSiblingVersion: () => {},
          onDeleteVersion: () => {},
          onSaved: async () => {},
          onDirtyChange: () => {},
          onNotice: () => {},
        })
      );

      assert.ok(html.includes("Edit Project (magi-interface) 1.0. . . ."));
      assert.ok(html.includes("version Tag :"));
      assert.ok(html.includes("change log :"));
      assert.ok(html.includes("Initial public launch"));
      assert.ok(html.includes("latest"));
      assert.ok(html.includes("Ver Base"));
      assert.ok(html.includes("01/01/2026 ~ ongoing"));
      assert.ok(html.includes("Ver 1.1"));
      // Backend contract: versions have NO featured field
      assert.ok(!html.includes(">featured<"));
      // Excluded non-design fields must be absent
      assert.ok(!html.includes("releaseDate"));
      assert.ok(!html.includes("demoUrl"));
    });

    test("renders creating new version mode and VersionRowsList preserves Ver Base without delete button", () => {
      const project = makeProject();
      const createHtml = renderToString(
        React.createElement(EditVersionSubView, {
          project,
          version: null,
          availablePeople: samplePeople,
          onPersonCreated: () => {},
          onSelectBaseProject: () => {},
          onSelectSiblingVersion: () => {},
          onDeleteVersion: () => {},
          onSaved: async () => {},
          onDirtyChange: () => {},
          onNotice: () => {},
        })
      );
      assert.ok(createHtml.includes("Edit Project (magi-interface) new-version. . . ."));
      assert.ok(createHtml.includes("Ver Base"));

      const rowsHtml = renderToString(
        React.createElement(VersionRowsList, {
          project,
          includeBaseRow: true,
          excludeVersionId: version10._id,
          onSelectBase: () => {},
          onSelectVersion: () => {},
          onDeleteVersion: () => {},
        })
      );
      assert.ok(rowsHtml.includes('data-testid="version-row-base"'));
      assert.ok(!rowsHtml.includes("Delete version Base"));
      assert.ok(!rowsHtml.includes("Ver 1.0"));
      assert.ok(rowsHtml.includes("Ver 1.1"));
    });
  });

  describe("Real HTTP Loopback Integration (Project PUT + Version POST/PUT/DELETE)", () => {
    test("verifies PUT project clearing/boundary rules and version POST/PUT/DELETE payloads", async () => {
      const requests: Array<{
        method?: string;
        url?: string;
        contentType?: string;
        bodyText: string;
      }> = [];
      let currentProject = makeProject();

      const server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (c: Buffer) => chunks.push(c));
        req.on("end", () => {
          const bodyText = Buffer.concat(chunks).toString("utf8");
          requests.push({
            method: req.method,
            url: req.url,
            contentType: req.headers["content-type"],
            bodyText,
          });

          if (req.method === "PUT" && req.url === `/api/v1/projects/${currentProject._id}`) {
            currentProject = {
              ...currentProject,
              endDate: null,
              githubLink: "",
              forkedFrom: null,
            };
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: currentProject }));
            return;
          }

          if (
            req.method === "POST" &&
            req.url === `/api/v1/projects/${currentProject.slug}/versions`
          ) {
            const added: ProjectVersion = {
              ...version11,
              _id: "670fa123456789abcdef3099",
              versionTag: "2.0",
              isLatest: true,
              changelog: ["Major release", "New API"],
            };
            currentProject = {
              ...currentProject,
              versions: [
                ...currentProject.versions.map((v) => ({ ...v, isLatest: false })),
                added,
              ],
            };
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: currentProject }));
            return;
          }

          if (
            req.method === "PUT" &&
            req.url ===
              `/api/v1/projects/${currentProject.slug}/versions/${version10._id}`
          ) {
            currentProject = {
              ...currentProject,
              versions: currentProject.versions.map((v) =>
                v._id === version10._id ? { ...v, isLatest: false, endDate: null } : v
              ),
            };
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: currentProject }));
            return;
          }

          if (
            req.method === "DELETE" &&
            req.url ===
              `/api/v1/projects/${currentProject.slug}/versions/${version11._id}`
          ) {
            currentProject = {
              ...currentProject,
              versions: currentProject.versions.filter((v) => v._id !== version11._id),
            };
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, data: currentProject }));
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

      try {
        // 1. Project PUT preserves threeDModel.fileUrl, strips hostedBy on self, sends endDate: ""
        const threeD = buildThreeDModelUpdatePayload(currentProject.threeDModel?.fileUrl, {
          initialRotation: [0.25, 0.5, 0],
          enableExplodedView: true,
        });
        await updateProject(
          currentProject._id,
          {
            title: "MAGI Interface",
            endDate: "",
            host: "self",
            hostedBy: ["should-be-stripped"],
            forkedFrom: null,
            githubLink: "",
            threeDModel: threeD,
            // Deliberately test boundary: service strips versions/gallery
            ...({ versions: ["bad"], gallery: ["bad"] } as Record<string, unknown>),
          },
          undefined,
          { adminToken: "test-secret" }
        );

        const putProj = requests.find(
          (r) => r.method === "PUT" && r.url === `/api/v1/projects/${currentProject._id}`
        );
        assert.ok(putProj);
        const putBody = JSON.parse(putProj.bodyText);
        assert.equal(putBody.endDate, "");
        assert.equal(putBody.hostedBy, undefined);
        assert.equal(putBody.versions, undefined);
        assert.equal(putBody.gallery, undefined);
        assert.equal(
          putBody.threeDModel.fileUrl,
          "https://res.cloudinary.com/demo/raw/upload/v1/magi-mesh"
        );

        // 2. Append version POST with FormData + changelog JSON + galleryImages/galleryMeta
        const imgFile = new File(["img"], "v2.png", { type: "image/png" });
        const gFile = new File(["gal"], "gal.png", { type: "image/png" });
        const postVerRes = await appendProjectVersion(
          currentProject.slug,
          {
            versionTag: "2.0",
            changelog: ["Major release", "New API"],
            isLatest: true,
            galleryMeta: [{ tags: ["release"], caption: "Launch screen" }],
          },
          { image: imgFile, galleryImages: [gFile] },
          { adminToken: "test-secret" }
        );
        assert.equal(postVerRes.data?.versions.some((v) => v.versionTag === "2.0"), true);

        const postVerReq = requests.find((r) => r.method === "POST");
        assert.ok(postVerReq?.contentType?.includes("multipart/form-data"));
        assert.ok(postVerReq?.bodyText.includes('["Major release","New API"]'));
        assert.ok(postVerReq?.bodyText.includes('name="galleryImages"'));

        // 3. Update version PUT never attaches galleryImages and accepts isLatest: false
        await updateProjectVersion(
          currentProject.slug,
          version10._id!,
          {
            versionTag: "1.0",
            isLatest: false,
            endDate: "",
            changelog: ["Edited line"],
          },
          { image: new File(["cover"], "v1-new.png", { type: "image/png" }) },
          { adminToken: "test-secret" }
        );

        const putVerReq = requests.find(
          (r) =>
            r.method === "PUT" &&
            r.url === `/api/v1/projects/${currentProject.slug}/versions/${version10._id}`
        );
        assert.ok(putVerReq?.contentType?.includes("multipart/form-data"));
        assert.ok(!putVerReq?.bodyText.includes("galleryImages"));

        // 4. Delete version DELETE
        const delRes = await deleteProjectVersion(
          currentProject.slug,
          version11._id!,
          { adminToken: "test-secret" }
        );
        assert.equal(
          delRes.data?.versions.some((v) => v._id === version11._id),
          false
        );
      } finally {
        await new Promise<void>((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve()))
        );
      }
    });
  });
});
