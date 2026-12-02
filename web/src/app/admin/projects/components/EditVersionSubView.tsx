"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CreateVersionInput,
  GalleryMetaItem,
  ProjectContributorInput,
  ProjectStatus,
  SocialLink,
  UpdateVersionInput,
  VersionFiles,
} from "@/lib/api/types";
import {
  appendProjectVersion,
  getProjectBySlug,
  updateProjectVersion,
} from "@/lib/api/projectService";
import {
  EditVersionSubViewProps,
  MediaPaneMode,
  ProjectMediaTab,
  StagedGalleryEntry,
} from "../contracts";
import {
  formatChangelogLines,
  formatDateForInput,
  formatUploadErrorMessage,
  parseChangelogLines,
  parseDateInput,
  PROJECT_STATUS_OPTIONS,
  validateGalleryCaption,
  validateGalleryTags,
  validateSocialLinks,
  validateVersionForm,
} from "../utils";
import { buildGalleryHandlers } from "../galleryActions";
import PeoplePicker from "./PeoplePicker";
import ProjectMediaManager from "./ProjectMediaManager";
import SocialLinksInput from "./SocialLinksInput";
import VersionRowsList from "./VersionRowsList";

export function EditVersionSubView({
  project,
  version,
  availablePeople,
  onPersonCreated,
  onSelectBaseProject,
  onSelectSiblingVersion,
  onDeleteVersion,
  onSaved,
  onDirtyChange,
  onNotice,
}: EditVersionSubViewProps) {
  const isCreating = !version?._id;

  const [versionTag, setVersionTag] = useState(version?.versionTag ?? "");
  const [changelogText, setChangelogText] = useState(
    formatChangelogLines(version?.changelog)
  );
  const [status, setStatus] = useState<ProjectStatus | "">(
    version?.status ?? ""
  );
  const [startDateInput, setStartDateInput] = useState(
    formatDateForInput(version?.startDate)
  );
  const [endDateInput, setEndDateInput] = useState(
    formatDateForInput(version?.endDate)
  );
  const [isOngoing, setIsOngoing] = useState(
    version ? !version.endDate : false
  );
  const [githubLink, setGithubLink] = useState(version?.githubLink ?? "");
  const [deployedLink, setDeployedLink] = useState(version?.deployedLink ?? "");
  const [isLatest, setIsLatest] = useState(Boolean(version?.isLatest));
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(
    version?.socialLinks ?? []
  );
  const [contributors, setContributors] = useState<ProjectContributorInput[]>(() =>
    (version?.contributors ?? []).map((c) => ({
      contributor: c._id,
      role: c.role ?? undefined,
    }))
  );

  // Media state
  const [mediaMode, setMediaMode] = useState<MediaPaneMode>(
    isCreating ? "upload" : "preview"
  );
  const [mediaTab, setMediaTab] = useState<ProjectMediaTab>("image");
  const [stagedImage, setStagedImage] = useState<File | null>(null);
  const [stagedVideo, setStagedVideo] = useState<File | null>(null);
  const [stagedThreeD, setStagedThreeD] = useState<File | null>(null);
  const [stagedGallery, setStagedGallery] = useState<StagedGalleryEntry[]>([]);

  const galleryUrlsRef = useRef<string[]>([]);
  useEffect(() => {
    galleryUrlsRef.current = stagedGallery.map((g) => g.previewUrl);
  }, [stagedGallery]);
  useEffect(() => {
    return () => {
      for (const url of galleryUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isGalleryBusy, setIsGalleryBusy] = useState(false);

  const galleryHandlers = buildGalleryHandlers({
    target: {
      kind: "version",
      slug: project.slug,
      versionId: version?._id ?? "",
    },
    setBusy: setIsGalleryBusy,
    onAuthoritativeProject: async (updated) => {
      await onSaved(updated, version?._id);
    },
    onNotice,
  });

  const markDirty = () => {
    onDirtyChange(true);
  };

  const handleStageGalleryAdd = (files: File[]) => {
    const entries: StagedGalleryEntry[] = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      tags: [],
      caption: "",
    }));
    setStagedGallery((prev) => [...prev, ...entries]);
    markDirty();
  };

  const handleStageGalleryRemove = (id: string) => {
    setStagedGallery((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
    markDirty();
  };

  const handleStageGalleryMetaChange = (
    id: string,
    meta: { tags?: string[]; caption?: string }
  ) => {
    setStagedGallery((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              tags: meta.tags ?? item.tags,
              caption: meta.caption ?? item.caption,
            }
          : item
      )
    );
    markDirty();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validation = validateVersionForm({
      versionTag,
      startDateInput,
      endDateInput,
      isOngoing,
      githubLink,
      deployedLink,
    });

    if (!validation.isValid) {
      const msg = validation.error || "Please verify version fields.";
      setFormError(msg);
      onNotice({ type: "error", message: msg });
      return;
    }

    const socialRes = validateSocialLinks(socialLinks);
    if (!socialRes.isValid) {
      const msg = socialRes.error || "Invalid social link.";
      setFormError(msg);
      onNotice({ type: "error", message: msg });
      return;
    }

    const changelog = parseChangelogLines(changelogText);
    const startParsed = startDateInput.trim() ? parseDateInput(startDateInput) : null;
    const endParsed =
      !isOngoing && endDateInput.trim() ? parseDateInput(endDateInput) : null;

    // Validate optional gallery staging ONLY when creating a new version
    const galleryMeta: GalleryMetaItem[] = [];
    if (isCreating && stagedGallery.length > 0) {
      for (let i = 0; i < stagedGallery.length; i += 1) {
        const entry = stagedGallery[i];
        const tagRes = validateGalleryTags(entry.tags);
        if (!tagRes.valid) {
          const msg = `Gallery image #${i + 1}: ${tagRes.error}`;
          setFormError(msg);
          onNotice({ type: "error", message: msg });
          return;
        }
        const capRes = validateGalleryCaption(entry.caption);
        if (!capRes.valid) {
          const msg = `Gallery image #${i + 1}: ${capRes.error}`;
          setFormError(msg);
          onNotice({ type: "error", message: msg });
          return;
        }
        galleryMeta.push({ tags: tagRes.tags, caption: capRes.caption });
      }
    }

    setIsSaving(true);
    try {
      if (isCreating) {
        const createPayload: CreateVersionInput = {
          versionTag: versionTag.trim(),
          changelog,
          status: status || undefined,
          isLatest,
          startDate: startParsed?.isoString,
          endDate: endParsed?.isoString,
          githubLink: githubLink.trim() || undefined,
          deployedLink: deployedLink.trim() || undefined,
          socialLinks: socialRes.links.length > 0 ? socialRes.links : undefined,
          contributors: contributors.length > 0 ? contributors : undefined,
          galleryMeta: stagedGallery.length > 0 ? galleryMeta : undefined,
        };
        const files: VersionFiles = {
          image: stagedImage ?? undefined,
          videoDemo: stagedVideo ?? undefined,
          threeDModel: stagedThreeD ?? undefined,
          galleryImages:
            stagedGallery.length > 0
              ? stagedGallery.map((g) => g.file)
              : undefined,
        };
        const res = await appendProjectVersion(project.slug, createPayload, files);
        let updatedProject = res.data;
        if (!updatedProject || !Array.isArray(updatedProject.versions)) {
          const fresh = await getProjectBySlug(project.slug, { admin: true });
          updatedProject = fresh.data;
        }
        if (updatedProject) {
          const createdVer = (updatedProject.versions || []).find(
            (v) => v.versionTag === versionTag.trim()
          );
          onDirtyChange(false);
          await onSaved(updatedProject, createdVer?._id);
          onNotice({
            type: "success",
            message: `Version "${versionTag.trim()}" created.`,
          });
        }
      } else if (version?._id) {
        // PUT /projects/:slug/versions/:versionId MUST NEVER attach gallery files
        const updatePayload: UpdateVersionInput = {
          versionTag: versionTag.trim(),
          changelog,
          status: status || null,
          isLatest,
          startDate: startParsed?.isoString ?? "",
          endDate: isOngoing ? "" : endParsed?.isoString ?? "",
          githubLink: githubLink.trim(),
          deployedLink: deployedLink.trim(),
          socialLinks: socialRes.links,
          contributors,
        };
        const files: Omit<VersionFiles, "galleryImages"> = {
          image: stagedImage ?? undefined,
          videoDemo: stagedVideo ?? undefined,
          threeDModel: stagedThreeD ?? undefined,
        };
        const res = await updateProjectVersion(
          project.slug,
          version._id,
          updatePayload,
          files
        );
        let updatedProject = res.data;
        if (!updatedProject || !Array.isArray(updatedProject.versions)) {
          const fresh = await getProjectBySlug(project.slug, { admin: true });
          updatedProject = fresh.data;
        }
        if (updatedProject) {
          onDirtyChange(false);
          await onSaved(updatedProject, version._id);
          onNotice({
            type: "success",
            message: `Version "${versionTag.trim()}" updated.`,
          });
        }
      }
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : "Failed to save version.";
      const msg = formatUploadErrorMessage(rawMsg);
      setFormError(msg);
      onNotice({ type: "error", message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="edit-version-subview">
      {/* Header matching edit projects ver.png */}
      <div className="pb-4 border-b border-white/15">
        <h2
          id="edit-project-heading"
          className="text-2xl sm:text-3xl font-exo2 font-normal tracking-wide text-white"
        >
          {`Edit Project (${project.slug}) ${
            isCreating ? "new-version" : version?.versionTag
          }. . . .`}
        </h2>
        {formError && (
          <div
            role="alert"
            className="mt-2 px-3 py-1.5 bg-[#1c0000]/90 border border-eva-red text-eva-red font-mono text-xs"
          >
            {formError}
          </div>
        )}
      </div>

      {/* Body (scrolling handled by SideDrawer) */}
      <div className="space-y-8 pb-4">
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column Fields */}
            <div className="lg:col-span-7 space-y-4 font-mono text-sm">
              {/* version Tag */}
              <div className="flex items-center gap-3">
                <label htmlFor="ver-tag-input" className="text-white w-28 shrink-0">
                  version Tag :
                </label>
                <input
                  id="ver-tag-input"
                  type="text"
                  value={versionTag}
                  onChange={(e) => {
                    setVersionTag(e.target.value);
                    markDirty();
                  }}
                  disabled={isSaving}
                  placeholder="1.0.0"
                  className="w-full bg-transparent border-b border-white/60 px-1 py-1 text-white focus:outline-none focus:border-eva-teal"
                />
              </div>

              {/* change log (1 entry per line) */}
              <div className="flex items-start gap-3">
                <label htmlFor="ver-changelog-input" className="text-white w-28 shrink-0 pt-1">
                  change log :
                </label>
                <div className="w-full space-y-1">
                  <textarea
                    id="ver-changelog-input"
                    rows={3}
                    value={changelogText}
                    onChange={(e) => {
                      setChangelogText(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving}
                    placeholder="One changelog entry per line..."
                    className="w-full bg-black/35 border-b border-white/60 px-2 py-1 text-white text-xs focus:outline-none focus:border-eva-teal resize-y"
                  />
                  <span className="block text-[10px] text-white/65">
                    1 entry per line (saved as changelog[])
                  </span>
                </div>
              </div>

              {/* status (NO featured field per backend contract) */}
              <div className="flex items-center gap-3">
                <label htmlFor="ver-status-select" className="text-white w-28 shrink-0">
                  status:
                </label>
                <select
                  id="ver-status-select"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as ProjectStatus | "");
                    markDirty();
                  }}
                  disabled={isSaving}
                  className="bg-black border border-white/40 text-white text-xs px-2.5 py-1 focus:outline-none focus:border-eva-teal"
                >
                  <option value="">— Inherit / None —</option>
                  {PROJECT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* start date & end date [ongoing] */}
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <label htmlFor="ver-start-date" className="text-white w-28 shrink-0">
                    start date
                  </label>
                  <input
                    id="ver-start-date"
                    type="text"
                    value={startDateInput}
                    onChange={(e) => {
                      setStartDateInput(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving}
                    placeholder="dd/mm/yyyy"
                    className="w-36 bg-black/60 border border-white/40 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-eva-teal"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="ver-end-date" className="text-white w-28 shrink-0">
                    end date
                  </label>
                  <input
                    id="ver-end-date"
                    type="text"
                    value={isOngoing ? "" : endDateInput}
                    onChange={(e) => {
                      setEndDateInput(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving || isOngoing}
                    placeholder={isOngoing ? "ongoing" : "dd/mm/yyyy"}
                    className="w-36 bg-black/60 border border-white/40 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-eva-teal disabled:opacity-45"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isOngoing;
                      setIsOngoing(next);
                      if (next) setEndDateInput("");
                      markDirty();
                    }}
                    disabled={isSaving}
                    aria-pressed={isOngoing}
                    className={`px-2 py-0.5 border text-xs cursor-pointer ${
                      isOngoing
                        ? "bg-eva-lime text-black border-eva-lime font-bold"
                        : "bg-black/70 text-white/75 border-white/40"
                    }`}
                  >
                    ongoing
                  </button>
                </div>
              </div>

              {/* github & deployed link */}
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <label htmlFor="ver-github-input" className="text-white w-28 shrink-0">
                    github:
                  </label>
                  <input
                    id="ver-github-input"
                    type="url"
                    value={githubLink}
                    onChange={(e) => {
                      setGithubLink(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving}
                    placeholder="https://github.com/..."
                    className="w-full bg-transparent border-b border-white/60 px-1 py-1 text-white text-xs focus:outline-none focus:border-eva-teal"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label htmlFor="ver-deployed-input" className="text-white w-28 shrink-0">
                    deployed link:
                  </label>
                  <input
                    id="ver-deployed-input"
                    type="url"
                    value={deployedLink}
                    onChange={(e) => {
                      setDeployedLink(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving}
                    placeholder="https://..."
                    className="w-full bg-transparent border-b border-white/60 px-1 py-1 text-white text-xs focus:outline-none focus:border-eva-teal"
                  />
                </div>
              </div>

              {/* Green latest toggle button matching edit projects ver.png */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsLatest((prev) => !prev);
                    markDirty();
                  }}
                  disabled={isSaving}
                  aria-pressed={isLatest}
                  className={`px-5 py-1.5 font-mono text-xs uppercase border transition-colors cursor-pointer ${
                    isLatest
                      ? "bg-eva-lime text-black border-eva-lime font-bold"
                      : "bg-black/60 text-white/80 border-white/45 hover:border-eva-lime"
                  }`}
                >
                  latest {isLatest ? "✓" : ""}
                </button>
              </div>

              {/* Social Links */}
              <SocialLinksInput
                links={socialLinks}
                onChange={(next) => {
                  setSocialLinks(next);
                  markDirty();
                }}
                disabled={isSaving}
              />

              {/* Contributors */}
              <PeoplePicker
                people={availablePeople}
                selectedContributors={contributors}
                onChange={(next) => {
                  setContributors(next);
                  markDirty();
                }}
                onPersonCreated={onPersonCreated}
                disabled={isSaving}
              />
            </div>

            {/* Right Column Media Pane */}
            <div className="lg:col-span-5">
              <ProjectMediaManager
                mode={mediaMode}
                onModeChange={setMediaMode}
                activeTab={mediaTab}
                onTabChange={setMediaTab}
                imageUrl={version?.image}
                videoUrl={version?.videoDemo}
                threeDFileUrl={version?.threeDFileUrl}
                gallery={version?.gallery ?? []}
                stagedImage={stagedImage}
                stagedVideo={stagedVideo}
                stagedThreeD={stagedThreeD}
                onStageImage={(f) => {
                  setStagedImage(f);
                  markDirty();
                }}
                onStageVideo={(f) => {
                  setStagedVideo(f);
                  markDirty();
                }}
                onStageThreeD={(f) => {
                  setStagedThreeD(f);
                  markDirty();
                }}
                onGalleryUpload={galleryHandlers.onGalleryUpload}
                onGalleryUpdateItem={galleryHandlers.onGalleryUpdateItem}
                onGalleryReorder={galleryHandlers.onGalleryReorder}
                onGalleryDeleteItem={galleryHandlers.onGalleryDeleteItem}
                isGalleryBusy={isGalleryBusy}
                allowCreateGalleryStaging={isCreating}
                stagedGallery={stagedGallery}
                onStageGalleryAdd={handleStageGalleryAdd}
                onStageGalleryRemove={handleStageGalleryRemove}
                onStageGalleryMetaChange={handleStageGalleryMetaChange}
                disabled={isSaving}
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isSaving || isGalleryBusy}
              className="px-8 py-2 bg-[#1740A2] hover:bg-[#1f4dc2] text-white font-mono text-sm uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>

        {/* Bottom Version Stack: Ver Base + Sibling Versions */}
        <VersionRowsList
          project={project}
          includeBaseRow={true}
          excludeVersionId={version?._id ?? null}
          onSelectBase={onSelectBaseProject}
          onSelectVersion={onSelectSiblingVersion}
          onDeleteVersion={onDeleteVersion}
          disabled={isSaving || isGalleryBusy}
        />
      </div>
    </div>
  );
}

export default EditVersionSubView;
