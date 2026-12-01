"use client";

import React, { useEffect, useRef, useState } from "react";
import { CreateProjectInput, GalleryMetaItem, ProjectFiles, ProjectHost, ProjectStatus, SocialLink } from "@/lib/api/types";
import { createProject } from "@/lib/api/projectService";
import SkillsMultiSelect from "@/app/admin/experiences/components/SkillsMultiSelect";
import {
  AddProjectFormProps,
  ProjectMediaTab,
  StagedGalleryEntry,
} from "../contracts";
import {
  deriveProjectSlug,
  formatUploadErrorMessage,
  parseDateInput,
  PROJECT_STATUS_OPTIONS,
  validateGalleryCaption,
  validateGalleryTags,
  validateProjectForm,
  validateSocialLinks,
} from "../utils";
import HostForkControls from "./HostForkControls";
import PeoplePicker from "./PeoplePicker";
import ProjectMediaDropzone from "./ProjectMediaDropzone";
import SocialLinksInput from "./SocialLinksInput";

export function AddProjectForm({
  availableSkills,
  availablePeople,
  existingCategories,
  onPersonCreated,
  onSuccess,
  onErrorNotice,
  onSuccessNotice,
}: AddProjectFormProps) {
  // Core metadata
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [status, setStatus] = useState<ProjectStatus>("planning");
  const [featured, setFeatured] = useState(false);

  // Dates (UTC dd/mm/yyyy)
  const [startDateInput, setStartDateInput] = useState("");
  const [endDateInput, setEndDateInput] = useState("");
  const [isOngoing, setIsOngoing] = useState(true);

  // Host & fork
  const [host, setHost] = useState<ProjectHost>("self");
  const [hostedBy, setHostedBy] = useState<string[]>([]);
  const [forkedFrom, setForkedFrom] = useState("");

  // Links & contributors
  const [githubLink, setGithubLink] = useState("");
  const [deployedLink, setDeployedLink] = useState("");
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [contributors, setContributors] = useState<{ contributor: string; role?: string }[]>([]);

  // Media staging
  const [activeTab, setActiveTab] = useState<ProjectMediaTab>("image");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [threeDFile, setThreeDFile] = useState<File | null>(null);
  const [threeDConfig, setThreeDConfig] = useState<{
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  }>({
    initialRotation: [0, 0, 0],
    enableExplodedView: false,
  });
  const [galleryFiles, setGalleryFiles] = useState<StagedGalleryEntry[]>([]);

  const galleryUrlsRef = useRef<string[]>([]);
  useEffect(() => {
    galleryUrlsRef.current = galleryFiles.map((item) => item.previewUrl);
  }, [galleryFiles]);

  useEffect(() => {
    return () => {
      for (const url of galleryUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const [formError, setFormError] = useState<string | null>(null);
  const [dropzoneError, setDropzoneError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const liveSlug = deriveProjectSlug(title);

  const handleAddTag = () => {
    const trimmed = tagDraft.trim();
    if (!trimmed) return;
    if (!tags.includes(trimmed)) {
      setTags((prev) => [...prev, trimmed]);
    }
    setTagDraft("");
  };

  const handleRemoveTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleGalleryAdd = (files: File[]) => {
    const entries: StagedGalleryEntry[] = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      tags: [],
      caption: "",
    }));
    setGalleryFiles((prev) => [...prev, ...entries]);
    setDropzoneError(null);
  };

  const handleGalleryRemove = (id: string) => {
    setGalleryFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleGalleryMetaChange = (id: string, meta: GalleryMetaItem) => {
    setGalleryFiles((prev) =>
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
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setCategory("");
    setTags([]);
    setTagDraft("");
    setSkills([]);
    setStatus("planning");
    setFeatured(false);
    setStartDateInput("");
    setEndDateInput("");
    setIsOngoing(true);
    setHost("self");
    setHostedBy([]);
    setForkedFrom("");
    setGithubLink("");
    setDeployedLink("");
    setSocialLinks([]);
    setContributors([]);
    setImageFile(null);
    setVideoFile(null);
    setThreeDFile(null);
    setThreeDConfig({ initialRotation: [0, 0, 0], enableExplodedView: false });
    setGalleryFiles((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      return [];
    });
    setActiveTab("image");
    setFormError(null);
    setDropzoneError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setDropzoneError(null);

    const validation = validateProjectForm({
      title,
      category,
      description,
      startDateInput,
      endDateInput,
      isOngoing,
      hasCoverImage: Boolean(imageFile),
      host,
      hostedBy,
      forkedFrom,
      githubLink,
      deployedLink,
    });

    if (!validation.isValid) {
      const msg = validation.error || "Please check required fields.";
      setFormError(msg);
      if (validation.field === "image") {
        setActiveTab("image");
        setDropzoneError(msg);
      }
      onErrorNotice(msg);
      return;
    }

    const socialRes = validateSocialLinks(socialLinks);
    if (!socialRes.isValid) {
      const msg = socialRes.error || "Invalid social link.";
      setFormError(msg);
      onErrorNotice(msg);
      return;
    }
    const normalizedSocialLinks = socialRes.links;

    // Validate staged gallery metadata
    const galleryMeta: GalleryMetaItem[] = [];
    for (let i = 0; i < galleryFiles.length; i += 1) {
      const entry = galleryFiles[i];
      const tagRes = validateGalleryTags(entry.tags);
      if (!tagRes.valid) {
        const msg = `Gallery image #${i + 1}: ${tagRes.error}`;
        setFormError(msg);
        setActiveTab("gallery");
        setDropzoneError(msg);
        onErrorNotice(msg);
        return;
      }
      const capRes = validateGalleryCaption(entry.caption);
      if (!capRes.valid) {
        const msg = `Gallery image #${i + 1}: ${capRes.error}`;
        setFormError(msg);
        setActiveTab("gallery");
        setDropzoneError(msg);
        onErrorNotice(msg);
        return;
      }
      galleryMeta.push({
        tags: tagRes.tags,
        caption: capRes.caption,
      });
    }

    const startParsed = parseDateInput(startDateInput);
    const endParsed =
      !isOngoing && endDateInput.trim() ? parseDateInput(endDateInput) : null;

    const payload: CreateProjectInput = {
      title: title.trim(),
      category: category.trim(),
      description: description.trim(),
      status,
      featured,
      tags: tags.length > 0 ? tags : undefined,
      skills: skills.length > 0 ? skills : undefined,
      startDate: startParsed.isoString,
      endDate: endParsed?.isoString,
      host,
      hostedBy: host === "people" ? hostedBy : undefined,
      forkedFrom: forkedFrom.trim() ? forkedFrom.trim() : null,
      githubLink: githubLink.trim() || undefined,
      deployedLink: deployedLink.trim() || undefined,
      socialLinks:
        normalizedSocialLinks.length > 0 ? normalizedSocialLinks : undefined,
      contributors: contributors.length > 0 ? contributors : undefined,
      threeDModel: threeDFile
        ? {
            initialRotation: threeDConfig.initialRotation,
            enableExplodedView: threeDConfig.enableExplodedView,
          }
        : undefined,
      galleryMeta: galleryFiles.length > 0 ? galleryMeta : undefined,
    };

    const files: ProjectFiles = {
      image: imageFile ?? undefined,
      videoDemo: videoFile ?? undefined,
      threeDModel: threeDFile ?? undefined,
      galleryImages:
        galleryFiles.length > 0 ? galleryFiles.map((g) => g.file) : undefined,
    };

    setIsSubmitting(true);
    try {
      await createProject(payload, files);
      resetForm();
      await onSuccess();
      onSuccessNotice("Project created successfully.");
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : "Failed to create project.";
      const msg = formatUploadErrorMessage(rawMsg);
      setFormError(msg);
      onErrorNotice(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section aria-label="Add Project Section" className="w-full">
      <h2 className="font-exo2 text-white text-2xl sm:text-[28px] font-normal tracking-wide mb-6">
        Add Project. . . .
      </h2>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left Column: Metadata Form */}
        <div className="lg:col-span-7 space-y-4 font-mono text-sm">
          {formError && (
            <div
              role="alert"
              className="px-3 py-2 bg-[#1c0000]/90 border border-eva-red text-eva-red text-xs"
            >
              {formError}
            </div>
          )}

          {/* Title + live read-only slug preview */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <label htmlFor="add-project-title" className="text-white w-28 shrink-0">
                Title:
              </label>
              <input
                id="add-project-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isSubmitting}
                placeholder="Project name"
                className="w-full bg-transparent border-b border-white/50 px-1 py-1 text-white focus:outline-none focus:border-eva-teal transition-colors"
              />
            </div>

            <div className="flex items-center gap-3 text-xs text-white/60">
              <span className="w-28 shrink-0">slug:</span>
              <span
                data-testid="live-slug-preview"
                className="px-2 py-0.5 bg-black/50 border border-white/20 text-white/75 select-all"
              >
                {liveSlug || "[auto from title]"}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="flex items-start gap-3">
            <label
              htmlFor="add-project-description"
              className="text-white w-28 shrink-0 pt-1"
            >
              Description:
            </label>
            <textarea
              id="add-project-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
              placeholder="Concise summary of architecture & goals..."
              className="w-full bg-black/35 border-b border-white/50 px-2 py-1 text-white focus:outline-none focus:border-eva-teal transition-colors resize-y"
            />
          </div>

          {/* Category + [existing v] */}
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="add-project-category" className="text-white w-28 shrink-0">
              category:
            </label>
            <div className="flex-1 flex flex-wrap items-center gap-2 min-w-[200px]">
              <input
                id="add-project-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isSubmitting}
                placeholder="e.g. tools, web, embedded"
                className="flex-1 min-w-[140px] bg-transparent border-b border-white/50 px-1 py-1 text-white focus:outline-none focus:border-eva-teal transition-colors"
              />
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setCategory(e.target.value);
                }}
                disabled={isSubmitting || existingCategories.length === 0}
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

          {/* Tags chips + add */}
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
                    disabled={isSubmitting}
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
                  disabled={isSubmitting}
                  placeholder="tag"
                  aria-label="New project tag"
                  className="w-24 bg-black/50 border border-white/30 px-2 py-0.5 text-xs text-white focus:outline-none focus:border-eva-teal"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  disabled={isSubmitting}
                  className="px-2 py-0.5 border border-white/40 text-white/90 hover:border-eva-teal hover:text-eva-teal text-xs cursor-pointer"
                >
                  + add
                </button>
              </div>
            </div>
          </div>

          {/* Skills MultiSelect */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-white w-28 shrink-0">skills:</span>
            <div className="flex-1">
              <SkillsMultiSelect
                selectedSkillIds={skills}
                onChange={setSkills}
                availableSkills={availableSkills}
                disabled={isSubmitting}
              />
            </div>
          </div>

          {/* Status & Featured */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <label htmlFor="add-project-status" className="text-white w-28 shrink-0">
                status:
              </label>
              <select
                id="add-project-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                disabled={isSubmitting}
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
                onChange={(e) => setFeatured(e.target.checked)}
                disabled={isSubmitting}
                className="accent-eva-teal w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

          {/* Start Date & End Date + [ongoing] */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="add-project-start-date" className="text-white w-28 shrink-0">
                start date
              </label>
              <input
                id="add-project-start-date"
                type="text"
                value={startDateInput}
                onChange={(e) => setStartDateInput(e.target.value)}
                disabled={isSubmitting}
                placeholder="dd/mm/yyyy"
                className="w-36 bg-black/70 border border-white/40 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-eva-teal"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="add-project-end-date" className="text-white w-28 shrink-0">
                end date
              </label>
              <input
                id="add-project-end-date"
                type="text"
                value={isOngoing ? "" : endDateInput}
                onChange={(e) => setEndDateInput(e.target.value)}
                disabled={isSubmitting || isOngoing}
                placeholder={isOngoing ? "ongoing" : "dd/mm/yyyy"}
                className="w-36 bg-black/70 border border-white/40 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-eva-teal disabled:opacity-45"
              />
              <button
                type="button"
                onClick={() => {
                  const next = !isOngoing;
                  setIsOngoing(next);
                  if (next) setEndDateInput("");
                }}
                disabled={isSubmitting}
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
          <div className="pt-1">
            <HostForkControls
              host={host}
              hostedBy={hostedBy}
              forkedFrom={forkedFrom}
              people={availablePeople}
              onHostChange={setHost}
              onHostedByChange={setHostedBy}
              onForkedFromChange={setForkedFrom}
              onPersonCreated={onPersonCreated}
              disabled={isSubmitting}
            />
          </div>

          {/* GitHub & Deployed Links */}
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <label htmlFor="add-project-github" className="text-white w-28 shrink-0">
                github:
              </label>
              <input
                id="add-project-github"
                type="url"
                value={githubLink}
                onChange={(e) => setGithubLink(e.target.value)}
                disabled={isSubmitting}
                placeholder="https://github.com/..."
                className="w-full bg-transparent border-b border-white/50 px-1 py-1 text-white focus:outline-none focus:border-eva-teal text-xs"
              />
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="add-project-deployed" className="text-white w-28 shrink-0">
                deployed link:
              </label>
              <input
                id="add-project-deployed"
                type="url"
                value={deployedLink}
                onChange={(e) => setDeployedLink(e.target.value)}
                disabled={isSubmitting}
                placeholder="https://..."
                className="w-full bg-transparent border-b border-white/50 px-1 py-1 text-white focus:outline-none focus:border-eva-teal text-xs"
              />
            </div>
          </div>

          {/* Social Links Repeater */}
          <div className="pt-1">
            <SocialLinksInput
              links={socialLinks}
              onChange={setSocialLinks}
              disabled={isSubmitting}
            />
          </div>

          {/* Contributors Picker */}
          <div className="pt-1">
            <PeoplePicker
              people={availablePeople}
              selectedContributors={contributors}
              onChange={setContributors}
              onPersonCreated={onPersonCreated}
              disabled={isSubmitting}
            />
          </div>

          {/* Blue Submit Button matching projects.png */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-[#1740A2] hover:bg-[#1f4dc2] text-white font-mono text-xs sm:text-sm uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "ADDING PROJECT..." : "ADD PROJECT"}
            </button>
          </div>
        </div>

        {/* Right Column: 4-Tab Upload Dropzone */}
        <div className="lg:col-span-5">
          <ProjectMediaDropzone
            activeTab={activeTab}
            onTabChange={setActiveTab}
            imageFile={imageFile}
            videoFile={videoFile}
            threeDFile={threeDFile}
            galleryFiles={galleryFiles}
            threeDConfig={threeDConfig}
            onImageSelect={setImageFile}
            onVideoSelect={setVideoFile}
            onThreeDSelect={setThreeDFile}
            onThreeDConfigChange={setThreeDConfig}
            onGalleryAdd={handleGalleryAdd}
            onGalleryRemove={handleGalleryRemove}
            onGalleryMetaChange={handleGalleryMetaChange}
            error={dropzoneError}
            disabled={isSubmitting}
          />
        </div>
      </form>
    </section>
  );
}

export default AddProjectForm;
