"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ProjectMediaDropzoneProps, ProjectMediaTab } from "../contracts";
import {
  collectCloudinarySizeWarnings,
  createSafeObjectUrl,
  formatFileSize,
  isSafePreviewOrLinkUrl,
  isSvgFile,
  MAX_GALLERY_BATCH,
  MAX_GALLERY_CAPTION_LENGTH,
  MAX_GALLERY_TAGS,
  normalizeGalleryTag,
  validateGalleryBatch,
  validateGalleryTags,
  validateProject3DFile,
  validateProjectImageFile,
  validateProjectVideoFile,
} from "../utils";
import { ModelViewer } from "@/components/model-viewer";
import { Large3DViewerModal } from "./Large3DViewerModal";

const TAB_CONFIG: Array<{
  key: ProjectMediaTab;
  label: string;
  activeClass: string;
  inactiveClass: string;
  accept: string;
  multiple: boolean;
}> = [
  {
    key: "image",
    label: "Image *",
    activeClass: "bg-eva-orange text-white border-eva-orange",
    inactiveClass: "bg-eva-orange/75 text-white/90 border-transparent hover:bg-eva-orange",
    accept: "image/*",
    multiple: false,
  },
  {
    key: "video",
    label: "Video",
    activeClass: "bg-eva-teal text-black border-eva-teal font-bold",
    inactiveClass: "bg-eva-teal/75 text-black/80 border-transparent hover:bg-eva-teal",
    accept: "video/*",
    multiple: false,
  },
  {
    key: "3d",
    label: "3d",
    activeClass: "bg-[#9d0b0b] text-white border-[#9d0b0b]",
    inactiveClass: "bg-[#7f0a0a]/85 text-white/90 border-transparent hover:bg-[#9d0b0b]",
    accept: ".glb",
    multiple: false,
  },
  {
    key: "gallery",
    label: "Gallery",
    activeClass: "bg-[#1740A2] text-white border-[#1740A2]",
    inactiveClass: "bg-[#1740A2]/75 text-white/90 border-transparent hover:bg-[#1740A2]",
    accept: "image/*",
    multiple: true,
  },
];

