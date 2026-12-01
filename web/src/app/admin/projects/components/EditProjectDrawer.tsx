"use client";

import React, { useState } from "react";
import {
  Person,
  Project,
  ProjectContributorInput,
  ProjectFiles,
  ProjectHost,
  ProjectStatus,
  ProjectVersion,
  Skill,
  SocialLink,
  UpdateProjectInput,
} from "@/lib/api/types";
import { SideDrawer } from "@/components/admin/SideDrawer";
import SkillsMultiSelect from "@/app/admin/experiences/components/SkillsMultiSelect";
import DeleteConfirmModal from "@/app/admin/skills-achievements/components/DeleteConfirmModal";
import {
  deleteProjectVersion,
  updateProject,
} from "@/lib/api/projectService";
import {
  EditProjectDrawerProps,
  MediaPaneMode,
  ProjectMediaTab,
} from "../contracts";
import {
  buildThreeDModelUpdatePayload,
  formatDateForInput,
  formatUploadErrorMessage,
  parseDateInput,
  PROJECT_STATUS_OPTIONS,
  validateProjectForm,
  validateSocialLinks,
} from "../utils";
import { buildGalleryHandlers } from "../galleryActions";
import EditVersionSubView from "./EditVersionSubView";
import HostForkControls from "./HostForkControls";
import PeoplePicker from "./PeoplePicker";
import ProjectMediaManager from "./ProjectMediaManager";
import SocialLinksInput from "./SocialLinksInput";
import VersionRowsList from "./VersionRowsList";

interface BaseProjectEditorProps {
  project: Project;
  availableSkills: Skill[];
  availablePeople: Person[];
  existingCategories: string[];
  onPersonCreated: (person: Person) => void;
  onSelectVersion: (version: ProjectVersion) => void;
  onAddNewVersion: () => void;
  onDeleteVersion: (version: ProjectVersion) => void;
  onSaved: (updated: Project) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  onCloseRequest: () => void;
  onNotice: (notice: { type: "success" | "error"; message: string }) => void;
}

