import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  deriveProjectSlug,
  deriveFilenameFromUrl,
  formatProjectDate,
  formatProjectDateRange,
  getProjectStatusMeta,
  normalizeGalleryTag,
  validateGalleryTags,
  validateGalleryCaption,
  validateProject3DFile,
  validateGalleryBatch,
  validateProjectForm,
  extractUniqueCategories,
  hasProject3DModel,
  isSafePreviewOrLinkUrl,
  isSvgFile,
  buildThreeDModelUpdatePayload,
  parseDateInput,
  MAX_FILE_SIZE_BYTES,
} from "@/app/admin/projects/utils";
import { Project } from "@/lib/api/types";

describe("Projects Admin Utilities (UTC Dates, Slug, Validation)", () => {
  test("deriveProjectSlug matches backend projectController derivation", () => {
    assert.strictEqual(deriveProjectSlug("  Cyberbee's 3D Portfolio!  "), "cyberbee-s-3d-portfolio");
    assert.strictEqual(deriveProjectSlug("MAGI_System v2.0"), "magi-system-v2-0");
    assert.strictEqual(deriveProjectSlug("---Hello---World---"), "hello-world");
    assert.strictEqual(deriveProjectSlug("!!!"), "");
  });

  test("UTC date formatting and parsing stay invariant across timezones (including TZ=America/Los_Angeles)", () => {
    assert.strictEqual(formatProjectDate("2026-01-01T00:00:00.000Z"), "01/01/2026");
    assert.strictEqual(formatProjectDate(null, "—"), "—");
    assert.strictEqual(
      formatProjectDateRange("2026-01-01T00:00:00.000Z", null),
      "01/01/2026 - ongoing"
    );
    assert.strictEqual(
      formatProjectDateRange("2025-11-12T00:00:00.000Z", "2026-02-02T00:00:00.000Z"),
      "12/11/2025 - 02/02/2026"
    );
    assert.strictEqual(
      formatProjectDateRange(null, null, { emptyLabel: "—", ongoingLabel: "—", separator: " ~ " }),
      "— ~ —"
    );

    const parsed = parseDateInput("01/01/2026");
    assert.strictEqual(parsed.isValid, true);
    assert.strictEqual(parsed.isoString, "2026-01-01T00:00:00.000Z");
  });

  test("getProjectStatusMeta maps all 5 backend enums including invisible and planning", () => {
    assert.strictEqual(getProjectStatusMeta("active").label, "ACTIVE");
    assert.strictEqual(getProjectStatusMeta("work_in_progress").label, "IN PROGRESS");
    assert.strictEqual(getProjectStatusMeta("delay_hold").label, "ON HOLD");
    assert.strictEqual(getProjectStatusMeta("invisible").label, "INVISIBLE");
    assert.strictEqual(getProjectStatusMeta("planning").label, "PLANNING");
  });

  test("gallery tag normalization, 8-tag limit, 24-char regex, and 200-char caption validation", () => {
    assert.strictEqual(normalizeGalleryTag("  Dark   UI  "), "dark-ui");

    const ok = validateGalleryTags(["  Hero Banner ", "c++", "hero banner"]);
    assert.strictEqual(ok.valid, true);
    assert.deepStrictEqual(ok.tags, ["hero-banner", "c++"]);

    const tooMany = validateGalleryTags(["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9"]);
    assert.strictEqual(tooMany.valid, false);

    const tooLong = validateGalleryTags(["a".repeat(25)]);
    assert.strictEqual(tooLong.valid, false);

    const badChar = validateGalleryTags(["bad,tag"]);
    assert.strictEqual(badChar.valid, false);

    assert.strictEqual(validateGalleryCaption("a".repeat(200)).valid, true);
    assert.strictEqual(validateGalleryCaption("a".repeat(201)).valid, false);
  });

  test("3D model upload accepts .glb only and rejects .gltf or >100MB", () => {
    const validGlb = new File(["glb"], "keyboard.glb", { type: "model/gltf-binary" });
    assert.strictEqual(validateProject3DFile(validGlb), null);

    const gltf = new File(["gltf"], "keyboard.gltf", { type: "model/gltf+json" });
    assert.ok(validateProject3DFile(gltf));

    const oversized = { name: "huge.glb", size: MAX_FILE_SIZE_BYTES + 1 } as File;
    assert.ok(validateProject3DFile(oversized));
  });

  test("validateGalleryBatch enforces 10-file batch limit and 30-item gallery cap", () => {
    const files11 = Array.from({ length: 11 }, (_, i) => new File(["x"], `img${i}.png`, { type: "image/png" }));
    assert.ok(validateGalleryBatch(files11, 0));

    const files5 = files11.slice(0, 5);
    assert.ok(validateGalleryBatch(files5, 26), "26 + 5 = 31 must exceed 30 cap");
    assert.strictEqual(validateGalleryBatch(files5, 25), null, "25 + 5 = 30 must pass");
  });

  test("validateProjectForm blocks missing cover image, empty hostedBy when host=people, and invalid URLs", () => {
    const missingImg = validateProjectForm({
      title: "Test",
      category: "web",
      description: "Desc",
      startDateInput: "01/01/2026",
      endDateInput: "",
      isOngoing: true,
      hasCoverImage: false,
      host: "self",
      hostedBy: [],
    });
    assert.strictEqual(missingImg.isValid, false);
    assert.strictEqual(missingImg.field, "image");

    const missingHostPeople = validateProjectForm({
      title: "Test",
      category: "web",
      description: "Desc",
      startDateInput: "01/01/2026",
      endDateInput: "",
      isOngoing: true,
      hasCoverImage: true,
      host: "people",
      hostedBy: [],
    });
    assert.strictEqual(missingHostPeople.isValid, false);
    assert.strictEqual(missingHostPeople.field, "hostedBy");

    const badFork = validateProjectForm({
      title: "Test",
      category: "web",
      description: "Desc",
      startDateInput: "01/01/2026",
      endDateInput: "",
      isOngoing: true,
      hasCoverImage: true,
      host: "self",
      hostedBy: [],
      forkedFrom: "javascript:alert(1)",
    });
    assert.strictEqual(badFork.isValid, false);
    assert.strictEqual(badFork.field, "forkedFrom");
  });

  test("deriveFilenameFromUrl and hasProject3DModel handle extensionless Cloudinary raw URLs", () => {
    assert.strictEqual(
      deriveFilenameFromUrl("https://res.cloudinary.com/demo/raw/upload/v1/portfolio/projects/eva/models/eva_173000_abc"),
      "eva_173000_abc"
    );

    const proj = {
      threeDModel: {
        fileUrl: "https://res.cloudinary.com/demo/raw/upload/portfolio/projects/eva/models/eva_1",
        enableExplodedView: false,
      },
    } as Project;
    assert.strictEqual(hasProject3DModel(proj), true);
    assert.strictEqual(hasProject3DModel({} as Project), false);
    assert.deepStrictEqual(
      extractUniqueCategories([{ category: "Web" } as Project, { category: "ai" } as Project, { category: "web" } as Project]),
      ["ai", "web"]
    );
  });

  test("buildThreeDModelUpdatePayload preserves existing fileUrl alongside radians rotation and exploded flag", () => {
    assert.strictEqual(
      buildThreeDModelUpdatePayload(null, {
        initialRotation: [0, 1.57, 0],
        enableExplodedView: true,
      }),
      undefined
    );

    assert.deepStrictEqual(
      buildThreeDModelUpdatePayload(" https://res.cloudinary.com/demo/raw/upload/model_1 ", {
        initialRotation: [0.25, 1.57, 0],
        enableExplodedView: true,
      }),
      {
        fileUrl: "https://res.cloudinary.com/demo/raw/upload/model_1",
        initialRotation: [0.25, 1.57, 0],
        enableExplodedView: true,
      }
    );
  });

  test("isSafePreviewOrLinkUrl allows only http, https, and blob schemes", () => {
    assert.strictEqual(isSafePreviewOrLinkUrl("https://res.cloudinary.com/demo/img.png"), true);
    assert.strictEqual(isSafePreviewOrLinkUrl("http://localhost:3000/img.png"), true);
    assert.strictEqual(isSafePreviewOrLinkUrl("blob:http://localhost:3000/abc-123"), true);
    assert.strictEqual(isSafePreviewOrLinkUrl("javascript:alert(1)"), false);
    assert.strictEqual(isSafePreviewOrLinkUrl("data:image/svg+xml,<svg/>"), false);
    assert.strictEqual(isSafePreviewOrLinkUrl("vbscript:msgbox"), false);
    assert.strictEqual(isSafePreviewOrLinkUrl("//evil.com/x.png"), false);
    assert.strictEqual(isSafePreviewOrLinkUrl(""), false);
    assert.strictEqual(isSafePreviewOrLinkUrl(null), false);
  });

  test("isSvgFile detects image/svg+xml MIME type and .svg filenames", () => {
    assert.strictEqual(isSvgFile(new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })), true);
    assert.strictEqual(isSvgFile({ type: "", name: "vector.SVG" }), true);
    assert.strictEqual(isSvgFile(new File(["png"], "photo.png", { type: "image/png" })), false);
    assert.strictEqual(isSvgFile(null), false);
  });
});
