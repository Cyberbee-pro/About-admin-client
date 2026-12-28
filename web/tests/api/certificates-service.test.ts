import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  getCertificates,
  getCertificateById,
  createCertificate,
  updateCertificate,
  deleteCertificate,
} from "@/lib/api/certificateService";

describe("Certificate Service API Integration Layer", () => {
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

  test("getCertificates fetches certificate list from public endpoint", async () => {
    let capturedUrl = "";
    let capturedMethod = "";

    global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedMethod = init?.method || "GET";
      return new Response(
        JSON.stringify({
          success: true,
          count: 1,
          data: [
            {
              _id: "c1",
              title: "CKA Certified Kubernetes Administrator",
              organization: "CNCF",
              weight: 1,
              mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1/cka.png",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const res = await getCertificates();
    assert.ok(capturedUrl.includes("/api/v1/certificates"), "Must target /api/v1/certificates");
    assert.equal(capturedMethod, "GET");
    assert.equal(res.success, true);
    assert.equal(res.data.length, 1);
    assert.equal(res.data[0].title, "CKA Certified Kubernetes Administrator");
  });

  test("getCertificateById fetches single certificate by MongoDB ObjectId", async () => {
    let capturedUrl = "";

    global.fetch = (async (url: string | URL | Request) => {
      capturedUrl = String(url);
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            _id: "cert-123",
            title: "AWS Solutions Architect",
            organization: "Amazon Web Services",
            weight: 2,
            mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1/aws.png",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const res = await getCertificateById("cert-123");
    assert.ok(capturedUrl.includes("/api/v1/certificates/cert-123"));
    assert.equal(res.data._id, "cert-123");
    assert.equal(res.data.organization, "Amazon Web Services");
  });

  test("createCertificate submits JSON payload when no file is uploaded", async () => {
    let capturedMethod = "";
    let capturedBody: Record<string, unknown> | null = null;

    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedMethod = init?.method || "";
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            _id: "c-new",
            title: "TensorFlow Developer",
            organization: "Google",
            weight: 1,
            mediaUrl: "",
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const res = await createCertificate({
      title: "TensorFlow Developer",
      organization: "Google",
      weight: 1,
      link: "https://certificate.google.com/verify",
    });

    assert.equal(capturedMethod, "POST");
    assert.ok(capturedBody, "JSON body must be captured");
    const jsonBody = capturedBody as Record<string, unknown>;
    assert.equal(jsonBody.title, "TensorFlow Developer");
    assert.equal(jsonBody.organization, "Google");
    assert.equal(jsonBody.link, "https://certificate.google.com/verify");
    assert.equal(res.data._id, "c-new");
  });

  test("createCertificate submits FormData with mediaUrl when file is uploaded", async () => {
    let capturedMethod = "";
    let capturedBody: FormData | null = null;

    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedMethod = init?.method || "";
      capturedBody = init?.body instanceof FormData ? init.body : null;
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            _id: "c-file",
            title: "Meta Frontend Specialist",
            organization: "Meta",
            weight: 3,
            mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1/meta.png",
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const mockFile = new Blob(["fake-image-bytes"], { type: "image/png" }) as unknown as File;

    const res = await createCertificate(
      {
        title: "Meta Frontend Specialist",
        organization: "Meta",
        weight: 3,
      },
      { mediaUrl: mockFile }
    );

    assert.equal(capturedMethod, "POST");
    const formBody = capturedBody as FormData | null;
    assert.ok(formBody instanceof FormData, "Must send FormData when mediaUrl file is attached");
    assert.equal(formBody.get("title"), "Meta Frontend Specialist");
    assert.equal(formBody.get("organization"), "Meta");
    assert.equal(formBody.get("weight"), "3");
    assert.ok(formBody.get("mediaUrl"), "FormData must include mediaUrl file field");
    assert.equal(res.data._id, "c-file");
  });

  test("updateCertificate sends multipart form when file is updated", async () => {
    let capturedMethod = "";
    let capturedBody: FormData | null = null;

    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedMethod = init?.method || "";
      capturedBody = init?.body instanceof FormData ? init.body : null;
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            _id: "c-upd",
            title: "Updated Title",
            organization: "Updated Org",
            weight: 5,
            mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1/updated.png",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const mockFile = new Blob(["updated-bytes"], { type: "image/jpeg" }) as unknown as File;

    const res = await updateCertificate(
      "c-upd",
      { title: "Updated Title", weight: 5 },
      { mediaUrl: mockFile }
    );

    assert.equal(capturedMethod, "PUT");
    const formBody = capturedBody as FormData | null;
    assert.ok(formBody instanceof FormData);
    assert.equal(formBody.get("title"), "Updated Title");
    assert.equal(formBody.get("weight"), "5");
    assert.equal(res.data.title, "Updated Title");
  });

  test("updateCertificate explicitly sends empty string link when cleared in both JSON and FormData", async () => {
    let capturedJsonBody: BodyInit | null | undefined = null;
    let capturedFormDataBody: FormData | null = null;

    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      if (init?.body instanceof FormData) {
        capturedFormDataBody = init.body;
      } else {
        capturedJsonBody = init?.body;
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            _id: "c-clear",
            title: "Cleared Link Cert",
            link: "",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    // 1. JSON update with link: ""
    await updateCertificate("c-clear", { link: "" });
    assert.ok(capturedJsonBody, "Must send JSON body");
    const parsed = typeof capturedJsonBody === "string" ? JSON.parse(capturedJsonBody) : capturedJsonBody;
    assert.equal(parsed.link, "", "JSON payload must contain link: ''");

    // 2. FormData update with link: ""
    const mockFile = new Blob(["test"], { type: "image/png" }) as unknown as File;
    await updateCertificate("c-clear", { link: "" }, { mediaUrl: mockFile });
    const formBody = capturedFormDataBody as FormData | null;
    assert.ok(formBody instanceof FormData, "Must send FormData body");
    assert.equal(formBody.get("link"), "", "FormData payload must contain link: ''");
  });

  test("deleteCertificate performs DELETE by MongoDB ObjectId", async () => {
    let capturedUrl = "";
    let capturedMethod = "";

    global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedMethod = init?.method || "GET";
      return new Response(
        JSON.stringify({ success: true, message: "Certificate deleted successfully" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const res = await deleteCertificate("c-del");
    assert.ok(capturedUrl.includes("/api/v1/certificates/c-del"));
    assert.equal(capturedMethod, "DELETE");
    assert.equal(res.success, true);
  });

  test("getCertificates normalizes missing featured to false and forwards optional featured filter", async () => {
    let capturedUrl = "";

    global.fetch = (async (url: string | URL | Request) => {
      capturedUrl = String(url);
      return new Response(
        JSON.stringify({
          success: true,
          count: 1,
          data: [
            {
              _id: "c-legacy",
              title: "Certificate of participation",
              description: "Legacy cert",
              organization: "Org A",
              weight: 1,
              mediaUrl: "https://res.cloudinary.com/demo/legacy.png",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const res = await getCertificates({ featured: true });
    assert.ok(capturedUrl.includes("featured=true"), "Must forward featured=true query parameter");
    assert.equal(res.data[0].featured, false, "Absent featured must default to false");
  });

  test("createCertificate and updateCertificate explicitly serialize featured in JSON and FormData", async () => {
    const requests: Array<{ body: unknown; contentType: string | null }> = [];

    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      requests.push({
        body: init?.body,
        contentType: headers.get("Content-Type"),
      });
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            _id: "c-feat",
            title: "Certificate of participation",
            description: "Workshop",
            organization: "Org B",
            weight: 1,
            mediaUrl: "https://res.cloudinary.com/demo/feat.png",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const mockFile = new Blob(["bytes"], { type: "image/png" }) as unknown as File;

    // 1. POST FormData defaults omitted featured to "false" without setting Content-Type
    await createCertificate(
      { title: "Certificate of participation", description: "Workshop", organization: "Org B" },
      { mediaUrl: mockFile }
    );
    const postForm = requests[0].body as FormData;
    assert.ok(postForm instanceof FormData);
    assert.equal(postForm.get("featured"), "false");
    assert.equal(requests[0].contentType, null, "Must never set Content-Type manually on multipart");

    // 2. POST FormData with featured: true sends "true"
    await createCertificate(
      {
        title: "Certificate of participation",
        description: "Workshop",
        organization: "Org B",
        featured: true,
      },
      { mediaUrl: mockFile }
    );
    assert.equal((requests[1].body as FormData).get("featured"), "true");

    // 3. PUT FormData with featured: false explicitly sends "false"
    await updateCertificate("c-feat", { featured: false }, { mediaUrl: mockFile });
    assert.equal((requests[2].body as FormData).get("featured"), "false");
    assert.equal(requests[2].contentType, null);

    // 4. PUT FormData omitting featured does NOT send featured field (preserves stored value)
    await updateCertificate("c-feat", { title: "Certificate of participation" }, { mediaUrl: mockFile });
    assert.equal((requests[3].body as FormData).has("featured"), false);

    // 5. PUT JSON with featured: false explicitly sends boolean false
    await updateCertificate("c-feat", { featured: false });
    const parsedJson = JSON.parse(requests[4].body as string);
    assert.equal(parsedJson.featured, false);
  });
});