function BaseProjectEditor({
  project,
  availableSkills,
  availablePeople,
  existingCategories,
  onPersonCreated,
  onSelectVersion,
  onAddNewVersion,
  onDeleteVersion,
  onSaved,
  onDirtyChange,
  onCloseRequest,
  onNotice,
}: BaseProjectEditorProps) {
  const [title, setTitle] = useState(project.title ?? "");
  const [description, setDescription] = useState(project.description ?? "");
  const [category, setCategory] = useState(project.category ?? "");
  const [tags, setTags] = useState<string[]>(project.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [skills, setSkills] = useState<string[]>(project.skills ?? []);
  const [status, setStatus] = useState<ProjectStatus>(project.status ?? "planning");
  const [featured, setFeatured] = useState(Boolean(project.featured));

  const [startDateInput, setStartDateInput] = useState(
    formatDateForInput(project.startDate)
  );
  const [endDateInput, setEndDateInput] = useState(
    formatDateForInput(project.endDate)
  );
  const [isOngoing, setIsOngoing] = useState(!project.endDate);

  const [host, setHost] = useState<ProjectHost>(project.host ?? "self");
  const [hostedBy, setHostedBy] = useState<string[]>(() =>
    (project.hostedBy ?? []).map((p) => p._id)
  );
  const [forkedFrom, setForkedFrom] = useState(project.forkedFrom ?? "");

  const [githubLink, setGithubLink] = useState(project.githubLink ?? "");
  const [deployedLink, setDeployedLink] = useState(project.deployedLink ?? "");
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(
    project.socialLinks ?? []
  );
  const [contributors, setContributors] = useState<ProjectContributorInput[]>(() =>
    (project.contributors ?? []).map((c) => ({
      contributor: c._id,
      role: c.role ?? undefined,
    }))
  );

  // Media staging matching edit projects.png (default Upload + Image tab)
  const [mediaMode, setMediaMode] = useState<MediaPaneMode>("upload");
  const [mediaTab, setMediaTab] = useState<ProjectMediaTab>("image");
  const [stagedImage, setStagedImage] = useState<File | null>(null);
  const [stagedVideo, setStagedVideo] = useState<File | null>(null);
  const [stagedThreeD, setStagedThreeD] = useState<File | null>(null);
  const [threeDSettings, setThreeDSettings] = useState<{
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  }>(() => ({
    initialRotation: project.threeDModel?.initialRotation ?? [0, 0, 0],
    enableExplodedView: Boolean(project.threeDModel?.enableExplodedView),
  }));

  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isGalleryBusy, setIsGalleryBusy] = useState(false);

  const galleryHandlers = buildGalleryHandlers({
    target: { kind: "project", slug: project.slug },
    setBusy: setIsGalleryBusy,
    onAuthoritativeProject: onSaved,
    onNotice,
  });

  const markDirty = () => onDirtyChange(true);

  const handleAddTag = () => {
    const trimmed = tagDraft.trim();
    if (!trimmed) return;
    if (!tags.includes(trimmed)) {
      setTags((prev) => [...prev, trimmed]);
      markDirty();
    }
    setTagDraft("");
  };

  const handleRemoveTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
    markDirty();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validation = validateProjectForm({
      title,
      category,
      description,
      startDateInput,
      endDateInput,
      isOngoing,
      hasCoverImage: Boolean(stagedImage || project.image),
      host,
      hostedBy,
      forkedFrom,
      githubLink,
      deployedLink,
    });

    if (!validation.isValid) {
      const msg = validation.error || "Please check required fields.";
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

    const startParsed = parseDateInput(startDateInput);
    const endParsed =
      !isOngoing && endDateInput.trim() ? parseDateInput(endDateInput) : null;

    const threeDPayload = stagedThreeD
      ? {
          initialRotation: threeDSettings.initialRotation,
          enableExplodedView: threeDSettings.enableExplodedView,
        }
      : buildThreeDModelUpdatePayload(project.threeDModel?.fileUrl, threeDSettings);

    const payload: UpdateProjectInput = {
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      tags,
      skills,
      status,
      featured,
      startDate: startParsed.isoString,
      // Empty string signals clear when ongoing or blank
      endDate: isOngoing ? "" : endParsed?.isoString ?? "",
      host,
      hostedBy: host === "people" ? hostedBy : undefined,
      forkedFrom: forkedFrom.trim() ? forkedFrom.trim() : null,
      githubLink: githubLink.trim(),
      deployedLink: deployedLink.trim(),
      socialLinks: socialRes.links,
      contributors,
      threeDModel: threeDPayload,
    };

    const files: Omit<ProjectFiles, "galleryImages"> = {
      image: stagedImage ?? undefined,
      videoDemo: stagedVideo ?? undefined,
      threeDModel: stagedThreeD ?? undefined,
    };

    setIsSaving(true);
    try {
      const res = await updateProject(project._id, payload, files);
      if (res.data) {
        onDirtyChange(false);
        await onSaved(res.data);
        onNotice({
          type: "success",
          message: `Project "${res.data.title}" saved.`,
        });
      }
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : "Failed to save project.";
      const msg = formatUploadErrorMessage(rawMsg);
      setFormError(msg);
      onNotice({ type: "error", message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="edit-base-project-view">
      {/* Header: Edit Project (slug). . . . */}
      <div className="pb-4 border-b border-white/15 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2
            id="edit-project-heading"
            className="text-2xl sm:text-3xl font-exo2 font-normal tracking-wide text-white truncate"
          >
            {`Edit Project (${project.slug}). . . .`}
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

        <button
          type="button"
          onClick={onCloseRequest}
          disabled={isSaving}
          aria-label="Close drawer"
          className="px-2.5 py-1 bg-black/45 border border-white/35 hover:border-white text-white font-mono text-xs uppercase shrink-0 cursor-pointer disabled:opacity-50"
        >
          [Close]
        </button>
      </div>

      {/* Body (scrolling handled by SideDrawer) */}
      <div className="space-y-8 pb-4">
        <form onSubmit={handleSave} noValidate className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column Metadata */}
            <div className="lg:col-span-7 space-y-4 font-mono text-sm">
              {/* Title */}
              <div className="flex items-center gap-3">
                <label htmlFor="edit-project-title" className="text-white w-28 shrink-0">
                  Title:
                </label>
                <input
                  id="edit-project-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    markDirty();
                  }}
                  disabled={isSaving}
                  className="w-full bg-transparent border-b border-white/60 px-1 py-1 text-white focus:outline-none focus:border-eva-teal"
                />
              </div>

              {/* slug: [locked after create] */}
              <div className="flex items-center gap-3 text-xs">
                <span className="text-white w-28 shrink-0">slug:</span>
                <span
                  data-testid="edit-locked-slug"
                  className="px-2 py-0.5 bg-black/45 border border-white/25 text-white/85"
                >
                  {project.slug}
                </span>
                <span className="text-white/65">[locked after create]</span>
              </div>

              {/* Description */}
              <div className="flex items-start gap-3">
                <label
                  htmlFor="edit-project-description"
                  className="text-white w-28 shrink-0 pt-1"
                >
                  Description:
                </label>
                <textarea
                  id="edit-project-description"
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    markDirty();
                  }}
                  disabled={isSaving}
                  className="w-full bg-black/35 border-b border-white/60 px-2 py-1 text-white focus:outline-none focus:border-eva-teal resize-y"
                />
              </div>

              {/* Category + [existing v] */}
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="edit-project-category" className="text-white w-28 shrink-0">
                  category:
                </label>
                <div className="flex-1 flex flex-wrap items-center gap-2 min-w-[200px]">
                  <input
                    id="edit-project-category"
                    type="text"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving}
                    className="flex-1 min-w-[140px] bg-transparent border-b border-white/60 px-1 py-1 text-white focus:outline-none focus:border-eva-teal"
                  />
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        setCategory(e.target.value);
                        markDirty();
                      }
                    }}
                    disabled={isSaving || existingCategories.length === 0}
                    aria-label="Choose existing category"
                    className="bg-black border border-white/40 text-white text-xs px-2 py-1 focus:outline-none focus:border-eva-teal disabled:opacity-50"
                  >
                    <option value="" disabled>
                      [existing ▼]
                    </option>
                    {existingCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-white w-28 shrink-0">tags:</span>
                <div className="flex-1 flex flex-wrap items-center gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 bg-black/70 border border-white/40 text-white text-xs px-2 py-0.5"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        disabled={isSaving}
                        aria-label={`Remove tag ${tag}`}
                        className="text-white/60 hover:text-eva-red cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      disabled={isSaving}
                      placeholder="tag"
                      className="w-24 bg-black/50 border border-white/30 px-2 py-0.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      disabled={isSaving}
                      className="px-2 py-0.5 border border-white/45 text-white text-xs cursor-pointer"
                    >
                      + add
                    </button>
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-white w-28 shrink-0">skills:</span>
                <div className="flex-1">
                  <SkillsMultiSelect
                    selectedSkillIds={skills}
                    onChange={(next) => {
                      setSkills(next);
                      markDirty();
                    }}
                    availableSkills={availableSkills}
                    disabled={isSaving}
                  />
                </div>
              </div>

              {/* Status & Featured */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3">
                  <label htmlFor="edit-project-status" className="text-white w-28 shrink-0">
                    status:
                  </label>
                  <select
                    id="edit-project-status"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as ProjectStatus);
                      markDirty();
                    }}
                    disabled={isSaving}
                    className="bg-black border border-white/40 text-white text-xs px-2.5 py-1 focus:outline-none focus:border-eva-teal"
                  >
                    {PROJECT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
                  <span>featured</span>
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => {
                      setFeatured(e.target.checked);
                      markDirty();
                    }}
                    disabled={isSaving}
                    className="accent-eva-teal w-4 h-4 cursor-pointer"
                  />
                </label>
              </div>

              {/* Start Date & End Date + [ongoing] */}
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <label htmlFor="edit-project-start-date" className="text-white w-28 shrink-0">
                    start date
                  </label>
                  <input
                    id="edit-project-start-date"
                    type="text"
                    value={startDateInput}
                    onChange={(e) => {
                      setStartDateInput(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving}
                    placeholder="dd/mm/yyyy"
                    className="w-36 bg-black/60 border border-white/40 px-2.5 py-1 text-xs text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="edit-project-end-date" className="text-white w-28 shrink-0">
                    end date
                  </label>
                  <input
                    id="edit-project-end-date"
                    type="text"
                    value={isOngoing ? "" : endDateInput}
                    onChange={(e) => {
                      setEndDateInput(e.target.value);
                      markDirty();
                    }}
                    disabled={isSaving || isOngoing}
                    placeholder={isOngoing ? "ongoing" : "dd/mm/yyyy"}
                    className="w-36 bg-black/60 border border-white/40 px-2.5 py-1 text-xs text-white disabled:opacity-45"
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

              {/* Host & Fork controls */}
              <HostForkControls
                host={host}
                hostedBy={hostedBy}
                forkedFrom={forkedFrom}
                people={availablePeople}
                onHostChange={(next) => {
                  setHost(next);
                  markDirty();
                }}
                onHostedByChange={(ids) => {
                  setHostedBy(ids);
                  markDirty();
                }}
                onForkedFromChange={(url) => {
                  setForkedFrom(url);
                  markDirty();
                }}
                onPersonCreated={onPersonCreated}
                disabled={isSaving}
              />

              {/* GitHub & Deployed links */}
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <label htmlFor="edit-project-github" className="text-white w-28 shrink-0">
                    github:
                  </label>
                  <input
                    id="edit-project-github"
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
                  <label htmlFor="edit-project-deployed" className="text-white w-28 shrink-0">
                    deployed link:
                  </label>
                  <input
                    id="edit-project-deployed"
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
                imageUrl={project.image}
                videoUrl={project.videoDemo}
                threeDModel={project.threeDModel}
                gallery={project.gallery ?? []}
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
                supportsThreeDSettings={true}
                threeDSettings={threeDSettings}
                onThreeDSettingsChange={(next) => {
                  setThreeDSettings(next);
                  markDirty();
                }}
                {...galleryHandlers}
                isGalleryBusy={isGalleryBusy}
                disabled={isSaving}
              />
            </div>
          </div>

          {/* Save Button */}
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

        {/* Bottom Versions List */}
        <VersionRowsList
          project={project}
          includeBaseRow={false}
          onSelectVersion={onSelectVersion}
          onDeleteVersion={onDeleteVersion}
          onAddNewVersion={onAddNewVersion}
          disabled={isSaving || isGalleryBusy}
        />
      </div>
    </div>
  );
}

