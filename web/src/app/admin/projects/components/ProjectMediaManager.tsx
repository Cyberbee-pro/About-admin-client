"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ProjectMediaManagerProps, ProjectMediaTab } from "../contracts";
import {
  collectCloudinarySizeWarnings,
  createSafeObjectUrl,
  deriveFilenameFromUrl,
  downloadAssetAsBlob,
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
import { ModelViewer, ModelViewerMode } from "@/components/model-viewer";
import {
  GalleryCarouselPreview,
  GalleryUploadManager,
} from "./GalleryManagerSection";
import { Large3DViewerModal } from "./Large3DViewerModal";

const TABS: Array<{
  key: ProjectMediaTab;
  label: string;
  activeClass: string;
  accept: string;
}> = [
  {
    key: "image",
    label: "Image",
    activeClass: "bg-eva-orange text-white",
    accept: "image/*",
  },
  {
    key: "video",
    label: "Video",
    activeClass: "bg-eva-teal text-black font-bold",
    accept: "video/*",
  },
  {
    key: "3d",
    label: "3d",
    activeClass: "bg-[#9d0b0b] text-white",
    accept: ".glb",
  },
  {
    key: "gallery",
    label: "Gallery",
    activeClass: "bg-[#1740A2] text-white",
    accept: "image/*",
  },
];

export function ProjectMediaManager({
  mode,
  onModeChange,
  activeTab,
  onTabChange,
  imageUrl,
  videoUrl,
  threeDModel,
  threeDFileUrl,
  gallery = [],
  stagedImage,
  stagedVideo,
  stagedThreeD,
  onStageImage,
  onStageVideo,
  onStageThreeD,
  supportsThreeDSettings = false,
  threeDSettings,
  onThreeDSettingsChange,
  onOpenLarge3D,
  onGalleryUpload,
  onGalleryUpdateItem,
  onGalleryReorder,
  onGalleryDeleteItem,
  isGalleryBusy = false,
  allowCreateGalleryStaging = false,
  stagedGallery = [],
  onStageGalleryAdd,
  onStageGalleryRemove,
  onStageGalleryMetaChange,
  disabled = false,
}: ProjectMediaManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [galleryTagDrafts, setGalleryTagDrafts] = useState<Record<string, string>>({});

  const stagedImagePreview = useMemo(
    () => createSafeObjectUrl(stagedImage),
    [stagedImage]
  );
  const stagedVideoPreview = useMemo(
    () => createSafeObjectUrl(stagedVideo),
    [stagedVideo]
  );
  const stagedThreeDPreview = useMemo(
    () => createSafeObjectUrl(stagedThreeD),
    [stagedThreeD]
  );

  const [threeDViewMode, setThreeDViewMode] = useState<ModelViewerMode>("free");
  const [explodeAmount, setExplodeAmount] = useState(0.5);
  const [canExplode, setCanExplode] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [capturedRotation, setCapturedRotation] = useState<[number, number, number]>(
    threeDSettings?.initialRotation ?? [0, 0, 0]
  );
  const [isLargeViewerOpen, setIsLargeViewerOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (stagedImagePreview) URL.revokeObjectURL(stagedImagePreview);
    };
  }, [stagedImagePreview]);

  useEffect(() => {
    return () => {
      if (stagedVideoPreview) URL.revokeObjectURL(stagedVideoPreview);
    };
  }, [stagedVideoPreview]);

  useEffect(() => {
    return () => {
      if (stagedThreeDPreview) URL.revokeObjectURL(stagedThreeDPreview);
    };
  }, [stagedThreeDPreview]);

  const effective3DUrl = threeDModel?.fileUrl || threeDFileUrl || null;
  const displayThreeDUrl = stagedThreeDPreview || effective3DUrl || null;
  const threeDFilename =
    stagedThreeD?.name || deriveFilenameFromUrl(effective3DUrl, "model.glb");
  const isExplosionEnabled =
    Boolean(supportsThreeDSettings) &&
    Boolean(threeDSettings?.enableExplodedView) &&
    canExplode;
  const effectiveThreeDMode: ModelViewerMode =
    threeDViewMode === "explosion" && isExplosionEnabled ? "explosion" : "free";

  const activeTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];
  const isBusy = disabled || isGalleryBusy;

  const sizeWarnings = useMemo(
    () =>
      collectCloudinarySizeWarnings({
        imageFile: stagedImage,
        threeDFile: stagedThreeD,
        galleryFiles: stagedGallery.map((g) => g.file),
      }),
    [stagedImage, stagedThreeD, stagedGallery]
  );

  // Dynamic viewport color matching wireframes:
  // Preview + Image => orange; Preview + Video => teal; Preview + 3d => crimson; Preview + Gallery / Upload => blue
  const viewportSurfaceClass =
    mode === "preview" && activeTab === "image"
      ? "bg-eva-orange text-white"
      : mode === "preview" && activeTab === "video"
      ? "bg-eva-teal text-black"
      : mode === "preview" && activeTab === "3d"
      ? "bg-[#9d0b0b] text-white"
      : "bg-[#1740A2] text-white";

  const handleFiles = (fileList: FileList | File[] | null) => {
    if (!fileList || isBusy) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadError(null);
    if (activeTab === "image") {
      const err = validateProjectImageFile(files[0]);
      if (err) {
        setUploadError(err);
        return;
      }
      onStageImage(files[0]);
      return;
    }

    if (activeTab === "video") {
      const err = validateProjectVideoFile(files[0]);
      if (err) {
        setUploadError(err);
        return;
      }
      onStageVideo(files[0]);
      return;
    }

    if (activeTab === "3d") {
      const err = validateProject3DFile(files[0]);
      if (err) {
        setUploadError(err);
        return;
      }
      onStageThreeD(files[0]);
      return;
    }

    if (activeTab === "gallery" && allowCreateGalleryStaging && onStageGalleryAdd) {
      const err = validateGalleryBatch(files, stagedGallery.length);
      if (err) {
        setUploadError(err);
        return;
      }
      onStageGalleryAdd(files);
    }
  };

  const handleAddCreateGalleryTag = (id: string, existingTags: string[]) => {
    const raw = galleryTagDrafts[id] ?? "";
    const normalized = normalizeGalleryTag(raw);
    if (!normalized) return;

    const validation = validateGalleryTags([...existingTags, normalized]);
    if (!validation.valid) {
      setUploadError(validation.error ?? "Invalid tag.");
      return;
    }
    setUploadError(null);
    const entry = stagedGallery.find((item) => item.id === id);
    onStageGalleryMetaChange?.(id, {
      tags: validation.tags,
      caption: entry?.caption ?? "",
    });
    setGalleryTagDrafts((prev) => ({ ...prev, [id]: "" }));
  };

  const rawImageUrl = stagedImagePreview || imageUrl || null;
  const displayImageUrl = isSafePreviewOrLinkUrl(rawImageUrl) ? rawImageUrl : null;
  const isStagedSvgCover = Boolean(stagedImagePreview && isSvgFile(stagedImage));
  const canOpenCoverInNewTab = Boolean(displayImageUrl && !isStagedSvgCover);

  const rawVideoUrl = stagedVideoPreview || videoUrl || null;
  const displayVideoUrl = isSafePreviewOrLinkUrl(rawVideoUrl) ? rawVideoUrl : null;

  const firstSafeGalleryUrl =
    gallery.length > 0 && isSafePreviewOrLinkUrl(gallery[0].url)
      ? gallery[0].url
      : null;
  const openTargetUrl =
    activeTab === "image"
      ? canOpenCoverInNewTab
        ? displayImageUrl
        : null
      : activeTab === "video"
      ? displayVideoUrl
      : activeTab === "gallery"
      ? firstSafeGalleryUrl
      : null;

  const isTealSurface = mode === "preview" && activeTab === "video";
  const footerActionBtnClass = isTealSurface
    ? "px-1.5 py-0.5 bg-black/15 border border-black/40 hover:bg-black/25 text-black text-[11px]"
    : "px-1.5 py-0.5 bg-black/35 border border-white/35 hover:border-white text-white text-[11px]";

  return (
    <div className="w-full flex flex-col" data-testid="project-media-manager">
      {/* Row 1: Preview | Upload Mode Toggle */}
      <div className="grid grid-cols-2">
        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            onModeChange("preview");
          }}
          aria-pressed={mode === "preview"}
          className={`py-1.5 font-mono text-xs sm:text-sm uppercase transition-colors cursor-pointer ${
            mode === "preview"
              ? "bg-eva-lime text-black font-bold"
              : "bg-eva-lime/35 text-white/85 hover:bg-eva-lime/55"
          }`}
        >
          Preview
        </button>
        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            onModeChange("upload");
          }}
          aria-pressed={mode === "upload"}
          className={`py-1.5 font-mono text-xs sm:text-sm uppercase transition-colors cursor-pointer ${
            mode === "upload"
              ? "bg-eva-orange text-white font-bold"
              : "bg-eva-orange/40 text-white/85 hover:bg-eva-orange/65"
          }`}
        >
          Upload
        </button>
      </div>

      {/* Row 2: Media Sub-tabs */}
      <div className="grid grid-cols-4 gap-0.5 mt-1" role="tablist" aria-label="Drawer media tabs">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const badge =
            tab.key === "gallery" && gallery.length > 0
              ? ` (${gallery.length})`
              : "";
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setUploadError(null);
                onTabChange(tab.key);
              }}
              className={`py-1 px-2 font-mono text-xs transition-opacity cursor-pointer ${
                tab.activeClass
              } ${isActive ? "opacity-100 ring-1 ring-white/80" : "opacity-65 hover:opacity-90"}`}
            >
              {`${tab.label}${badge}`}
            </button>
          );
        })}
      </div>

      {/* Row 3: Dynamic Color Media Viewport Container */}
      <div
        onDragOver={(e) => {
          if (
            mode === "upload" &&
            !isBusy &&
            (activeTab !== "gallery" || allowCreateGalleryStaging)
          ) {
            e.preventDefault();
            setIsDragOver(true);
          }
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          if (
            mode === "upload" &&
            !isBusy &&
            (activeTab !== "gallery" || allowCreateGalleryStaging)
          ) {
            e.preventDefault();
            setIsDragOver(false);
            handleFiles(e.dataTransfer.files);
          }
        }}
        className={`relative p-4 min-h-[250px] flex flex-col justify-between border transition-colors ${viewportSurfaceClass} ${
          isDragOver ? "border-eva-teal ring-1 ring-eva-teal" : "border-white/25"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={activeTabMeta.accept}
          multiple={activeTab === "gallery" && allowCreateGalleryStaging}
          disabled={isBusy}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />

        {/* Top bar: status note + external open */}
        {!(mode === "preview" && activeTab === "gallery") && (
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className={isTealSurface ? "text-black/80 uppercase" : "text-white/85 uppercase"}>
              {mode === "preview" ? `Preview: ${activeTab}` : `Upload: ${activeTab}`}
            </span>
            {openTargetUrl ? (
              <a
                href={openTargetUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open media in new tab"
                className={footerActionBtnClass}
              >
                ↗
              </a>
            ) : activeTab === "3d" && displayThreeDUrl ? (
              <button
                type="button"
                onClick={() => {
                  onOpenLarge3D?.();
                  setIsLargeViewerOpen(true);
                }}
                aria-label="Open large 3D preview"
                className={`${footerActionBtnClass} cursor-pointer`}
              >
                ↗
              </button>
            ) : (
              <span className="px-1.5 py-0.5 border border-current/25 opacity-40 text-xs">
                ↗
              </span>
            )}
          </div>
        )}

        {/* Body */}
        {mode === "preview" ? (
          <div className="flex-1 flex flex-col items-center justify-center my-3 gap-2">
            {activeTab === "image" && (
              <>
                {displayImageUrl ? (
                  <img
                    src={displayImageUrl}
                    alt="Cover preview"
                    className="max-h-40 max-w-full object-contain border border-white/30 bg-black/35"
                  />
                ) : (
                  <div className="p-6 border border-dashed border-white/40 text-xs font-mono text-white/80">
                    No cover image available
                  </div>
                )}
                <div className="w-full flex items-center justify-between gap-2 font-mono text-xs pt-1">
                  <span className="truncate">
                    {stagedImage?.name || deriveFilenameFromUrl(imageUrl, "none")}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {canOpenCoverInNewTab && displayImageUrl && (
                      <a
                        href={displayImageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Open cover image in new tab"
                        className={footerActionBtnClass}
                      >
                        ↗
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onModeChange("upload")}
                      aria-label="Upload replacement cover image"
                      className={`${footerActionBtnClass} cursor-pointer`}
                    >
                      ↑
                    </button>
                    {displayImageUrl && (
                      <a
                        href={displayImageUrl}
                        download={stagedImage?.name || deriveFilenameFromUrl(imageUrl, "cover")}
                        target={isStagedSvgCover ? undefined : "_blank"}
                        rel={isStagedSvgCover ? undefined : "noopener noreferrer"}
                        aria-label="Download cover image"
                        className={footerActionBtnClass}
                      >
                        ↓
                      </a>
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab === "video" && (
              <>
                {displayVideoUrl ? (
                  <video
                    src={displayVideoUrl}
                    controls
                    className="max-h-40 w-full bg-black border border-black/35"
                  />
                ) : (
                  <div className="p-6 border border-dashed border-black/35 text-xs font-mono text-black/80">
                    No video demo attached
                  </div>
                )}
                <div className="w-full flex items-center justify-between gap-2 font-mono text-xs pt-1">
                  <span className="truncate font-semibold">
                    {stagedVideo?.name || deriveFilenameFromUrl(videoUrl, "none")}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {displayVideoUrl && (
                      <a
                        href={displayVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Open video in new tab"
                        className={footerActionBtnClass}
                      >
                        ↗
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onModeChange("upload")}
                      aria-label="Upload replacement video"
                      className={`${footerActionBtnClass} cursor-pointer`}
                    >
                      ↑
                    </button>
                    {displayVideoUrl && (
                      <a
                        href={displayVideoUrl}
                        download={stagedVideo?.name || deriveFilenameFromUrl(videoUrl, "video")}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Download video"
                        className={footerActionBtnClass}
                      >
                        ↓
                      </a>
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab === "3d" && (
              <div className="w-full space-y-2 font-mono text-xs">
                {displayThreeDUrl ? (
                  <>
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch">
                      <div className="flex-1 min-w-0">
                        <ModelViewer
                          modelUrl={displayThreeDUrl}
                          fallbackImageUrl={imageUrl}
                          mode={effectiveThreeDMode}
                          explodeAmount={explodeAmount}
                          initialRotation={
                            supportsThreeDSettings
                              ? threeDSettings?.initialRotation ?? [0, 0, 0]
                              : [0, 0, 0]
                          }
                          enableExplodedView={
                            Boolean(supportsThreeDSettings) &&
                            Boolean(threeDSettings?.enableExplodedView)
                          }
                          resetSignal={resetSignal}
                          onModeAvailabilityChange={(avail) => setCanExplode(avail)}
                          onCurrentRotationChange={setCapturedRotation}
                          className="h-44 w-full border border-white/25"
                        />
                      </div>

                      <div className="w-full sm:w-36 shrink-0 flex flex-col justify-between gap-2 text-left">
                        <div className="space-y-2">
                          {supportsThreeDSettings ? (
                            <>
                              <label className="block space-y-1">
                                <span className="sr-only">3D View Mode</span>
                                <select
                                  aria-label="3D view mode"
                                  value={effectiveThreeDMode}
                                  onChange={(e) =>
                                    setThreeDViewMode(e.target.value as ModelViewerMode)
                                  }
                                  className="w-full px-2 py-1 bg-[#d8d8d8] text-black font-mono text-xs border border-black/40 cursor-pointer"
                                >
                                  <option value="free">free move</option>
                                  <option value="explosion" disabled={!isExplosionEnabled}>
                                    {isExplosionEnabled
                                      ? "explosion"
                                      : "explosion (unavailable)"}
                                  </option>
                                </select>
                              </label>

                              {effectiveThreeDMode === "explosion" && (
                                <label className="block space-y-1 text-[11px] text-white/90">
                                  <span>explode amt</span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={1}
                                    step={0.01}
                                    value={explodeAmount}
                                    onChange={(e) =>
                                      setExplodeAmount(Number.parseFloat(e.target.value))
                                    }
                                    aria-label="Explode amount"
                                    className="w-full accent-white cursor-pointer"
                                  />
                                </label>
                              )}
                            </>
                          ) : (
                            <div className="px-2 py-1 bg-[#d8d8d8] text-black font-mono text-xs border border-black/40">
                              free move
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setResetSignal((prev) => prev + 1)}
                          className="w-full px-2 py-1 bg-white text-black hover:bg-eva-teal font-mono text-xs border border-black/40 cursor-pointer"
                        >
                          Reset view
                        </button>
                      </div>
                    </div>

                    <div className="w-full flex items-center justify-between gap-2 pt-1">
                      <span className="truncate">{threeDFilename}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenLarge3D?.();
                            setIsLargeViewerOpen(true);
                          }}
                          aria-label="Expand 3D viewer"
                          className={`${footerActionBtnClass} cursor-pointer`}
                        >
                          ↗
                        </button>
                        <button
                          type="button"
                          onClick={() => onModeChange("upload")}
                          aria-label="Upload replacement 3D model"
                          className={`${footerActionBtnClass} cursor-pointer`}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void downloadAssetAsBlob(displayThreeDUrl, threeDFilename);
                          }}
                          aria-label="Download 3D model"
                          className={`${footerActionBtnClass} cursor-pointer`}
                        >
                          ↓
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-6 border border-dashed border-white/30 text-center text-white/75">
                    No 3D model attached
                  </div>
                )}
              </div>
            )}

            {activeTab === "gallery" && (
              <GalleryCarouselPreview
                gallery={gallery}
                onSwitchToUpload={() => onModeChange("upload")}
              />
            )}
          </div>
        ) : activeTab === "gallery" && !allowCreateGalleryStaging ? (
          <div className="my-2">
            <GalleryUploadManager
              gallery={gallery}
              onGalleryUpload={onGalleryUpload}
              onGalleryUpdateItem={onGalleryUpdateItem}
              onGalleryReorder={onGalleryReorder}
              onGalleryDeleteItem={onGalleryDeleteItem}
              isBusy={isBusy}
              onError={setUploadError}
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center my-3 gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isBusy}
              className="w-full py-5 border border-dashed border-white/40 hover:border-white flex flex-col items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <svg
                width="28"
                height="28"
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
              <span className="font-mono text-xs sm:text-sm">
                Drag and drop or click to upload
              </span>
            </button>

            {activeTab === "image" && stagedImage && (
              <div className="flex items-center gap-2 font-mono text-xs bg-black/40 px-2.5 py-1 border border-white/25">
                <span className="truncate max-w-[180px]">
                  {`Staged: ${stagedImage.name} (${formatFileSize(stagedImage.size)})`}
                </span>
                <button
                  type="button"
                  onClick={() => onStageImage(null)}
                  disabled={isBusy}
                  className="text-eva-red font-bold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            {activeTab === "video" && stagedVideo && (
              <div className="flex items-center gap-2 font-mono text-xs bg-black/40 px-2.5 py-1 border border-white/25">
                <span className="truncate max-w-[180px]">
                  {`Staged: ${stagedVideo.name} (${formatFileSize(stagedVideo.size)})`}
                </span>
                <button
                  type="button"
                  onClick={() => onStageVideo(null)}
                  disabled={isBusy}
                  className="text-eva-red font-bold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            {activeTab === "3d" && (
              <div className="w-full space-y-2 font-mono text-xs">
                <div className="text-[10px] text-white/75 text-center">
                  .glb only · max 100 MB (Cloudinary free tier limit: 10 MB)
                </div>

                {stagedThreeD && (
                  <div className="flex items-center justify-between bg-black/40 px-2.5 py-1 border border-eva-lime/50">
                    <span className="truncate text-eva-lime">
                      {`Staged: ${stagedThreeD.name} (${formatFileSize(stagedThreeD.size)})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStageThreeD(null)}
                      disabled={isBusy}
                      className="text-eva-red font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {supportsThreeDSettings && threeDSettings && onThreeDSettingsChange && (
                  <div className="p-2 bg-black/40 border border-white/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={threeDSettings.enableExplodedView}
                          onChange={(e) =>
                            onThreeDSettingsChange({
                              ...threeDSettings,
                              enableExplodedView: e.target.checked,
                            })
                          }
                          disabled={isBusy}
                          className="accent-eva-teal"
                        />
                        <span>exploded view</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          onThreeDSettingsChange({
                            ...threeDSettings,
                            initialRotation: capturedRotation,
                          });
                        }}
                        disabled={isBusy || !displayThreeDUrl}
                        className="px-2 py-0.5 bg-white/10 hover:bg-white/20 border border-white/40 text-white text-[11px] cursor-pointer disabled:opacity-45"
                      >
                        use current view
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(["X", "Y", "Z"] as const).map((axis, idx) => (
                        <label key={axis} className="block text-[10px]">
                          {`Rot ${axis} (rad)`}
                          <input
                            type="number"
                            step="0.05"
                            value={threeDSettings.initialRotation[idx] ?? 0}
                            onChange={(e) => {
                              const parsed = Number.parseFloat(e.target.value);
                              const nextRot: [number, number, number] = [
                                ...threeDSettings.initialRotation,
                              ] as [number, number, number];
                              nextRot[idx] = Number.isFinite(parsed) ? parsed : 0;
                              onThreeDSettingsChange({
                                ...threeDSettings,
                                initialRotation: nextRot,
                              });
                            }}
                            disabled={isBusy}
                            className="mt-0.5 w-full bg-black border border-white/30 px-1 py-0.5 text-white text-xs"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "gallery" && allowCreateGalleryStaging && stagedGallery.length > 0 && (
              <div className="w-full space-y-2 max-h-44 overflow-y-auto eva-custom-scrollbar pr-1">
                {stagedGallery.map((entry, idx) => (
                  <div key={entry.id} className="bg-black/50 border border-white/25 p-2 text-xs font-mono space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px]">
                        {`#${idx + 1} ${entry.file.name} (${Math.min(stagedGallery.length, MAX_GALLERY_BATCH)}/${MAX_GALLERY_BATCH})`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onStageGalleryRemove?.(entry.id)}
                        disabled={isBusy}
                        className="text-eva-red text-[10px] uppercase font-bold cursor-pointer"
                      >
                        Del
                      </button>
                    </div>
                    <input
                      type="text"
                      value={entry.caption}
                      maxLength={MAX_GALLERY_CAPTION_LENGTH}
                      onChange={(e) =>
                        onStageGalleryMetaChange?.(entry.id, {
                          tags: entry.tags,
                          caption: e.target.value,
                        })
                      }
                      disabled={isBusy}
                      placeholder="caption (max 200)"
                      className="w-full bg-black border border-white/30 px-1.5 py-0.5 text-[11px] text-white"
                    />
                    <div className="flex flex-wrap items-center gap-1">
                      {entry.tags.map((tag) => (
                        <span key={tag} className="inline-flex items-center gap-1 bg-black border border-white/30 px-1 text-[10px]">
                          {tag}
                          <button
                            type="button"
                            onClick={() =>
                              onStageGalleryMetaChange?.(entry.id, {
                                tags: entry.tags.filter((t) => t !== tag),
                                caption: entry.caption,
                              })
                            }
                            className="text-eva-red cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      {entry.tags.length < MAX_GALLERY_TAGS && (
                        <span className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            value={galleryTagDrafts[entry.id] ?? ""}
                            onChange={(e) =>
                              setGalleryTagDrafts((prev) => ({
                                ...prev,
                                [entry.id]: e.target.value,
                              }))
                            }
                            placeholder="tag"
                            className="w-16 bg-black border border-white/30 px-1 py-0.5 text-[10px]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddCreateGalleryTag(entry.id, entry.tags)}
                            className="px-1 bg-black border border-eva-teal text-eva-teal text-[10px] cursor-pointer"
                          >
                            +
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {sizeWarnings.length > 0 && (
          <div
            role="status"
            data-testid="drawer-cloudinary-size-warning"
            className="mt-2 px-2 py-1 bg-black/85 border border-eva-orange text-eva-orange font-mono text-[11px] space-y-1"
          >
            {sizeWarnings.map((warn, idx) => (
              <div key={idx}>{warn}</div>
            ))}
          </div>
        )}

        {uploadError && (
          <div role="alert" className="mt-2 px-2 py-1 bg-black/80 border border-eva-red text-eva-red font-mono text-[11px]">
            {uploadError}
          </div>
        )}
      </div>

      {displayThreeDUrl && (
        <Large3DViewerModal
          isOpen={isLargeViewerOpen}
          modelUrl={displayThreeDUrl}
          filename={threeDFilename}
          fallbackImageUrl={imageUrl}
          initialRotation={
            supportsThreeDSettings
              ? threeDSettings?.initialRotation ?? [0, 0, 0]
              : [0, 0, 0]
          }
          enableExplodedView={
            Boolean(supportsThreeDSettings) &&
            Boolean(threeDSettings?.enableExplodedView)
          }
          onClose={() => setIsLargeViewerOpen(false)}
          onReplaceFile={(file) => {
            onStageThreeD(file);
            setIsLargeViewerOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default ProjectMediaManager;
