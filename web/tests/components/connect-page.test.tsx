import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { HeaderTitle } from "@/components/admin/HeaderTitle";
import { SocialLinksPanel } from "@/app/admin/connect/components/SocialLinksPanel";
import { ResumeUploadCard } from "@/app/admin/connect/components/ResumeUploadCard";
import { ContactMessagesSection } from "@/app/admin/connect/components/ContactMessagesSection";
import { ContactMessage, SiteSocialLink } from "@/lib/api/types";

describe("GET IN TOUCH (/admin/connect) Components & Theme Rules", () => {
  test("AdminSidebar links GET IN TOUCH to /admin/connect and HeaderTitle maps breadcrumb", () => {
    const sidebarHtml = renderToString(<AdminSidebar />);
    assert.match(sidebarHtml, /href="\/admin\/connect"/);
    assert.match(sidebarHtml, /GET IN TOUCH/);

    const headerSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/HeaderTitle.tsx"),
      "utf8"
    );
    assert.match(headerSrc, /connect:\s*"GET IN TOUCH"/);
    assert.ok(renderToString(<HeaderTitle />));
  });

  test("SocialLinksPanel keeps form outside AsciiLoader, renders list actions, and blocks unsafe hrefs", () => {
    const loadingHtml = renderToString(
      <SocialLinksPanel
        socials={[]}
        loading={true}
        error={null}
        isSubmitting={false}
        busySocialId={null}
        editingSocial={null}
        onStartEdit={() => {}}
        onCancelEdit={() => {}}
        onSubmit={async () => {}}
        onToggleVisible={async () => {}}
        onRequestDelete={() => {}}
        onRetry={() => {}}
      />
    );
    assert.match(loadingHtml, /data-testid="social-link-form"/);
    assert.match(loadingHtml, /data-testid="socials-loading-state"/);
    assert.match(loadingHtml, /SYNCING SOCIAL LINKS/);

    const socials: SiteSocialLink[] = [
      {
        id: "soc-1",
        _id: "soc-1",
        label: "GitHub",
        url: "https://github.com/cyberbee",
        platform: "github",
        icon: "github",
        order: 1,
        visible: true,
      },
      {
        id: "soc-2",
        _id: "soc-2",
        label: "Hidden Unsafe",
        url: "javascript:alert(1)",
        platform: "website",
        icon: "website",
        order: 2,
        visible: false,
      },
    ];

    const populatedHtml = renderToString(
      <SocialLinksPanel
        socials={socials}
        loading={false}
        error={null}
        isSubmitting={false}
        busySocialId={null}
        editingSocial={null}
        onStartEdit={() => {}}
        onCancelEdit={() => {}}
        onSubmit={async () => {}}
        onToggleVisible={async () => {}}
        onRequestDelete={() => {}}
        onRetry={() => {}}
      />
    );
    assert.match(populatedHtml, /VISIBLE/);
    assert.match(populatedHtml, /HIDDEN/);
    assert.match(populatedHtml, /ORD\.1/);
    assert.match(populatedHtml, /HIDE/);
    assert.match(populatedHtml, /SHOW/);
    assert.match(populatedHtml, /href="https:\/\/github\.com\/cyberbee"/);
    assert.doesNotMatch(populatedHtml, /href="javascript:/);

    const editingHtml = renderToString(
      <SocialLinksPanel
        socials={socials}
        loading={false}
        error={null}
        isSubmitting={false}
        busySocialId={null}
        editingSocial={socials[0]}
        onStartEdit={() => {}}
        onCancelEdit={() => {}}
        onSubmit={async () => {}}
        onToggleVisible={async () => {}}
        onRequestDelete={() => {}}
        onRetry={() => {}}
      />
    );
    const hideBtnMatch = editingHtml.match(/<button\b[^>]*aria-label="Hide GitHub"[^>]*>/i);
    assert.ok(hideBtnMatch, "Hide button for editing row must exist");
    assert.ok(/\bdisabled(?:=""|\s|>)/i.test(hideBtnMatch[0]), "Visibility toggle must be disabled while editing that row");
    assert.ok(hideBtnMatch[0].includes("title="), "Disabled visibility toggle must explain why via title");

    const showOtherMatch = editingHtml.match(/<button\b[^>]*aria-label="Show Hidden Unsafe"[^>]*>/i);
    assert.ok(showOtherMatch, "Show button for non-editing row must exist");
    assert.ok(!/\bdisabled(?:=""|\s|>)/i.test(showOtherMatch[0]), "Non-editing row toggle must remain enabled");
  });

  test("ResumeUploadCard trusts extensionless Cloudinary URLs, never renders PDF inside <img>, and handles empty state", () => {
    const emptyHtml = renderToString(
      <ResumeUploadCard
        resume={{ url: null, fileName: "resume.pdf", updatedAt: null }}
        loading={false}
        error={null}
        isUploading={false}
        isRemoving={false}
        onUploadFile={async () => {}}
        onRequestRemove={() => {}}
        onRetry={() => {}}
      />
    );
    assert.match(emptyHtml, /No resume uploaded/);
    assert.doesNotMatch(emptyHtml, /Open PDF/);

    const uploadedHtml = renderToString(
      <ResumeUploadCard
        resume={{
          url: "https://res.cloudinary.com/demo/raw/upload/portfolio/site_config/resume/resume_date_1",
          fileName: "my-cv.pdf",
          updatedAt: "2026-12-22T12:00:00.000Z",
        }}
        loading={false}
        error={null}
        isUploading={false}
        isRemoving={false}
        onUploadFile={async () => {}}
        onRequestRemove={() => {}}
        onRetry={() => {}}
      />
    );
    assert.match(uploadedHtml, /Uploaded/);
    assert.match(uploadedHtml, /my-cv\.pdf/);
    assert.match(uploadedHtml, /Open PDF ↗/);
    assert.match(
      uploadedHtml,
      /href="https:\/\/res\.cloudinary\.com\/demo\/raw\/upload\/portfolio\/site_config\/resume\/resume_date_1"/
    );
    assert.doesNotMatch(uploadedHtml, /<img/);
    assert.match(uploadedHtml, /Replace/);
    assert.match(uploadedHtml, /Remove/);
  });

  test("ContactMessagesSection renders empty state, unread triage controls, and encoded mailto reply link", () => {
    const emptyHtml = renderToString(
      <ContactMessagesSection
        messages={[]}
        unreadCount={0}
        loading={false}
        error={null}
        busyMessageId={null}
        onToggleRead={async () => {}}
        onRequestDelete={() => {}}
        onRetry={() => {}}
      />
    );
    assert.match(emptyHtml, /data-testid="messages-empty-state"/);

    const msgs: ContactMessage[] = [
      {
        id: "msg-1",
        _id: "msg-1",
        name: "Shinji",
        email: "shinji+eva@nerv.example",
        message: "Checking in on portfolio contact.",
        read: false,
        createdAt: "2026-12-22T10:15:00.000Z",
      },
      {
        id: "msg-2",
        _id: "msg-2",
        name: "Rei",
        email: "rei@nerv.example",
        message: "Already read message.",
        read: true,
        createdAt: "2026-12-21T08:00:00.000Z",
      },
    ];

    const listHtml = renderToString(
      <ContactMessagesSection
        messages={msgs}
        unreadCount={1}
        loading={false}
        error={null}
        busyMessageId={null}
        onToggleRead={async () => {}}
        onRequestDelete={() => {}}
        onRetry={() => {}}
      />
    );
    assert.match(listHtml, /1 unread/);
    assert.match(listHtml, /UNREAD/);
    assert.match(listHtml, /Mark Read/);
    assert.match(listHtml, /Mark Unread/);
    assert.match(listHtml, /href="mailto:shinji%2Beva%40nerv\.example"/);
    assert.match(listHtml, /Reply ↗/);
    assert.match(listHtml, /Checking in on portfolio contact\./);
  });

  test("new connect route and service contain zero raw #hex or rgb( literals", () => {
    const connectFiles = [
      "src/lib/api/connectService.ts",
      "src/app/admin/connect/utils.ts",
      "src/app/admin/connect/page.tsx",
      "src/app/admin/connect/components/SocialLinksPanel.tsx",
      "src/app/admin/connect/components/ResumeUploadCard.tsx",
      "src/app/admin/connect/components/ContactMessagesSection.tsx",
    ];
    for (const rel of connectFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, `${rel} must not contain raw hex color literals`);
      assert.doesNotMatch(src, /rgba?\(/i, `${rel} must not contain raw rgb()/rgba() literals`);
    }
  });
});
