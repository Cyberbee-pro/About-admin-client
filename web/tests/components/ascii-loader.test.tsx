import { describe, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import { ASCII_LOADER_FRAMES, AsciiLoader } from "@/components/AsciiLoader";
import { SkillsList } from "@/app/admin/skills-achievements/components/SkillsList";
import { AchievementsList } from "@/app/admin/skills-achievements/components/AchievementsList";
import { SkillUploadBox } from "@/app/admin/skills-achievements/components/SkillUploadBox";
import { CertificatesGrid } from "@/app/admin/certificates/components/CertificatesGrid";
import { CertificateUploadBox } from "@/app/admin/certificates/components/CertificateUploadBox";
import { ExperiencesGrid } from "@/app/admin/experiences/components/ExperiencesGrid";
import { PastProjectsGrid } from "@/app/admin/projects/components/PastProjectsGrid";
import { ProfileDetails } from "@/app/admin/overview/components/ProfileDetails";
import { TopSkillsCard } from "@/app/admin/overview/components/TopSkillsCard";
import { ProfileAvatarCard } from "@/app/admin/overview/components/ProfileAvatarCard";
import AdminLogsPage from "@/app/admin/logs/page";

function assertUniformWhiteLoaderHtml(html: string, contextName: string) {
  assert.ok(html.includes('role="status"'), `${contextName} must render role="status"`);
  assert.ok(html.includes('aria-live="polite"'), `${contextName} must set aria-live="polite"`);
  assert.ok(html.includes("data-ascii-loader"), `${contextName} must use canonical AsciiLoader`);
  assert.ok(html.includes("data-ascii-skeleton"), `${contextName} must render AsciiSkeleton`);
  assert.ok(html.includes("tabular-nums"), `${contextName} must enforce tabular-nums alignment`);
  assert.ok(
    html.includes("color:var(--foreground)"),
    `${contextName} must enforce uniform white foreground color`
  );
  assert.ok(
    html.includes("--ascii-skeleton:var(--foreground)") &&
      html.includes("--ascii-accent:var(--foreground)"),
    `${contextName} must override ascii-reveal tokens to uniform white`
  );
  assert.strictEqual(
    /eva-lime|text-green-|text-emerald-|#52d053/i.test(html),
    false,
    `${contextName} must not contain any green color overrides in loader markup`
  );
}

describe("Uniform White AsciiLoader & Consolidated Admin Loaders", () => {
  test("AsciiLoader renders deterministic white ASCII frame, accessibility attrs, and all variants", () => {
    for (const variant of ["list", "panel", "overlay", "viewport", "inline"] as const) {
      const html = renderToString(
        <AsciiLoader
          variant={variant}
          label="SYNCING TELEMETRY..."
          subtitle="Standby"
        />
      );
      assertUniformWhiteLoaderHtml(html, `AsciiLoader(${variant})`);
      assert.ok(
        html.includes(ASCII_LOADER_FRAMES[0]),
        `AsciiLoader(${variant}) must render initial ASCII grid frame`
      );
      assert.ok(
        html.includes("SYNCING TELEMETRY..."),
        `AsciiLoader(${variant}) must display label`
      );
    }
  });

  test("all admin loading components consolidate onto uniform white AsciiLoader", () => {
    const cases: Array<{ name: string; element: React.ReactElement }> = [
      {
        name: "SkillsList",
        element: (
          <SkillsList
            skills={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "AchievementsList",
        element: (
          <AchievementsList
            achievements={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "SkillUploadBox(isUploading)",
        element: (
          <SkillUploadBox
            onFileSelect={() => {}}
            isUploading={true}
          />
        ),
      },
      {
        name: "CertificatesGrid",
        element: (
          <CertificatesGrid
            certificates={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "CertificateUploadBox(isUploading)",
        element: (
          <CertificateUploadBox
            onFileSelect={() => {}}
            isUploading={true}
          />
        ),
      },
      {
        name: "ExperiencesGrid",
        element: (
          <ExperiencesGrid
            experiences={[]}
            loading={true}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "PastProjectsGrid",
        element: (
          <PastProjectsGrid
            projects={[]}
            loading={true}
            error={null}
            onRetry={() => {}}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        ),
      },
      {
        name: "ProfileDetails",
        element: <ProfileDetails />,
      },
      {
        name: "TopSkillsCard",
        element: <TopSkillsCard />,
      },
      {
        name: "ProfileAvatarCard",
        element: <ProfileAvatarCard isLoading={true} />,
      },
      {
        name: "AdminLogsPage",
        element: <AdminLogsPage />,
      },
    ];

    for (const c of cases) {
      const html = renderToString(c.element);
      assertUniformWhiteLoaderHtml(html, c.name);
    }
  });
});