type DrawerActiveView =
  | { type: "base" }
  | { type: "version"; versionId: string | null };

interface DrawerInnerProps extends Omit<EditProjectDrawerProps, "project"> {
  project: Project;
}

function EditProjectDrawerInner({
  project,
  availableSkills,
  availablePeople,
  existingCategories,
  onPersonCreated,
  onClose,
  onProjectUpdated,
  onNotice,
}: DrawerInnerProps) {
  const [activeView, setActiveView] = useState<DrawerActiveView>({ type: "base" });
  const [isDirty, setIsDirty] = useState(false);
  const [deleteVersionTarget, setDeleteVersionTarget] =
    useState<ProjectVersion | null>(null);
  const [isDeletingVersion, setIsDeletingVersion] = useState(false);

  const confirmDiscardIfDirty = (): boolean => {
    if (!isDirty) return true;
    return window.confirm("You have unsaved changes. Discard them?");
  };

  const handleSwitchToBase = () => {
    if (!confirmDiscardIfDirty()) return;
    setIsDirty(false);
    setActiveView({ type: "base" });
  };

  const handleSwitchToVersion = (ver: ProjectVersion | null) => {
    if (!confirmDiscardIfDirty()) return;
    setIsDirty(false);
    setActiveView({ type: "version", versionId: ver?._id ?? null });
  };

  const activeVersion =
    activeView.type === "version" && activeView.versionId
      ? (project.versions || []).find((v) => v._id === activeView.versionId) ?? null
      : null;

  const handleConfirmDeleteVersion = async () => {
    if (!deleteVersionTarget?._id) return;
    setIsDeletingVersion(true);
    try {
      const res = await deleteProjectVersion(project.slug, deleteVersionTarget._id);
      const deletedId = deleteVersionTarget._id;
      const deletedTag = deleteVersionTarget.versionTag;
      setDeleteVersionTarget(null);
      if (res.data) {
        if (
          activeView.type === "version" &&
          activeView.versionId === deletedId
        ) {
          setIsDirty(false);
          setActiveView({ type: "base" });
        }
        await onProjectUpdated(res.data);
        onNotice({
          type: "success",
          message: `Deleted version "${deletedTag}".`,
        });
      }
    } catch (err) {
      setDeleteVersionTarget(null);
      onNotice({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to delete version.",
      });
    } finally {
      setIsDeletingVersion(false);
    }
  };

  return (
    <>
      <SideDrawer
        isOpen={true}
        onClose={onClose}
        isBlockingClose={isDeletingVersion}
        onBeforeClose={confirmDiscardIfDirty}
        ariaLabelledBy="edit-project-heading"
        hazardStripe={true}
        panelClassName="w-full lg:max-w-[960px] flex flex-col bg-eva-purple text-white"
      >
        {activeView.type === "base" ? (
          <BaseProjectEditor
            key={project._id}
            project={project}
            availableSkills={availableSkills}
            availablePeople={availablePeople}
            existingCategories={existingCategories}
            onPersonCreated={onPersonCreated}
            onSelectVersion={(ver) => handleSwitchToVersion(ver)}
            onAddNewVersion={() => handleSwitchToVersion(null)}
            onDeleteVersion={(ver) => setDeleteVersionTarget(ver)}
            onSaved={onProjectUpdated}
            onDirtyChange={setIsDirty}
            onCloseRequest={() => {
              if (confirmDiscardIfDirty()) onClose();
            }}
            onNotice={onNotice}
          />
        ) : (
          <EditVersionSubView
            key={`${project._id}-ver-${activeVersion?._id ?? "new"}`}
            project={project}
            version={activeVersion}
            availablePeople={availablePeople}
            onPersonCreated={onPersonCreated}
            onSelectBaseProject={handleSwitchToBase}
            onSelectSiblingVersion={(ver) => handleSwitchToVersion(ver)}
            onDeleteVersion={(ver) => setDeleteVersionTarget(ver)}
            onSaved={async (updated, savedId) => {
              const wasCreating = activeView.versionId === null;
              await onProjectUpdated(updated);
              if (wasCreating) {
                setActiveView({ type: "base" });
              } else if (savedId) {
                setActiveView({ type: "version", versionId: savedId });
              }
            }}
            onDirtyChange={setIsDirty}
            onNotice={onNotice}
          />
        )}
      </SideDrawer>

      {deleteVersionTarget && (
        <DeleteConfirmModal
          isOpen={true}
          itemType="version"
          itemName={`Ver ${deleteVersionTarget.versionTag}`}
          onConfirm={handleConfirmDeleteVersion}
          onCancel={() => setDeleteVersionTarget(null)}
          isDeleting={isDeletingVersion}
        />
      )}
    </>
  );
}

export function EditProjectDrawer(props: EditProjectDrawerProps) {
  if (!props.project) {
    return (
      <SideDrawer
        isOpen={false}
        onClose={props.onClose}
        ariaLabel="Edit Project Drawer"
        hazardStripe={true}
        panelClassName="w-full lg:max-w-[960px] flex flex-col bg-eva-purple text-white"
      />
    );
  }

  return <EditProjectDrawerInner key={props.project._id} {...props} project={props.project} />;
}

export default EditProjectDrawer;
