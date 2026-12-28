import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  createSocialLink,
  deleteAdminResume,
  deleteContactMessage,
  deleteSocialLink,
  emitUnreadMessagesCount,
  getAdminSocials,
  getConnect,
  getContactMessages,
  UNREAD_MESSAGES_EVENT_NAME,
  updateContactMessage,
  updateSocialLink,
  uploadAdminResume,
} from "@/lib/api/connectService";
import { ApiClientError } from "@/lib/api/client";
import {
  classifyConnectError,
  isValidSocialUrl,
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

  test("messages endpoints send explicit boolean read on PATCH and cache: no-store on GET", async () => {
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
          count: 0,
          unreadCount: 0,
          data: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    await getContactMessages();
    await updateContactMessage("m1", { read: true });
    await deleteContactMessage("m1");

    assert.equal(calls[0].url, "https://api.example.com/api/v1/admin/messages");
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].cache, "no-store");

    assert.equal(calls[1].url, "https://api.example.com/api/v1/admin/messages/m1");
    assert.equal(calls[1].method, "PATCH");
    assert.deepEqual(JSON.parse(calls[1].body ?? "{}"), { read: true });

    assert.equal(calls[2].url, "https://api.example.com/api/v1/admin/messages/m1");
    assert.equal(calls[2].method, "DELETE");
  });

  test("emitUnreadMessagesCount dispatches CustomEvent safely", () => {
    const g = globalThis as Record<string, unknown>;
    const prevWindow = g.window;
    let received: number | null = null;

    g.window = {
      dispatchEvent: (event: CustomEvent<{ unreadCount: number }>) => {
        if (event.type === UNREAD_MESSAGES_EVENT_NAME) {
          received = event.detail.unreadCount;
        }
        return true;
      },
    };

    try {
      emitUnreadMessagesCount(4);
      assert.equal(received, 4);
      emitUnreadMessagesCount(-2);
      assert.equal(received, 0);
    } finally {
      g.window = prevWindow;
    }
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
