import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  createSocialLink,
  deleteAdminResume,
  deleteSocialLink,
  getAdminSocials,
  getConnect,
  updateSocialLink,
  uploadAdminResume,
} from "@/lib/api/connectService";
import { ApiClientError } from "@/lib/api/client";
import {
  buildCanonicalMailtoUrl,
  classifyConnectError,
  isValidSocialUrl,
  parseEmailSocialValue,
  RESUME_MAX_SIZE_BYTES,
  validateResumePdfFile,
  validateSocialLinkForm,
} from "@/app/admin/connect/utils";

describe("GET IN TOUCH / Connect API Service", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = "https://api.example.com";
    process.env.ADMIN_SECRET = "unit-test-secret";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  test("getConnect uses public GET /api/v1/connect with cache: no-store", async () => {
    let calledUrl = "";
    let calledMethod = "";
    let calledCache: RequestCache | undefined;
    let authHeader: string | null = null;

    global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calledUrl = String(input);
      calledMethod = init?.method ?? "";
      calledCache = init?.cache;
      const h = new Headers(init?.headers);
      authHeader = h.get("Authorization");
      return new Response(
        JSON.stringify({
          success: true,
          socials: [],
          resume: { url: null, fileName: "resume.pdf", updatedAt: null },
          data: {
            socials: [],
            resume: { url: null, fileName: "resume.pdf", updatedAt: null },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const res = await getConnect();
    assert.equal(calledUrl, "https://api.example.com/api/v1/connect");
    assert.equal(calledMethod, "GET");
    assert.equal(calledCache, "no-store");
    assert.equal(authHeader, null);
    assert.equal(res.resume.url, null);
  });

  test("social CRUD endpoints hit exact paths with PATCH, synced icon, and cache: no-store on list", async () => {
    const calls: Array<{ url: string; method: string; cache?: RequestCache; body?: string }> = [];

    global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: String(input),
        method: init?.method ?? "",
        cache: init?.cache,
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      return new Response(
        JSON.stringify({
          success: true,
          count: 1,
          data: {
            id: "s1",
            _id: "s1",
            label: "GitHub",
            url: "https://github.com/test",
            platform: "github",
            icon: "github",
            order: 1,
            visible: true,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    await getAdminSocials();
    await createSocialLink({
      label: "GitHub",
      url: "https://github.com/test",
      platform: "github",
      icon: "github",
      order: 1,
      visible: true,
    });
    await updateSocialLink("s1", { platform: "linkedin", icon: "linkedin", visible: false });
    await deleteSocialLink("s1");

    assert.equal(calls[0].url, "https://api.example.com/api/v1/admin/socials");
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].cache, "no-store");

    assert.equal(calls[1].url, "https://api.example.com/api/v1/admin/socials");
    assert.equal(calls[1].method, "POST");
    assert.deepEqual(JSON.parse(calls[1].body ?? "{}"), {
      label: "GitHub",
      url: "https://github.com/test",
      platform: "github",
      icon: "github",
      order: 1,
      visible: true,
    });

    assert.equal(calls[2].url, "https://api.example.com/api/v1/admin/socials/s1");
    assert.equal(calls[2].method, "PATCH");
    assert.deepEqual(JSON.parse(calls[2].body ?? "{}"), {
      platform: "linkedin",
      icon: "linkedin",
      visible: false,
    });

    assert.equal(calls[3].url, "https://api.example.com/api/v1/admin/socials/s1");
    assert.equal(calls[3].method, "DELETE");
  });

  test("uploadAdminResume sends FormData under 'resume' without manual Content-Type and deleteAdminResume hits DELETE", async () => {
    let uploadContentType: string | null = "unset";
    let uploadedFieldName: string | null = null;
    let deleteUrl = "";
    let deleteMethod = "";

    global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST") {
        const h = new Headers(init.headers);
        uploadContentType = h.get("Content-Type");
        if (init.body instanceof FormData) {
          const entry = init.body.get("resume");
          uploadedFieldName = entry instanceof File ? entry.name : null;
        }
        return new Response(
          JSON.stringify({
            success: true,
            message: "ok",
            url: "https://res.cloudinary.com/demo/raw/upload/resume_1",
            fileName: "cv.pdf",
            updatedAt: "2026-12-22T12:00:00.000Z",
            data: {
              url: "https://res.cloudinary.com/demo/raw/upload/resume_1",
              fileName: "cv.pdf",
              updatedAt: "2026-12-22T12:00:00.000Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      deleteUrl = url;
      deleteMethod = init?.method ?? "";
      return new Response(
        JSON.stringify({
          success: true,
          message: "removed",
          url: null,
          fileName: "resume.pdf",
          updatedAt: null,
          data: { url: null, fileName: "resume.pdf", updatedAt: null },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const pdf = new File(["%PDF-1.4 test"], "cv.pdf", { type: "application/pdf" });
    await uploadAdminResume(pdf);
    assert.equal(uploadContentType, null);
    assert.equal(uploadedFieldName, "cv.pdf");

    await deleteAdminResume();
    assert.equal(deleteUrl, "https://api.example.com/api/v1/admin/resume");
    assert.equal(deleteMethod, "DELETE");
  });
});

describe("Connect Validation & Error Classification Helpers", () => {
  test("isValidSocialUrl accepts http, https, valid mailto and rejects unsafe/long/malformed URLs", () => {
    assert.equal(isValidSocialUrl("https://github.com/cyberbee"), true);
    assert.equal(isValidSocialUrl("http://example.com"), true);
    assert.equal(isValidSocialUrl("mailto:pilot@example.com"), true);
    assert.equal(isValidSocialUrl("https:example.org"), false);
    assert.equal(isValidSocialUrl("http:example.org"), false);
    assert.equal(isValidSocialUrl("javascript:alert(1)"), false);
    assert.equal(isValidSocialUrl("data:text/html,hi"), false);
    assert.equal(isValidSocialUrl("mailto:not-an-email"), false);
    assert.equal(isValidSocialUrl("https://example.com/has space"), false);
    assert.equal(isValidSocialUrl(`https://example.com/${"a".repeat(500)}`), false);
    assert.equal(
      validateSocialLinkForm({
        label: "Missing Slashes",
        platform: "website",
        url: "https:example.org",
        order: "0",
        visible: true,
      }).invalidField,
      "url"
    );
    assert.equal(
      validateSocialLinkForm({
        label: "Non-email mailto",
        platform: "website",
        url: "mailto:pilot@example.com",
        order: "0",
        visible: true,
      }).invalidField,
      "url"
    );
  });

  test("email platform builds canonical mailto with optional subaddress, preserves dots, and clears with empty string", () => {
    const withTag = validateSocialLinkForm({
      label: "Mail",
      platform: "email",
      url: "",
      email: "cyb.shibrajdas@gmail.com",
      subaddress: "+approach",
      order: "1",
      visible: true,
    });
    assert.equal(withTag.isValid, true);
    assert.equal(withTag.normalized?.url, "mailto:cyb.shibrajdas+approach@gmail.com");
    assert.equal(withTag.normalized?.subaddress, "approach");

    const cleared = validateSocialLinkForm({
      label: "Mail",
      platform: "email",
      url: "",
      email: "mailto:cyb.shibrajdas@gmail.com",
      subaddress: "",
      order: "1",
      visible: true,
    });
    assert.equal(cleared.isValid, true);
    assert.equal(cleared.normalized?.url, "mailto:cyb.shibrajdas@gmail.com");
    assert.equal(cleared.normalized?.subaddress, "");

    assert.equal(
      buildCanonicalMailtoUrl("cyb.shibrajdas@gmail.com", "bad tag").invalidField,
      "subaddress"
    );
    assert.equal(
      buildCanonicalMailtoUrl("cyb.shibrajdas@gmail.com", "bad@tag").invalidField,
      "subaddress"
    );
    assert.equal(
      buildCanonicalMailtoUrl("cyb.shibrajdas@gmail.com", "a+b").invalidField,
      "subaddress"
    );
    assert.equal(
      buildCanonicalMailtoUrl("cyb.shibrajdas@gmail.com", "x".repeat(65)).invalidField,
      "subaddress"
    );

    assert.deepEqual(
      parseEmailSocialValue("mailto:cyb.shibrajdas+approach@gmail.com"),
      { email: "cyb.shibrajdas@gmail.com", subaddress: "approach" }
    );
    assert.deepEqual(
      parseEmailSocialValue("mailto:cyb.shibrajdas@gmail.com", "override"),
      { email: "cyb.shibrajdas@gmail.com", subaddress: "override" }
    );
  });

  test("RFC 6068 percent-encodes reserved local-part chars without double-encoding mailto inputs", () => {
    // Raw addresses with reserved characters
    const hashRaw = buildCanonicalMailtoUrl("first#last@example.com");
    assert.equal(hashRaw.isValid, true);
    assert.equal(hashRaw.mailto, "mailto:first%23last@example.com");

    const hashWithSub = buildCanonicalMailtoUrl("first#last@example.com", "approach");
    assert.equal(hashWithSub.isValid, true);
    assert.equal(hashWithSub.mailto, "mailto:first%23last+approach@example.com");

    const queryRaw = buildCanonicalMailtoUrl("alice?jobs@example.com");
    assert.equal(queryRaw.isValid, true);
    assert.equal(queryRaw.mailto, "mailto:alice%3Fjobs@example.com");

    const percentRaw = buildCanonicalMailtoUrl("a%b@example.com");
    assert.equal(percentRaw.isValid, true);
    assert.equal(percentRaw.mailto, "mailto:a%25b@example.com");

    // Existing encoded mailto URIs round-trip cleanly without double encoding
    const encodedHash = buildCanonicalMailtoUrl("mailto:first%23last@example.com");
    assert.equal(encodedHash.isValid, true);
    assert.equal(encodedHash.mailto, "mailto:first%23last@example.com");
    assert.equal(encodedHash.mailto?.includes("%2523"), false);

    const encodedQuerySub = buildCanonicalMailtoUrl("mailto:alice%3Fjobs+hiring@example.com");
    assert.equal(encodedQuerySub.isValid, true);
    assert.equal(encodedQuerySub.mailto, "mailto:alice%3Fjobs+hiring@example.com");
    assert.equal(encodedQuerySub.mailto?.includes("%253F"), false);

    assert.deepEqual(
      parseEmailSocialValue("mailto:first%23last@example.com"),
      { email: "first#last@example.com", subaddress: "" }
    );
    assert.deepEqual(
      parseEmailSocialValue("mailto:alice%3Fjobs+hiring@example.com"),
      { email: "alice?jobs@example.com", subaddress: "hiring" }
    );

    // Malformed percent-escape in mailto: fails cleanly without throwing
    const malformed = buildCanonicalMailtoUrl("mailto:bad%ZZ@example.com");
    assert.equal(malformed.isValid, false);
    assert.equal(malformed.invalidField, "email");
    assert.deepEqual(
      parseEmailSocialValue("mailto:bad%ZZ@example.com"),
      { email: "", subaddress: "" }
    );
  });

  test("validateSocialLinkForm syncs icon with platform and enforces Section 7.9 limits", () => {
    const ok = validateSocialLinkForm({
      label: "GitHub",
      platform: "github",
      url: "https://github.com/cyberbee",
      order: "2",
      visible: true,
    });
    assert.equal(ok.isValid, true);
    assert.equal(ok.normalized?.icon, "github");
    assert.equal(ok.normalized?.platform, "github");
    assert.equal(ok.normalized?.order, 2);

    assert.equal(
      validateSocialLinkForm({
        label: "a".repeat(81),
        platform: "github",
        url: "https://github.com/x",
        order: "0",
        visible: true,
      }).invalidField,
      "label"
    );
    assert.equal(
      validateSocialLinkForm({
        label: "X",
        platform: "p".repeat(51),
        url: "https://example.com",
        order: "0",
        visible: true,
      }).invalidField,
      "platform"
    );
    assert.equal(
      validateSocialLinkForm({
        label: "Bad Order",
        platform: "github",
        url: "https://github.com/x",
        order: "1.5",
        visible: true,
      }).invalidField,
      "order"
    );
  });

  test("validateResumePdfFile supports Linux empty MIME .pdf and rejects non-PDF and >15 MB", () => {
    assert.equal(
      validateResumePdfFile({ name: "resume.pdf", type: "", size: 1024 }),
      null
    );
    assert.equal(
      validateResumePdfFile({ name: "cv", type: "application/pdf", size: 2048 }),
      null
    );
    assert.match(
      validateResumePdfFile({ name: "image.png", type: "image/png", size: 100 }) ?? "",
      /Only PDF/i
    );
    assert.match(
      validateResumePdfFile({
        name: "huge.pdf",
        type: "application/pdf",
        size: RESUME_MAX_SIZE_BYTES + 1,
      }) ?? "",
      /15 MB/
    );
  });

  test("classifyConnectError maps 400, 401, 413, 429, and network errors explicitly", () => {
    assert.equal(classifyConnectError(new ApiClientError(401, "nope")).isUnauthorized, true);
    assert.match(classifyConnectError(new ApiClientError(413, "too big")).message, /15 MB/);
    assert.match(classifyConnectError(new ApiClientError(429, "slow down")).message, /Rate limit/i);
    assert.match(classifyConnectError(new ApiClientError(400, "Bad URL")).message, /Bad URL/);
    assert.match(classifyConnectError(new TypeError("Failed to fetch")).message, /Network error/i);
  });
});