export function ProjectMediaDropzone({
  activeTab,
  onTabChange,
  imageFile,
  videoFile,
  threeDFile,
  galleryFiles,
  threeDConfig,
  onImageSelect,
  onVideoSelect,
  onThreeDSelect,
  onThreeDConfigChange,
  onGalleryAdd,
  onGalleryRemove,
  onGalleryMetaChange,
  onOpenLarge3D,
  error = null,
  disabled = false,
}: ProjectMediaDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [galleryTagDrafts, setGalleryTagDrafts] = useState<Record<string, string>>({});
  const [capturedRotation, setCapturedRotation] = useState<[number, number, number]>(
    threeDConfig.initialRotation
  );
  const [isLargeViewerOpen, setIsLargeViewerOpen] = useState(false);

  const imagePreviewUrl = useMemo(
    () => createSafeObjectUrl(imageFile),
    [imageFile]
  );

  const videoPreviewUrl = useMemo(
    () => createSafeObjectUrl(videoFile),
    [videoFile]
  );

  const threeDPreviewUrl = useMemo(
    () => createSafeObjectUrl(threeDFile),
    [threeDFile]
  );

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (threeDPreviewUrl) URL.revokeObjectURL(threeDPreviewUrl);
    };
  }, [threeDPreviewUrl]);

  const currentTabConfig =
    TAB_CONFIG.find((t) => t.key === activeTab) ?? TAB_CONFIG[0];

  const handleFiles = (fileList: FileList | File[] | null) => {
    if (!fileList || disabled) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setLocalError(null);

    if (activeTab === "image") {
      const file = files[0];
      const err = validateProjectImageFile(file);
      if (err) {
        setLocalError(err);
        return;
      }
      onImageSelect(file);
      return;
    }

    if (activeTab === "video") {
      const file = files[0];
      const err = validateProjectVideoFile(file);
      if (err) {
        setLocalError(err);
        return;
      }
      onVideoSelect(file);
      return;
    }

    if (activeTab === "3d") {
      const file = files[0];
      const err = validateProject3DFile(file);
      if (err) {
        setLocalError(err);
        return;
      }
      onThreeDSelect(file);
      return;
    }

    if (activeTab === "gallery") {
      const err = validateGalleryBatch(files, galleryFiles.length);
      if (err) {
        setLocalError(err);
        return;
      }
      onGalleryAdd(files);
    }
  };

  const handleOpenPicker = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const handleAddGalleryTag = (id: string, existingTags: string[]) => {
    const raw = galleryTagDrafts[id] ?? "";
    const normalized = normalizeGalleryTag(raw);
    if (!normalized) return;

    const validation = validateGalleryTags([...existingTags, normalized]);
    if (!validation.valid) {
      setLocalError(validation.error ?? "Invalid gallery tag.");
      return;
    }

    setLocalError(null);
    const entry = galleryFiles.find((item) => item.id === id);
    onGalleryMetaChange(id, {
      tags: validation.tags,
      caption: entry?.caption ?? "",
    });
    setGalleryTagDrafts((prev) => ({ ...prev, [id]: "" }));
  };

  const handleRemoveGalleryTag = (id: string, tagToRemove: string) => {
    const entry = galleryFiles.find((item) => item.id === id);
    if (!entry) return;
    onGalleryMetaChange(id, {
      tags: entry.tags.filter((t) => t !== tagToRemove),
      caption: entry.caption,
    });
  };

  const displayedError = localError || error;
  const sizeWarnings = useMemo(
    () =>
      collectCloudinarySizeWarnings({
        imageFile,
        threeDFile,
        galleryFiles: galleryFiles.map((g) => g.file),
      }),
    [imageFile, threeDFile, galleryFiles]
  );
  const lastStagedGallery =
    galleryFiles.length > 0 ? galleryFiles[galleryFiles.length - 1] : null;
  const isStagedSvgActive =
    (activeTab === "image" && isSvgFile(imageFile)) ||
    (activeTab === "gallery" && isSvgFile(lastStagedGallery?.file));
  const rawExpandUrl =
    activeTab === "image"
      ? imagePreviewUrl
      : activeTab === "video"
      ? videoPreviewUrl
      : activeTab === "gallery" && lastStagedGallery
      ? lastStagedGallery.previewUrl
      : null;
  const expandUrl =
    !isStagedSvgActive && isSafePreviewOrLinkUrl(rawExpandUrl)
      ? rawExpandUrl
      : null;

  return (
    <div className="w-full flex flex-col" data-testid="project-media-dropzone">
      {/* 4 Colored Top Tabs matching projects.png */}
      <div className="flex items-end gap-1.5 px-0.5" role="tablist" aria-label="Project media upload tabs">
        {TAB_CONFIG.map((tab) => {
          const isActive = activeTab === tab.key;
          const badgeText =
            tab.key === "image" && imageFile
              ? "1"
              : tab.key === "video" && videoFile
              ? "1"
              : tab.key === "3d" && threeDFile
              ? "GLB"
              : tab.key === "gallery" && galleryFiles.length > 0
              ? String(galleryFiles.length)
              : null;

          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setLocalError(null);
                onTabChange(tab.key);
              }}
              className={`px-3.5 py-1.5 font-mono text-xs sm:text-sm border-t border-x transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive ? `${tab.activeClass} -mb-px z-10` : `${tab.inactiveClass} opacity-85`
              }`}
            >
              <span>{tab.label}</span>
              {badgeText && (
                <span className="px-1 py-0.2 bg-black/50 text-white text-[10px] leading-tight">
                  {badgeText}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Purple Dropzone Container */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`relative bg-eva-purple text-white p-5 sm:p-6 min-h-[270px] flex flex-col justify-between border transition-colors ${
          isDragOver ? "border-eva-teal ring-1 ring-eva-teal" : "border-white/25"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={currentTabConfig.accept}
          multiple={currentTabConfig.multiple}
          disabled={disabled}
          aria-label={`Upload ${currentTabConfig.label}`}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />

        {/* Top Bar Inside Dropzone: Tab Status & Expand Icon */}
        <div className="flex items-center justify-between gap-2 z-10">
          <span className="font-mono text-[11px] uppercase tracking-wider text-white/80">
            {activeTab === "image" && "Cover Image (Required • <=10MB Free / 100MB max)"}
            {activeTab === "video" && "Demo Video (Optional • Max 100MB)"}
            {activeTab === "3d" && "3D Model (.glb only • <=10MB Free / 100MB max)"}
            {activeTab === "gallery" &&
              `Gallery Images (${MAX_GALLERY_BATCH}/upload • ${galleryFiles.length}/30 • <=10MB Free)`}
          </span>

          {expandUrl ? (
            <a
              href={expandUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open staged asset preview in new tab"
              className="text-white/85 hover:text-white p-1 border border-white/30 bg-black/25 text-xs font-mono"
            >
              ↗
            </a>
          ) : activeTab === "3d" && threeDFile && threeDPreviewUrl ? (
            <button
              type="button"
              onClick={() => {
                onOpenLarge3D?.();
                setIsLargeViewerOpen(true);
              }}
              aria-label="Open large 3D preview"
              className="text-white/85 hover:text-white p-1 border border-white/30 bg-black/25 text-xs font-mono cursor-pointer"
            >
              ↗
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="text-white/50 p-1 border border-white/20 text-xs font-mono"
            >
              ↗
            </span>
          )}
        </div>

        {/* Center Dropzone / Preview */}
        <div className="my-4 flex-1 flex flex-col items-center justify-center">
          {activeTab === "image" && imageFile && imagePreviewUrl ? (
            <div className="w-full space-y-2 text-center">
              <img
                src={imagePreviewUrl}
                alt={imageFile.name}
                className="mx-auto max-h-40 object-contain border border-white/30 bg-black/40"
              />
              <div className="flex items-center justify-center gap-2 font-mono text-xs">
                <span className="truncate max-w-[220px]">
                  {`${imageFile.name} (${formatFileSize(imageFile.size)})`}
                </span>
                <button
                  type="button"
                  onClick={handleOpenPicker}
                  disabled={disabled}
                  className="px-2 py-0.5 bg-black/50 border border-white/40 hover:bg-black/70 text-[11px] uppercase cursor-pointer"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => onImageSelect(null)}
                  disabled={disabled}
                  className="px-2 py-0.5 bg-eva-red/90 hover:bg-eva-red text-[11px] uppercase cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : activeTab === "video" && videoFile && videoPreviewUrl ? (
            <div className="w-full space-y-2 text-center">
              <video
                src={videoPreviewUrl}
                controls
                className="mx-auto max-h-40 w-full bg-black border border-white/30"
              />
              <div className="flex items-center justify-center gap-2 font-mono text-xs">
                <span className="truncate max-w-[220px]">
                  {`${videoFile.name} (${formatFileSize(videoFile.size)})`}
                </span>
                <button
                  type="button"
                  onClick={handleOpenPicker}
                  disabled={disabled}
                  className="px-2 py-0.5 bg-black/50 border border-white/40 hover:bg-black/70 text-[11px] uppercase cursor-pointer"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => onVideoSelect(null)}
                  disabled={disabled}
                  className="px-2 py-0.5 bg-eva-red/90 hover:bg-eva-red text-[11px] uppercase cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : activeTab === "3d" && threeDFile ? (
            <div className="w-full space-y-3 font-mono text-xs bg-black/40 border border-white/25 p-3">
              {threeDPreviewUrl && (
                <ModelViewer
                  modelUrl={threeDPreviewUrl}
                  fallbackImageUrl={imagePreviewUrl}
                  mode="free"
                  initialRotation={threeDConfig.initialRotation}
                  enableExplodedView={threeDConfig.enableExplodedView}
                  onCurrentRotationChange={setCapturedRotation}
                  className="h-36 w-full border border-white/25"
                />
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-eva-lime font-bold">
                  {`GLB Staged: ${threeDFile.name} (${formatFileSize(threeDFile.size)})`}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleOpenPicker}
                    disabled={disabled}
                    className="px-2 py-0.5 bg-black/60 border border-white/40 hover:bg-black text-[11px] uppercase cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => onThreeDSelect(null)}
                    disabled={disabled}
                    className="px-2 py-0.5 bg-eva-red/90 hover:bg-eva-red text-[11px] uppercase cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* 3D metadata controls for initial upload */}
              <div className="pt-2 border-t border-white/15 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={threeDConfig.enableExplodedView}
                      onChange={(e) =>
                        onThreeDConfigChange({
                          ...threeDConfig,
                          enableExplodedView: e.target.checked,
                        })
                      }
                      disabled={disabled}
                      className="accent-eva-teal"
                    />
                    <span>exploded view</span>
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      onThreeDConfigChange({
                        ...threeDConfig,
                        initialRotation: capturedRotation,
                      })
                    }
                    disabled={disabled}
                    className="px-2 py-0.5 bg-white/10 hover:bg-white/20 border border-white/40 text-white text-[11px] cursor-pointer disabled:opacity-45"
                  >
                    use current view
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(["X", "Y", "Z"] as const).map((axis, idx) => (
                    <label key={axis} className="block text-[10px] text-white/75">
                      {`Rot ${axis} (rad)`}
                      <input
                        type="number"
                        step="0.05"
                        value={threeDConfig.initialRotation[idx] ?? 0}
                        onChange={(e) => {
                          const parsed = Number.parseFloat(e.target.value);
                          const nextRot: [number, number, number] = [
                            ...threeDConfig.initialRotation,
                          ] as [number, number, number];
                          nextRot[idx] = Number.isFinite(parsed) ? parsed : 0;
                          onThreeDConfigChange({
                            ...threeDConfig,
                            initialRotation: nextRot,
                          });
                        }}
                        disabled={disabled}
                        className="mt-0.5 w-full bg-black border border-white/30 px-1.5 py-0.5 text-white text-xs"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleOpenPicker}
              disabled={disabled}
              className="w-full py-6 flex flex-col items-center justify-center gap-3 text-white/95 hover:text-white cursor-pointer disabled:opacity-50"
            >
              {/* Upload Icon matching wireframes */}
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span className="font-mono text-sm sm:text-base">
                Drag and drop or click to upload
              </span>
            </button>
          )}
        </div>

        {/* Staged Gallery List (inside gallery tab) */}
        {activeTab === "gallery" && galleryFiles.length > 0 && (
          <div className="mt-2 pt-3 border-t border-white/25 space-y-2 max-h-60 overflow-y-auto eva-custom-scrollbar pr-1">
            {galleryFiles.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-col gap-1.5 bg-black/55 border border-white/25 p-2 text-xs font-mono"
              >
                <div className="flex items-center gap-2">
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-10 h-10 object-cover border border-white/30 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-[11px] text-white/90">
                      #{idx + 1} {item.file.name}
                    </div>
                    <input
                      type="text"
                      value={item.caption}
                      maxLength={MAX_GALLERY_CAPTION_LENGTH}
                      onChange={(e) =>
                        onGalleryMetaChange(item.id, {
                          tags: item.tags,
                          caption: e.target.value,
                        })
                      }
                      disabled={disabled}
                      placeholder="caption (max 200 chars)"
                      aria-label={`Caption for gallery image ${idx + 1}`}
                      className="mt-1 w-full bg-black border border-white/30 px-1.5 py-0.5 text-[11px] text-white focus:outline-none focus:border-eva-teal"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onGalleryRemove(item.id)}
                    disabled={disabled}
                    aria-label={`Remove staged gallery image ${item.file.name}`}
                    className="px-1.5 py-0.5 bg-eva-red/90 hover:bg-eva-red text-white text-[10px] uppercase cursor-pointer"
                  >
                    Del
                  </button>
                </div>

                {/* Per-image tags (max 8 tags) */}
                <div className="flex flex-wrap items-center gap-1">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 bg-black border border-white/35 px-1.5 py-0.5 text-[10px]"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveGalleryTag(item.id, tag)}
                        disabled={disabled}
                        aria-label={`Remove tag ${tag}`}
                        className="text-white/60 hover:text-eva-red cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}

                  {item.tags.length < MAX_GALLERY_TAGS && (
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        value={galleryTagDrafts[item.id] ?? ""}
                        onChange={(e) =>
                          setGalleryTagDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddGalleryTag(item.id, item.tags);
                          }
                        }}
                        disabled={disabled}
                        placeholder="add tag"
                        aria-label={`Add tag for gallery image ${idx + 1}`}
                        className="w-20 bg-black border border-white/30 px-1 py-0.5 text-[10px] text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddGalleryTag(item.id, item.tags)}
                        disabled={disabled}
                        className="px-1.5 py-0.5 bg-[#1740A2] text-white text-[10px] uppercase cursor-pointer"
                      >
                        +Tag
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pre-Upload Cloudinary Free Tier Size Warning */}
        {sizeWarnings.length > 0 && (
          <div
            role="status"
            data-testid="cloudinary-size-warning"
            className="mt-2 px-2.5 py-1.5 bg-black/85 border border-eva-orange text-eva-orange font-mono text-[11px] space-y-1"
          >
            {sizeWarnings.map((warn, idx) => (
              <div key={idx}>{warn}</div>
            ))}
          </div>
        )}

        {/* Inline Error Message */}
        {displayedError && (
          <div
            role="alert"
            className="mt-2 px-2.5 py-1.5 bg-black/85 border border-eva-red text-eva-red font-mono text-xs"
          >
            {displayedError}
          </div>
        )}
      </div>

      {threeDFile && threeDPreviewUrl && (
        <Large3DViewerModal
          isOpen={isLargeViewerOpen}
          modelUrl={threeDPreviewUrl}
          filename={threeDFile.name}
          fallbackImageUrl={imagePreviewUrl}
          initialRotation={threeDConfig.initialRotation}
          enableExplodedView={threeDConfig.enableExplodedView}
          onClose={() => setIsLargeViewerOpen(false)}
          onReplaceFile={(file) => {
            onThreeDSelect(file);
            setIsLargeViewerOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default ProjectMediaDropzone;
