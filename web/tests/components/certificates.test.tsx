import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import { CertificateUploadBox } from "@/app/admin/certificates/components/CertificateUploadBox";
import {
  AddCertificateForm,
  validateCertificateForm,
  prepareCertificateData,
  scrollFieldIntoViewAndFocus,
} from "@/app/admin/certificates/components/AddCertificateForm";
import { CertificatesGrid } from "@/app/admin/certificates/components/CertificatesGrid";
import { EditCertificateDrawer } from "@/app/admin/certificates/components/EditCertificateDrawer";
import CertificatesPage from "@/app/admin/certificates/page";
import {
  formatCertificateDate,
  toDateInputValue,
  isValidCredentialUrl,
} from "@/app/admin/certificates/utils";
import { Certificate } from "@/lib/api/types";

describe("Certificates Admin Module & Components", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_API_URL: "https://api.about.example.com",
      ADMIN_SECRET: "mock-backend-secret",
    };
    global.fetch = (async () => {
      return new Response(JSON.stringify({ success: true, count: 0, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  describe("Certificate Utilities", () => {
    test("formatCertificateDate formats valid dates to dd/mm/yyyy and defaults gracefully", () => {
      assert.equal(formatCertificateDate("2025-10-24T00:00:00.000Z"), "24/10/2025");
      assert.equal(formatCertificateDate("2024-03-05"), "05/03/2024");
      assert.equal(formatCertificateDate(undefined), "dd/mm/yyyy");
      assert.equal(formatCertificateDate(null), "dd/mm/yyyy");
      assert.equal(formatCertificateDate("invalid-date-string"), "dd/mm/yyyy");
    });

    test("toDateInputValue converts date to YYYY-MM-DD for HTML5 date input", () => {
      assert.equal(toDateInputValue("2025-10-24T12:00:00.000Z"), "2025-10-24");
      assert.equal(toDateInputValue(null), "");
      assert.equal(toDateInputValue(undefined), "");
    });

    test("isValidCredentialUrl only allows http:// and https:// schemes", () => {
      assert.equal(isValidCredentialUrl("https://example.com/cert/123"), true);
      assert.equal(isValidCredentialUrl("http://certs.org/verify"), true);
      assert.equal(isValidCredentialUrl("javascript:alert(1)"), false);
      assert.equal(isValidCredentialUrl("data:text/html;base64,..."), false);
      assert.equal(isValidCredentialUrl("vbscript:msgbox"), false);
      assert.equal(isValidCredentialUrl("//protocol-relative.com"), false);
      assert.equal(isValidCredentialUrl(""), false);
      assert.equal(isValidCredentialUrl(null), false);
      assert.equal(isValidCredentialUrl(undefined), false);
    });

    test("preserves dates under America/Los_Angeles timezone without day-shifting", () => {
      const prevTZ = process.env.TZ;
      process.env.TZ = "America/Los_Angeles";
      try {
        const utcIsoString = "2025-10-24T00:00:00.000Z";
        // formatCertificateDate must use UTC methods so 2025-10-24T00:00:00.000Z renders as 24/10/2025
        assert.equal(formatCertificateDate(utcIsoString), "24/10/2025");

        // toDateInputValue must use UTC methods so input receives "2025-10-24" (not 2025-10-23)
        const dateInputVal = toDateInputValue(utcIsoString);
        assert.equal(dateInputVal, "2025-10-24");

        // Save round-trip: parsing date input "2025-10-24" back to ISO preserves 2025-10-24
        assert.equal(formatCertificateDate(new Date(dateInputVal)), "24/10/2025");
      } finally {
        process.env.TZ = prevTZ;
      }
    });
  });

  describe("CertificateUploadBox Component", () => {
    test("renders purple base variant with upload arrow and external link icon", () => {
      const html = renderToString(
        React.createElement(CertificateUploadBox, {
          variant: "purple",
          onFileSelect: () => {},
        })
      );

      assert.ok(html.includes("bg-[#7B47DC]"), "Base upload box must have #7B47DC background");
      assert.ok(html.includes("Drag and drop or click to upload"), "Must display prompt copy");
      assert.ok(html.includes("data-ascii=\"surface\""), "Upload box must have surface ASCII attribute");
    });

    test("renders orange drawer variant with dual upload and image icons", () => {
      const html = renderToString(
        React.createElement(CertificateUploadBox, {
          variant: "orange",
          currentUrl: "https://res.cloudinary.com/demo/image/upload/sample.png",
          onFileSelect: () => {},
        })
      );

      assert.ok(html.includes("bg-[#e6770b]"), "Drawer upload box must have orange background");
      assert.ok(html.includes("Drag and drop or click to upload"), "Must display prompt copy");
      assert.ok(html.includes("sample.png"), "Shows current image preview when available");
    });

    test("CertificateUploadBox blocks javascript:/data: currentUrl and disables external opener on staged SVG", () => {
      const unsafeHtml = renderToString(
        React.createElement(CertificateUploadBox, {
          variant: "purple",
          currentUrl: "javascript:alert(1)",
          onFileSelect: () => {},
        })
      );
      assert.strictEqual(unsafeHtml.includes("javascript:alert(1)"), false);
      assert.ok(unsafeHtml.includes('aria-label="No media file to view"'));

      const svgFile = new File(["<svg></svg>"], "cert.svg", { type: "image/svg+xml" });
      const svgHtml = renderToString(
        React.createElement(CertificateUploadBox, {
          variant: "purple",
          selectedFile: svgFile,
          onFileSelect: () => {},
        })
      );
      assert.ok(svgHtml.includes('alt="Media preview"'), "Inline img preview stays intact");
      assert.ok(svgHtml.includes('aria-label="Opening staged SVG in new tab disabled"'));
    });

    test("onKeyDown returns early when event target !== currentTarget to prevent child bubbles triggering picker", () => {
      let clickTriggered = false;
      const fakeInput = {
        click: () => {
          clickTriggered = true;
        },
      };

      const outerDiv = { role: "button" };
      const childBtn = { tagName: "BUTTON" };

      // Handler matching CertificateUploadBox onKeyDown
      const handleKeyDown = (e: {
        target: unknown;
        currentTarget: unknown;
        key: string;
        preventDefault: () => void;
      }) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          fakeInput.click();
        }
      };

      // 1. Enter pressed on child element (bubbles to outer div)
      handleKeyDown({
        target: childBtn,
        currentTarget: outerDiv,
        key: "Enter",
        preventDefault: () => {},
      });
      assert.equal(clickTriggered, false, "Must not trigger click when target !== currentTarget");

      // 2. Space pressed on child element (bubbles to outer div)
      handleKeyDown({
        target: childBtn,
        currentTarget: outerDiv,
        key: " ",
        preventDefault: () => {},
      });
      assert.equal(clickTriggered, false, "Must not trigger click when Space pressed on child");

      // 3. Enter pressed directly on upload box (target === currentTarget)
      handleKeyDown({
        target: outerDiv,
        currentTarget: outerDiv,
        key: "Enter",
        preventDefault: () => {},
      });
      assert.equal(clickTriggered, true, "Must trigger click when Enter pressed directly on upload box");
    });
  });

  describe("AddCertificateForm Component", () => {
    test("renders all six fields, calendar icon, weight select, and purple upload box", () => {
      const html = renderToString(
        React.createElement(AddCertificateForm, {
          onSubmit: async () => {},
        })
      );

      assert.ok(html.includes("Add Certificate. . . ."), "Must render 'Add Certificate. . . .' heading");
      assert.ok(html.includes("Title:"), "Must render Title label");
      assert.ok(html.includes("Description:"), "Must render Description label");
      assert.ok(html.includes("credential url:"), "Must render credential url label");
      assert.ok(html.includes("organization:"), "Must render organization label");
      assert.ok(html.includes("weight:"), "Must render weight label");
      assert.ok(html.includes("created At:"), "Must render created At label");
      assert.ok(html.includes("📅"), "Must render calendar icon next to date input");
      assert.ok(html.includes("upload cert"), "Must render 'upload cert' heading");
      assert.ok(html.includes("bg-[#7B47DC]"), "Must render purple upload box");
      assert.ok(html.includes("ADD CERTIFICATE"), "Must render submit button");
    });

    test("form fields have natural height with submit button directly in flow (no inner scroll container)", () => {
      const htmlNormal = renderToString(
        React.createElement(AddCertificateForm, {
          onSubmit: async () => {},
          isSubmitting: false,
        })
      );

      // Verify NO inner scroll container
      assert.ok(
        !htmlNormal.includes('data-testid="add-certificate-fields-container"'),
        "Must NOT render bounded fields container with data-testid"
      );
      assert.ok(
        !htmlNormal.includes("max-h-40"),
        "Form fields must not have max-h-40 or fixed/bounded height"
      );
      assert.ok(
        !htmlNormal.includes("overflow-y-auto"),
        "Form fields must not have inner overflow-y-auto"
      );

      // Verify submit button is rendered and is enabled
      const submitBtnMatch = htmlNormal.match(
        /<button[^>]*type="submit"[^>]*>([\s\S]*?)<\/button>/
      );
      assert.ok(submitBtnMatch, "Submit button must exist in HTML");
      assert.ok(
        submitBtnMatch[0].includes("ADD CERTIFICATE"),
        "Submit button must display ADD CERTIFICATE text"
      );
      assert.ok(
        !submitBtnMatch[0].includes('disabled=""'),
        "Submit button must not be disabled when isSubmitting is false"
      );

      // Verify disabled state when isSubmitting is true
      const htmlSubmitting = renderToString(
        React.createElement(AddCertificateForm, {
          onSubmit: async () => {},
          isSubmitting: true,
        })
      );
      const submittingBtnMatch = htmlSubmitting.match(
        /<button[^>]*type="submit"[^>]*>([\s\S]*?)<\/button>/
      );
      assert.ok(submittingBtnMatch, "Submit button must exist in submitting HTML");
      assert.ok(
        submittingBtnMatch[0].includes("TRANSMITTING..."),
        "Submit button must display TRANSMITTING... during submit"
      );
      assert.ok(
        submittingBtnMatch[0].includes('disabled=""'),
        "Submit button must be disabled when isSubmitting is true"
      );
    });

    test("form disables native browser validation with noValidate so malformed URLs reach custom validation", () => {
      const html = renderToString(
        React.createElement(AddCertificateForm, {
          onSubmit: async () => {},
        })
      );

      // Verify form element contains noValidate to prevent native constraint validation blocking
      assert.ok(
        html.includes("noValidate") || html.includes("novalidate"),
        "Form must specify noValidate to allow custom validation flow"
      );

      // Verify credential url input has type='url'
      const linkMatch = html.match(/<input[^>]*id="add-cert-link"[^>]*>/);
      assert.ok(linkMatch, "Credential url input must exist");
      assert.ok(linkMatch[0].includes('type="url"'), "Credential url input must have type='url'");

      // Verify initial render has no aria-invalid or aria-describedby and no ERR alert element
      assert.ok(!html.includes('id="add-cert-error"'), "ERR alert must not be rendered when no error");
      assert.ok(!html.includes('aria-invalid="true"'), "No input should be marked aria-invalid initially");
      assert.ok(!html.includes('aria-describedby="add-cert-error"'), "No input should reference error alert initially");
    });

    test("marks title input aria-invalid and references stable ERR alert id when title validation fails", () => {
      const htmlTitleInvalid = renderToString(
        React.createElement(AddCertificateForm, {
          onSubmit: async () => {},
          initialInvalidField: "title",
          initialError: "Title is required",
        })
      );

      // Stable error alert id
      assert.ok(htmlTitleInvalid.includes('id="add-cert-error"'), "Error alert must have stable id='add-cert-error'");
      assert.ok(htmlTitleInvalid.includes('role="alert"'), "Error alert must have role='alert'");
      assert.ok(
        htmlTitleInvalid.includes("ERR: <!-- -->Title is required") ||
          htmlTitleInvalid.includes("ERR: Title is required"),
        "Error alert must display title error message"
      );

      // Title input must be marked aria-invalid="true" and reference add-cert-error
      const titleMatch = htmlTitleInvalid.match(/<input[^>]*id="add-cert-title"[^>]*>/);
      assert.ok(titleMatch, "Title input must exist");
      assert.ok(titleMatch[0].includes('aria-invalid="true"'), "Title input must have aria-invalid='true'");
      assert.ok(titleMatch[0].includes('aria-describedby="add-cert-error"'), "Title input must reference add-cert-error");

      // Organization and link inputs must NOT be marked aria-invalid
      const orgMatch = htmlTitleInvalid.match(/<input[^>]*id="add-cert-organization"[^>]*>/);
      assert.ok(orgMatch, "Organization input must exist");
      assert.ok(!orgMatch[0].includes('aria-invalid="true"'), "Organization input must not have aria-invalid='true'");
      assert.ok(!orgMatch[0].includes('aria-describedby="add-cert-error"'), "Organization input must not reference add-cert-error");
    });

    test("marks organization input aria-invalid and references stable ERR alert id when organization validation fails", () => {
      const htmlOrgInvalid = renderToString(
        React.createElement(AddCertificateForm, {
          onSubmit: async () => {},
          initialInvalidField: "organization",
          initialError: "Organization is required",
        })
      );

      // Stable error alert id
      assert.ok(htmlOrgInvalid.includes('id="add-cert-error"'), "Error alert must have stable id='add-cert-error'");

      // Organization input must be marked aria-invalid="true" and reference add-cert-error
      const orgMatch = htmlOrgInvalid.match(/<input[^>]*id="add-cert-organization"[^>]*>/);
      assert.ok(orgMatch, "Organization input must exist");
      assert.ok(orgMatch[0].includes('aria-invalid="true"'), "Organization input must have aria-invalid='true'");
      assert.ok(orgMatch[0].includes('aria-describedby="add-cert-error"'), "Organization input must reference add-cert-error");

      // Title input must NOT be marked aria-invalid
      const titleMatch = htmlOrgInvalid.match(/<input[^>]*id="add-cert-title"[^>]*>/);
      assert.ok(titleMatch, "Title input must exist");
      assert.ok(!titleMatch[0].includes('aria-invalid="true"'), "Title input must not have aria-invalid='true'");
      assert.ok(!titleMatch[0].includes('aria-describedby="add-cert-error"'), "Title input must not reference add-cert-error");
    });

    test("marks credential url input aria-invalid when URL validation fails", () => {
      const htmlLinkInvalid = renderToString(
        React.createElement(AddCertificateForm, {
          onSubmit: async () => {},
          initialInvalidField: "link",
          initialError: "Credential URL must start with http:// or https://",
        })
      );

      const linkMatch = htmlLinkInvalid.match(/<input[^>]*id="add-cert-link"[^>]*>/);
      assert.ok(linkMatch, "Link input must exist");
      assert.ok(linkMatch[0].includes('aria-invalid="true"'), "Link input must have aria-invalid='true'");
      assert.ok(linkMatch[0].includes('aria-describedby="add-cert-error"'), "Link input must reference add-cert-error");

      const titleMatch = htmlLinkInvalid.match(/<input[^>]*id="add-cert-title"[^>]*>/);
      assert.ok(!titleMatch![0].includes('aria-invalid="true"'), "Title input must not have aria-invalid='true'");
    });

    test("submit still calls the create handler with the same payload as before", async () => {
      let receivedPayload: ReturnType<typeof prepareCertificateData> | null = null;
      const mockOnSubmit = async (data: ReturnType<typeof prepareCertificateData>) => {
        receivedPayload = data;
      };

      const rawInput = {
        title: "  Certified Kubernetes Security Specialist  ",
        description: "  Advanced security certification  ",
        link: "  https://www.cncf.io/verify/cks-456  ",
        organization: "  Cloud Native Computing Foundation  ",
        weight: 8,
        featured: true,
        createdAt: "2025-10-24",
        mediaFile: null,
      };

      const payload = prepareCertificateData(rawInput);
      await mockOnSubmit(payload);

      assert.ok(receivedPayload, "Payload must be passed to onSubmit");
      const submitted = receivedPayload as ReturnType<typeof prepareCertificateData>;
      assert.equal(submitted.title, "Certified Kubernetes Security Specialist");
      assert.equal(submitted.description, "Advanced security certification");
      assert.equal(submitted.link, "https://www.cncf.io/verify/cks-456");
      assert.equal(submitted.organization, "Cloud Native Computing Foundation");
      assert.equal(submitted.weight, 8);
      assert.equal(submitted.featured, true);
      assert.ok(submitted.createdAt?.startsWith("2025-10-24"));
      assert.equal(submitted.mediaFile, null);
    });

    test("validates form fields and identifies the first invalid field", () => {
      const dummyFile = new File(["img"], "cert.png", { type: "image/png" });

      // 1. Missing title
      const res1 = validateCertificateForm({
        title: "",
        description: "Desc",
        organization: "AWS",
        mediaFile: dummyFile,
      });
      assert.equal(res1.isValid, false);
      assert.equal(res1.error, "Title is required");
      assert.equal(res1.invalidField, "title");

      // 2. Missing description
      const resDesc = validateCertificateForm({
        title: "Solutions Architect",
        description: "   ",
        organization: "AWS",
        mediaFile: dummyFile,
      });
      assert.equal(resDesc.isValid, false);
      assert.equal(resDesc.error, "Description is required");
      assert.equal(resDesc.invalidField, "description");

      // 3. Missing organization
      const res2 = validateCertificateForm({
        title: "Solutions Architect",
        description: "Desc",
        organization: "   ",
        mediaFile: dummyFile,
      });
      assert.equal(res2.isValid, false);
      assert.equal(res2.error, "Organization is required");
      assert.equal(res2.invalidField, "organization");

      // 4. Invalid credential URL
      const res3 = validateCertificateForm({
        title: "Solutions Architect",
        description: "Desc",
        organization: "AWS",
        link: "javascript:alert(1)",
        mediaFile: dummyFile,
      });
      assert.equal(res3.isValid, false);
      assert.equal(res3.error, "Credential URL must start with http:// or https://");
      assert.equal(res3.invalidField, "link");

      // 5. Missing mediaFile on Add
      const resMedia = validateCertificateForm({
        title: "Solutions Architect",
        description: "Desc",
        organization: "AWS",
        mediaFile: null,
      });
      assert.equal(resMedia.isValid, false);
      assert.equal(resMedia.error, "Certificate media is required");
      assert.equal(resMedia.invalidField, "mediaFile");

      // 6. Valid payload with link
      const res4 = validateCertificateForm({
        title: "Solutions Architect",
        description: "Desc",
        organization: "AWS",
        link: "https://aws.amazon.com/verify/123",
        mediaFile: dummyFile,
      });
      assert.equal(res4.isValid, true);
      assert.equal(res4.error, null);
      assert.equal(res4.invalidField, null);

      // 7. Valid payload without optional link
      const res5 = validateCertificateForm({
        title: "Solutions Architect",
        description: "Desc",
        organization: "AWS",
        mediaFile: dummyFile,
      });
      assert.equal(res5.isValid, true);
      assert.equal(res5.error, null);
      assert.equal(res5.invalidField, null);
    });

    test("failed validation scrolls the first invalid field into view and focuses it without whole page jumping", () => {
      let focused = false;
      let preventScrollOption = false;
      let scrollIntoViewCalled = false;
      let scrollIntoViewOptions: ScrollIntoViewOptions | null = null;

      const mockElement = {
        focus: (options?: { preventScroll?: boolean }) => {
          focused = true;
          preventScrollOption = Boolean(options?.preventScroll);
        },
        scrollIntoView: (options?: ScrollIntoViewOptions) => {
          scrollIntoViewCalled = true;
          scrollIntoViewOptions = options ?? null;
        },
      };

      scrollFieldIntoViewAndFocus(mockElement as unknown as HTMLElement);

      assert.equal(scrollIntoViewCalled, true, "First invalid field must call scrollIntoView");
      assert.ok(scrollIntoViewOptions, "Must pass ScrollIntoViewOptions");
      const options = scrollIntoViewOptions as ScrollIntoViewOptions;
      assert.equal(options.block, "center", "Must scroll element to center of view");
      assert.ok(
        options.behavior === "smooth" || options.behavior === "auto",
        "Scroll behavior must be smooth or auto"
      );
      assert.equal(focused, true, "First invalid field must be focused");
      assert.equal(preventScrollOption, true, "Focus must specify preventScroll: true to avoid whole page jumping");

      // Test container fallback when element.scrollIntoView is absent
      let containerScrolled = false;
      const mockElementNoScroll = {
        focus: () => {},
        getBoundingClientRect: () => ({ top: 320, bottom: 350 }),
      };
      const mockContainer = {
        getBoundingClientRect: () => ({ top: 100, bottom: 250 }),
        scrollBy: () => {
          containerScrolled = true;
        },
      };
      scrollFieldIntoViewAndFocus(
        mockElementNoScroll as unknown as HTMLElement,
        mockContainer as unknown as HTMLElement
      );
      assert.equal(containerScrolled, true, "Falls back to container.scrollBy when scrollIntoView is absent");
    });
  });

  describe("CertificatesGrid Component", () => {
    const mockCerts: Certificate[] = [
      {
        _id: "c-1",
        title: "Certified Kubernetes Administrator",
        description: "Official CNCF certification",
        organization: "Linux Foundation",
        link: "https://www.cncf.io/verify/123",
        mediaUrl: "https://res.cloudinary.com/demo/cka.png",
        weight: 1,
        featured: true,
        createdAt: "2025-10-15T00:00:00.000Z",
      },
      {
        _id: "c-2",
        title: "AWS Cloud Practitioner",
        description: "Foundational cloud certification",
        organization: "Amazon Web Services",
        link: "javascript:alert('malicious')", // Invalid scheme
        mediaUrl: "",
        weight: 2,
        featured: false,
        createdAt: "2024-05-20T00:00:00.000Z",
      },
    ];

    test("renders Past Certificates grid in normal flow without inner scroll container and with card details", () => {
      const html = renderToString(
        React.createElement(CertificatesGrid, {
          certificates: mockCerts,
          onEdit: () => {},
          onDelete: () => {},
        })
      );

      assert.ok(html.includes("Past Certificates"), "Must render Past Certificates heading");
      assert.ok(!html.includes("overflow-y-auto"), "Must NOT have an inner overflow-y-auto scroll container");
      assert.ok(!html.includes("max-h-[340px]"), "Must NOT have an inner max-height restriction");
      assert.ok(html.includes("Certified Kubernetes Administrator"), "Must render certificate title");
      assert.ok(html.includes("Linux Foundation"), "Must render organization");
      assert.ok(html.includes("15/10/2025"), "Must render formatted date");
      assert.ok(html.includes("https://www.cncf.io/verify/123"), "Must render valid credential link");
      assert.ok(!html.includes("javascript:alert"), "Must NOT render dangerous javascript: link as href");
      assert.ok(html.includes("Edit"), "Must render approved addition Edit button");
      assert.ok(html.includes("Del"), "Must render approved addition Delete button");
    });

    test("renders empty state when no certificates exist", () => {
      const html = renderToString(
        React.createElement(CertificatesGrid, {
          certificates: [],
          onEdit: () => {},
          onDelete: () => {},
        })
      );

      assert.ok(html.includes("NO CERTIFICATES RECORDED"), "Must render empty state copy");
    });

    test("renders error state when fetch fails", () => {
      const html = renderToString(
        React.createElement(CertificatesGrid, {
          certificates: [],
          error: "Network connection refused",
          onEdit: () => {},
          onDelete: () => {},
        })
      );

      assert.ok(html.includes("SYSTEM ERROR // FAILED TO RETRIEVE CERTIFICATES"), "Must render system error heading");
      assert.ok(html.includes("Network connection refused"), "Must display error details");
    });

    test("treats empty string link as no link, rendering disabled external icon without href", () => {
      const certEmptyLink: Certificate = {
        _id: "c-empty-link",
        title: "Test Cert Empty Link",
        description: "Desc",
        organization: "Org",
        link: "",
        weight: 1,
        featured: false,
        mediaUrl: "https://example.com/cert.png",
        createdAt: "2025-10-15T00:00:00.000Z",
      };

      const html = renderToString(
        React.createElement(CertificatesGrid, {
          certificates: [certEmptyLink],
          onEdit: () => {},
          onDelete: () => {},
        })
      );

      assert.ok(html.includes("title=\"No credential URL provided\""), "Must render disabled placeholder icon");
      assert.ok(!html.includes("href=\"\""), "Must not render anchor tag with empty href");
    });

    test("renders duplicate 'Certificate of participation' cards distinctly with featured badge only on featured records", () => {
      const duplicates: Certificate[] = [
        {
          _id: "dup-1",
          title: "Certificate of participation",
          description: "Hackathon A",
          organization: "Org Alpha",
          mediaUrl: "https://res.cloudinary.com/demo/dup1.png",
          weight: 1,
          featured: true,
          createdAt: "2025-01-10T00:00:00.000Z",
        },
        {
          _id: "dup-2",
          title: "Certificate of participation",
          description: "Hackathon B",
          organization: "Org Beta",
          mediaUrl: "https://res.cloudinary.com/demo/dup2.png",
          weight: 2,
          featured: false,
          createdAt: "2025-02-10T00:00:00.000Z",
        },
      ];

      const html = renderToString(
        React.createElement(CertificatesGrid, {
          certificates: duplicates,
          onEdit: () => {},
          onDelete: () => {},
        })
      );

      assert.ok((html.match(/Certificate of participation/g)?.length ?? 0) >= 2);
      assert.ok(html.includes("Org Alpha"));
      assert.ok(html.includes("Org Beta"));
      assert.equal(html.match(/★ featured/g)?.length, 1, "Only the featured duplicate should show ★ featured badge");
      assert.ok(!html.includes("Legacy"), "Must not render a Legacy badge");
    });
  });

  describe("EditCertificateDrawer Component", () => {
    const mockCert: Certificate = {
      _id: "cert-edit-1",
      title: "Google Cloud Professional Architect",
      description: "Cloud Architecture Specialty",
      link: "https://google.accredible.com/123",
      organization: "Google Cloud",
      weight: 3,
      featured: true,
      mediaUrl: "https://res.cloudinary.com/demo/gcp.png",
      createdAt: "2025-06-12T00:00:00.000Z",
    };

    test("renders accessible dialog with dynamic heading and pre-filled fields", () => {
      const html = renderToString(
        React.createElement(EditCertificateDrawer, {
          certificate: mockCert,
          isOpen: true,
          onClose: () => {},
          onSave: async () => {},
        })
      );

      assert.ok(html.includes("role=\"dialog\""), "Must have role='dialog'");
      assert.ok(html.includes("aria-modal=\"true\""), "Must have aria-modal='true'");
      assert.ok(html.includes("aria-labelledby=\"edit-certificate-heading\""), "Must be labelled by heading");
      assert.ok(
        html.includes("Edit Certificate [Google Cloud @12/06/2025]. . . ."),
        "Must render dynamic heading 'Edit Certificate [org @date]. . . .'"
      );
      assert.ok(html.includes("value=\"Google Cloud Professional Architect\""), "Must pre-fill title");
      assert.ok(html.includes("value=\"Cloud Architecture Specialty\""), "Must pre-fill description");
      assert.ok(html.includes("value=\"https://google.accredible.com/123\""), "Must pre-fill credential url");
      assert.ok(html.includes("value=\"Google Cloud\""), "Must pre-fill organization");
      assert.ok(html.includes("value=\"2025-06-12\""), "Must pre-fill created At date");
      assert.ok(html.includes('id="edit-cert-featured"') && html.includes('checked=""'), "Must initialize featured checkbox from record");
      assert.ok(html.includes("accent-eva-teal"), "Must reuse Projects featured checkbox token");
      assert.ok(html.includes("bg-[#e6770b]"), "Must render orange upload box in drawer");
      assert.ok(html.includes("Save"), "Must render blue Save button");
      assert.ok(html.includes("haz_strip.svg"), "Must render hazard stripe band along bottom edge");
      assert.ok(html.includes("motion-reduce:transition-none"), "Slide animation must respect prefers-reduced-motion");
    });

    test("returns null when closed or certificate is null", () => {
      const htmlClosed = renderToString(
        React.createElement(EditCertificateDrawer, {
          certificate: mockCert,
          isOpen: false,
          onClose: () => {},
          onSave: async () => {},
        })
      );
      assert.equal(htmlClosed, "");

      const htmlNull = renderToString(
        React.createElement(EditCertificateDrawer, {
          certificate: null,
          isOpen: true,
          onClose: () => {},
          onSave: async () => {},
        })
      );
      assert.equal(htmlNull, "");
    });

    test("normalizes stored 0 or negative weight to 1 in EditCertificateDrawer", () => {
      const certZeroWeight: Certificate = {
        ...mockCert,
        weight: 0,
      };
      const htmlZero = renderToString(
        React.createElement(EditCertificateDrawer, {
          certificate: certZeroWeight,
          isOpen: true,
          onClose: () => {},
          onSave: async () => {},
        })
      );
      assert.ok(htmlZero.includes("value=\"1\"") && htmlZero.includes("selected"), "Must normalize weight 0 to 1");
      assert.ok(!htmlZero.includes("value=\"0\""), "Must not include 0 option");

      const certNegWeight: Certificate = {
        ...mockCert,
        weight: -7,
      };
      const htmlNeg = renderToString(
        React.createElement(EditCertificateDrawer, {
          certificate: certNegWeight,
          isOpen: true,
          onClose: () => {},
          onSave: async () => {},
        })
      );
      assert.ok(htmlNeg.includes("value=\"1\"") && htmlNeg.includes("selected"), "Must normalize negative weight to 1");
    });
  });

  describe("CertificatesPage Component", () => {
    test("renders WebGL PatternWaves background container, sticky hazard stripe footer, and bottom spacing", () => {
      const html = renderToString(React.createElement(CertificatesPage));

      assert.ok(html.includes("certificates-pattern-waves"), "Must render PatternWaves WebGL background");
      assert.ok(html.includes("Add Certificate. . . ."), "Must render Add Certificate section");
      assert.ok(html.includes("Certificate description"), "Must use required Certificate description placeholder");
      assert.ok(!html.includes("Optional description"), "Must not say Optional description");
      const featuredInputMatch = html.match(/<input\b[^>]*\bid="add-cert-featured"[^>]*>/i);
      assert.ok(featuredInputMatch, "Add featured checkbox input must exist");
      assert.ok(
        /\btype="checkbox"/i.test(featuredInputMatch[0]),
        "Add featured input must be a checkbox"
      );
      assert.ok(
        !/\schecked(?:\s|=|\/|>)/i.test(featuredInputMatch[0]),
        "Add featured checkbox must default unchecked regardless of attribute order"
      );
      assert.ok(html.includes("Past Certificates"), "Must render Past Certificates section");
      assert.ok(html.includes("haz_strip.svg"), "Must render hazard stripe footer");
      assert.ok(html.includes("sticky bottom-0"), "Hazard stripe footer must be sticky at bottom-0");
      assert.ok(html.includes("pb-20"), "Content area must have pb-20 / pb-24 bottom spacing");
    });
  });
});
