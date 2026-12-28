import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import {
  GET,
  POST,
  PUT,
  PATCH,
  DELETE,
} from "@/app/api/admin/[[...path]]/route";
import {
  createAdminSessionToken,
  COOKIE_ADMIN_SESSION,
} from "@/lib/auth/session";

describe("Admin Proxy Route Handler (/api/admin/[[...path]])", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_API_URL: "https://backend.example.com",
      ADMIN_SECRET: "server-side-super-secret-12345",
      ADMIN_SESSION_SECRET: "mock-session-secret-key-abcdef1234567890",
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  test("rejects unauthenticated request with 401 Unauthorized", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config");
    const res = await GET(req, { params: Promise.resolve({ path: ["api", "v1", "config"] }) });

    assert.strictEqual(res.status, 401);
    const json = await res.json();
    assert.strictEqual(json.status, 401);
    assert.strictEqual(json.title, "Unauthorized");
  });

  test("rejects tampered or non-admin session with 401", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=invalid-token-tampered`,
      },
    });
    const res = await GET(req, { params: Promise.resolve({ path: ["api", "v1", "config"] }) });

    assert.strictEqual(res.status, 401);
  });

  test("proxies authenticated GET request with query params and injects ADMIN_SECRET", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    let upstreamUrl = "";
    const upstreamHeaders: Record<string, string> = {};

    global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      upstreamUrl = String(input);
      const h = init?.headers;
      if (h instanceof Headers) {
        h.forEach((v, k) => {
          upstreamHeaders[k] = v;
        });
      }
      return new Response(JSON.stringify({ success: true, count: 1, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/admin/logs?page=2&limit=50", {
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
      },
    });

    const res = await GET(req, {
      params: Promise.resolve({ path: ["api", "v1", "admin", "logs"] }),
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(
      upstreamUrl,
      "https://backend.example.com/api/v1/admin/logs?page=2&limit=50"
    );
    assert.strictEqual(
      upstreamHeaders["authorization"],
      "Bearer server-side-super-secret-12345"
    );
    const json = await res.json();
    assert.strictEqual(json.success, true);
  });

  test("proxies authenticated PUT request with JSON body", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    let upstreamUrl = "";
    const upstreamHeaders: Record<string, string> = {};
    let upstreamBody: string = "";
    let upstreamDuplex: string | undefined = undefined;
    let isStream = false;

    global.fetch = (async (input: RequestInfo | URL, init?: RequestInit & { duplex?: string }) => {
      upstreamUrl = String(input);
      upstreamDuplex = init?.duplex;
      const h = init?.headers;
      if (h instanceof Headers) {
        h.forEach((v, k) => {
          upstreamHeaders[k] = v;
        });
      }
      if (init?.body instanceof ReadableStream) {
        isStream = true;
        upstreamBody = await new Response(init.body).text();
      } else if (init?.body instanceof ArrayBuffer) {
        upstreamBody = Buffer.from(init.body).toString("utf-8");
      }
      return new Response(JSON.stringify({ success: true, message: "Updated" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
      method: "PUT",
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
        origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Updated Name" }),
    });

    const res = await PUT(req, {
      params: Promise.resolve({ path: ["api", "v1", "config"] }),
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(isStream, true, "Request body must be forwarded as ReadableStream");
    assert.strictEqual(upstreamDuplex, "half");
    assert.strictEqual(upstreamUrl, "https://backend.example.com/api/v1/config");
    assert.strictEqual(
      upstreamHeaders["authorization"],
      "Bearer server-side-super-secret-12345"
    );
    assert.strictEqual(upstreamHeaders["content-type"], "application/json");
    assert.ok(upstreamBody.includes("Updated Name"));
  });

  test("proxies authenticated PATCH requests for socials and messages without 405", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    const forwarded: Array<{ url: string; method: string; auth: string | null; body: string; duplex?: string }> = [];

    global.fetch = (async (input: RequestInfo | URL, init?: RequestInit & { duplex?: string }) => {
      const h = new Headers(init?.headers);
      let bodyText = "";
      if (init?.body instanceof ReadableStream) {
        bodyText = await new Response(init.body).text();
      }
      forwarded.push({
        url: String(input),
        method: init?.method ?? "",
        auth: h.get("Authorization"),
        body: bodyText,
        duplex: init?.duplex,
      });
      return new Response(JSON.stringify({ success: true, data: { updated: true } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const socialReq = new NextRequest("http://localhost:3000/api/admin/api/v1/admin/socials/s1", {
      method: "PATCH",
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
        origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ visible: false }),
    });
    const socialRes = await PATCH(socialReq, {
      params: Promise.resolve({ path: ["api", "v1", "admin", "socials", "s1"] }),
    });
    assert.strictEqual(socialRes.status, 200);

    const msgReq = new NextRequest("http://localhost:3000/api/admin/api/v1/admin/messages/m1", {
      method: "PATCH",
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
        origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ read: true }),
    });
    const msgRes = await PATCH(msgReq, {
      params: Promise.resolve({ path: ["api", "v1", "admin", "messages", "m1"] }),
    });
    assert.strictEqual(msgRes.status, 200);

    assert.strictEqual(forwarded[0].url, "https://backend.example.com/api/v1/admin/socials/s1");
    assert.strictEqual(forwarded[0].method, "PATCH");
    assert.strictEqual(forwarded[0].auth, "Bearer server-side-super-secret-12345");
    assert.strictEqual(forwarded[0].duplex, "half");
    assert.deepStrictEqual(JSON.parse(forwarded[0].body), { visible: false });

    assert.strictEqual(forwarded[1].url, "https://backend.example.com/api/v1/admin/messages/m1");
    assert.strictEqual(forwarded[1].method, "PATCH");
    assert.strictEqual(forwarded[1].auth, "Bearer server-side-super-secret-12345");
    assert.strictEqual(forwarded[1].duplex, "half");
    assert.deepStrictEqual(JSON.parse(forwarded[1].body), { read: true });
  });

  test("proxies authenticated POST request with multipart form data", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    let upstreamUrl = "";
    const upstreamHeaders: Record<string, string> = {};
    let upstreamBodyLength = 0;

    global.fetch = (async (input: RequestInfo | URL, init?: RequestInit & { duplex?: string }) => {
      upstreamUrl = String(input);
      const h = init?.headers;
      if (h instanceof Headers) {
        h.forEach((v, k) => {
          upstreamHeaders[k] = v;
        });
      }
      if (init?.body instanceof ReadableStream) {
        const buf = await new Response(init.body).arrayBuffer();
        upstreamBodyLength = buf.byteLength;
      } else if (init?.body instanceof ArrayBuffer) {
        upstreamBodyLength = init.body.byteLength;
      }
      return new Response(JSON.stringify({ success: true, data: { resumeUrl: "https://pdf.example.com" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const fakeMultipart = "----Boundary123\r\nContent-Disposition: form-data; name=\"resume\"; filename=\"test.pdf\"\r\n\r\nPDF_BYTES\r\n----Boundary123--\r\n";
    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config/resume", {
      method: "POST",
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
        origin: "http://localhost:3000",
        "Content-Type": "multipart/form-data; boundary=--Boundary123",
      },
      body: fakeMultipart,
    });

    const res = await POST(req, {
      params: Promise.resolve({ path: ["api", "v1", "config", "resume"] }),
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(upstreamUrl, "https://backend.example.com/api/v1/config/resume");
    assert.strictEqual(
      upstreamHeaders["authorization"],
      "Bearer server-side-super-secret-12345"
    );
    assert.ok(upstreamHeaders["content-type"].includes("multipart/form-data"));
    assert.ok(upstreamBodyLength > 0);
  });

  test("proxies authenticated DELETE request", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    let upstreamMethod = "";

    global.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      upstreamMethod = init?.method || "";
      return new Response(JSON.stringify({ success: true, data: { id: "123" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/projects/123", {
      method: "DELETE",
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
        origin: "http://localhost:3000",
      },
    });

    const res = await DELETE(req, {
      params: Promise.resolve({ path: ["api", "v1", "projects", "123"] }),
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(upstreamMethod, "DELETE");
  });

  test("returns sanitized 500 when ADMIN_SECRET is missing", async () => {
    delete process.env.ADMIN_SECRET;
    const sessionToken = createAdminSessionToken("Cyberbee-pro");

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
      },
    });

    const res = await GET(req, {
      params: Promise.resolve({ path: ["api", "v1", "config"] }),
    });

    assert.strictEqual(res.status, 500);
    const json = await res.json();
    assert.strictEqual(json.title, "Internal Configuration Error");
    assert.strictEqual(json.detail, "Server configuration error.");
    assert.ok(!JSON.stringify(json).includes("ADMIN_SECRET"));
  });

  test("returns sanitized 502 Bad Gateway without leaking upstream fetch error details", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");

    global.fetch = (async () => {
      throw new Error("Connection refused to backend 10.0.0.5:5000");
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
      },
    });

    const res = await GET(req, {
      params: Promise.resolve({ path: ["api", "v1", "config"] }),
    });

    assert.strictEqual(res.status, 502);
    const json = await res.json();
    assert.strictEqual(json.status, 502);
    assert.strictEqual(json.detail, "Failed to proxy request to backend service.");
    assert.ok(!json.detail.includes("Connection refused"));
    assert.ok(!json.detail.includes("10.0.0.5"));
  });

  test("rejects path segments equal to '.' or '..' with 400 Bad Request", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");

    const reqDot = new NextRequest("http://localhost:3000/api/admin/api/v1/.", {
      headers: { cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}` },
    });
    const resDot = await GET(reqDot, {
      params: Promise.resolve({ path: ["api", "v1", "."] }),
    });
    assert.strictEqual(resDot.status, 400);
    const jsonDot = await resDot.json();
    assert.strictEqual(jsonDot.status, 400);
    assert.strictEqual(jsonDot.title, "Bad Request");

    const reqDotDot = new NextRequest("http://localhost:3000/api/admin/api/v1/..", {
      headers: { cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}` },
    });
    const resDotDot = await GET(reqDotDot, {
      params: Promise.resolve({ path: ["api", "v1", ".."] }),
    });
    assert.strictEqual(resDotDot.status, 400);
  });

  test("encodes path segments before forwarding upstream", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    let forwardedUrl = "";

    global.fetch = (async (input: RequestInfo | URL) => {
      forwardedUrl = String(input);
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/v1/tag/web%20app", {
      headers: { cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}` },
    });
    const res = await GET(req, {
      params: Promise.resolve({ path: ["v1", "tag", "web app"] }),
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(
      forwardedUrl,
      "https://backend.example.com/api/v1/tag/web%20app"
    );
  });

  test("proxies 204 No Content response with null body without throwing 502", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");

    global.fetch = (async () => {
      return new Response(null, {
        status: 204,
        statusText: "No Content",
      });
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/projects/123", {
      method: "DELETE",
      headers: {
        cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
        origin: "http://localhost:3000",
      },
    });

    const res = await DELETE(req, {
      params: Promise.resolve({ path: ["api", "v1", "projects", "123"] }),
    });

    assert.strictEqual(res.status, 204);
    const text = await res.text();
    assert.strictEqual(text, "");
  });

  test("proxies 304 Not Modified response with null body", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");

    global.fetch = (async () => {
      return new Response(null, {
        status: 304,
        statusText: "Not Modified",
      });
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
      headers: { cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}` },
    });

    const res = await GET(req, {
      params: Promise.resolve({ path: ["api", "v1", "config"] }),
    });

    assert.strictEqual(res.status, 304);
  });

  test("streams GET response body cleanly and strips disallowed upstream response headers", async () => {
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('{"success":true,'));
        controller.enqueue(encoder.encode('"streamed":true}'));
        controller.close();
      },
    });

    global.fetch = (async () => {
      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": "upstream_secret=leak",
          "X-Internal-Backend": "secret-node",
        },
      });
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/admin/api/v1/admin/logs", {
      headers: { cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}` },
    });
    const res = await GET(req, {
      params: Promise.resolve({ path: ["api", "v1", "admin", "logs"] }),
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("content-type"), "application/json");
    assert.strictEqual(res.headers.get("set-cookie"), null);
    assert.strictEqual(res.headers.get("x-internal-backend"), null);
    const json = await res.json();
    assert.deepStrictEqual(json, { success: true, streamed: true });
  });

  describe("Origin and CSRF Validation for Mutations", () => {
    test("rejects mutating POST/PUT/DELETE request with mismatched origin with 403", async () => {
      const sessionToken = createAdminSessionToken("Cyberbee-pro");
      const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "POST",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
          origin: "https://evil-attacker.com",
        },
      });

      const res = await POST(req, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.status, 403);
      assert.strictEqual(json.title, "Forbidden");
      assert.ok(json.detail.includes("Origin does not match"));
    });

    test("honors x-forwarded-host when verifying matching origin", async () => {
      const sessionToken = createAdminSessionToken("Cyberbee-pro");

      global.fetch = (async () => {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "PUT",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
          "x-forwarded-host": "admin.shibraj.dev",
          origin: "https://admin.shibraj.dev",
        },
      });

      const res = await PUT(req, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(res.status, 200);
    });

    test("rejects spoofed x-forwarded-host with 403 when NEXT_PUBLIC_APP_URL is configured", async () => {
      process.env.NEXT_PUBLIC_APP_URL = "https://admin.shibraj.dev";
      const sessionToken = createAdminSessionToken("Cyberbee-pro");

      const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "PUT",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
          "x-forwarded-host": "evil.attacker.com",
          origin: "https://evil.attacker.com",
        },
      });

      const res = await PUT(req, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(res.status, 403);
    });

    test("allows mutating request when origin is absent and sec-fetch-site is same-origin", async () => {
      const sessionToken = createAdminSessionToken("Cyberbee-pro");

      global.fetch = (async () => {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "POST",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
          "sec-fetch-site": "same-origin",
        },
      });

      const res = await POST(req, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(res.status, 200);
    });

    test("allows mutating request when origin is absent and sec-fetch-site is none", async () => {
      const sessionToken = createAdminSessionToken("Cyberbee-pro");

      global.fetch = (async () => {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "DELETE",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
          "sec-fetch-site": "none",
        },
      });

      const res = await DELETE(req, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(res.status, 200);
    });

    test("rejects mutating request when origin is absent and sec-fetch-site is untrusted or missing", async () => {
      const sessionToken = createAdminSessionToken("Cyberbee-pro");

      // Test with missing Sec-Fetch-Site
      const reqMissing = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "POST",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
        },
      });

      const resMissing = await POST(reqMissing, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(resMissing.status, 403);

      // Test with cross-site Sec-Fetch-Site
      const reqCrossSite = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "POST",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
          "sec-fetch-site": "cross-site",
        },
      });

      const resCrossSite = await POST(reqCrossSite, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(resCrossSite.status, 403);
    });

    test("GET requests remain unaffected by origin and sec-fetch-site headers", async () => {
      const sessionToken = createAdminSessionToken("Cyberbee-pro");

      global.fetch = (async () => {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      const req = new NextRequest("http://localhost:3000/api/admin/api/v1/config", {
        method: "GET",
        headers: {
          cookie: `${COOKIE_ADMIN_SESSION}=${sessionToken}`,
          origin: "https://external-referrer.com",
        },
      });

      const res = await GET(req, {
        params: Promise.resolve({ path: ["api", "v1", "config"] }),
      });

      assert.strictEqual(res.status, 200);
    });
  });
});
