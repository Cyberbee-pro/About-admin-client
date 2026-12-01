"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { GalleryImage, ThreeDModelConfig } from "@/lib/api/types";
import { MediaPaneMode, ProjectMediaTab, StagedGalleryEntry } from "../contracts";
import {
  collectCloudinarySizeWarnings,
  deriveFilenameFromUrl,
  formatFileSize,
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

export interface DrawerMediaPaneProps {
  mode: MediaPaneMode;
  onModeChange: (mode: MediaPaneMode) => void;
  activeTab: ProjectMediaTab;
  onTabChange: (tab: ProjectMediaTab) => void;
  imageUrl?: string | null;
  videoUrl?: string | null;
  threeDModel?: ThreeDModelConfig | null;
  threeDFileUrl?: string | null;
  gallery?: GalleryImage[];
  stagedImage: File | null;
  stagedVideo: File | null;
  stagedThreeD: File | null;
  onStageImage: (file: File | null) => void;
  onStageVideo: (file: File | null) => void;
  onStageThreeD: (file: File | null) => void;
  supportsThreeDSettings?: boolean;
  threeDSettings?: {
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  };
  onThreeDSettingsChange?: (settings: {
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  }) => void;
  /** Gallery staging is ONLY enabled on version creation (`POST`), never on `PUT`. */
  allowCreateGalleryStaging?: boolean;
  stagedGallery?: StagedGalleryEntry[];
  onStageGalleryAdd?: (files: File[]) => void;
  onStageGalleryRemove?: (id: string) => void;
  onStageGalleryMetaChange?: (
    id: string,
    meta: { tags?: string[]; caption?: string }
  ) => void;
  disabled?: boolean;
}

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

export function DrawerMediaPane({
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
  allowCreateGalleryStaging = false,
  stagedGallery = [],
  onStageGalleryAdd,
  onStageGalleryRemove,
  onStageGalleryMetaChange,
  disabled = false,
}: DrawerMediaPaneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [galleryTagDrafts, setGalleryTagDrafts] = useState<Record<string, string>>({});

  const stagedImagePreview = useMemo(
    () => (stagedImage ? URL.createObjectURL(stagedImage) : null),
    [stagedImage]
  );
  const stagedVideoPreview = useMemo(
    () => (stagedVideo ? URL.createObjectURL(stagedVideo) : null),
    [stagedVideo]
  );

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

  const effective3DUrl = threeDModel?.fileUrl || threeDFileUrl || null;
  const activeTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];

  const handleFiles = (fileList: FileList | File[] | null) => {
    if (!fileList || disabled) return;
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

  const handleAddGalleryTag = (id: string, existingTags: string[]) => {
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

  const displayImageUrl = stagedImagePreview || imageUrl || null;
  const displayVideoUrl = stagedVideoPreview || videoUrl || null;
  const sizeWarnings = useMemo(
    () =>
      collectCloudinarySizeWarnings({
        imageFile: stagedImage,
        threeDFile: stagedThreeD,
        galleryFiles: stagedGallery.map((g) => g.file),
      }),
    [stagedImage, stagedThreeD, stagedGallery]
  );
  const openTargetUrl =
    activeTab === "image"
      ? displayImageUrl
      : activeTab === "video"
      ? displayVideoUrl
      : activeTab === "gallery" && gallery.length > 0
      ? gallery[0].url
      : null;

  return (
    <div className="w-full flex flex-col" data-testid="drawer-media-pane">
      {/* Row 1: Preview | Upload Mode Toggle matching edit projects.png */}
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
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Row 3: Deep Blue Media Viewport Container matching edit projects.png */}
      <div
        onDragOver={(e) => {
          if (mode === "upload" && !disabled) {
            e.preventDefault();
            setIsDragOver(true);
          }
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          if (mode === "upload" && !disabled) {
            e.preventDefault();
            setIsDragOver(false);
            handleFiles(e.dataTransfer.files);
          }
        }}
        className={`relative bg-[#1740A2] text-white p-4 min-h-[250px] flex flex-col justify-between border ${
          isDragOver ? "border-eva-teal ring-1 ring-eva-teal" : "border-white/25"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={activeTabMeta.accept}
          multiple={activeTab === "gallery" && allowCreateGalleryStaging}
          disabled={disabled}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />

        {/* Top bar: status note + external open */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
          <span className="text-white/80 uppercase">
            {mode === "preview" ? `Preview: ${activeTab}` : `Upload: ${activeTab}`}
          </span>
          {openTargetUrl ? (
            <a
              href={openTargetUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open media in new tab"
              className="px-1.5 py-0.5 bg-black/35 border border-white/35 hover:border-white text-xs"
            >
              ↗
            </a>
          ) : (
            <span className="px-1.5 py-0.5 border border-white/20 text-white/40 text-xs">
              ↗
            </span>
          )}
        </div>

        {/* Body */}
        {mode === "preview" ? (
          <div className="flex-1 flex flex-col items-center justify-center my-3 gap-2">
            {activeTab === "image" && (
              <>
                {displayImageUrl ? (
                  <img
                    src={displayImageUrl}
                    alt="Cover preview"
                    className="max-h-40 max-w-full object-contain border border-white/30 bg-black/40"
                  />
                ) : (
                  <div className="p-6 border border-dashed border-white/30 text-xs font-mono text-white/70">
                    No cover image available
                  </div>
                )}
                <span className="font-mono text-xs text-white/90 truncate max-w-full">
                  {stagedImage?.name || deriveFilenameFromUrl(imageUrl, "none")}
                </span>
              </>
            )}

            {activeTab === "video" && (
              <>
                {displayVideoUrl ? (
                  <video
                    src={displayVideoUrl}
                    controls
                    className="max-h-40 w-full bg-black border border-white/30"
                  />
                ) : (
                  <div className="p-6 border border-dashed border-white/30 text-xs font-mono text-white/70">
                    No video demo attached
                  </div>
                )}
                <span className="font-mono text-xs text-white/90 truncate max-w-full">
                  {stagedVideo?.name || deriveFilenameFromUrl(videoUrl, "none")}
                </span>
              </>
            )}

            {activeTab === "3d" && (
              <div className="w-full space-y-2 text-center font-mono text-xs">
                {stagedThreeD || effective3DUrl ? (
                  <div className="p-4 bg-black/40 border border-eva-lime/60 space-y-1.5">
                    <div className="text-eva-lime font-bold">3D Asset Attached (.glb)</div>
                    <div className="text-white/90 truncate">
                      {stagedThreeD?.name || deriveFilenameFromUrl(effective3DUrl, "model.glb")}
                    </div>
                    {supportsThreeDSettings && threeDSettings && (
                      <div className="text-[11px] text-white/75">
                        Exploded View: {threeDSettings.enableExplodedView ? "Enabled" : "Off"} ·
                        Rot (rad): [{threeDSettings.initialRotation.join(", ")}]
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-6 border border-dashed border-white/30 text-white/70">
                    No 3D model attached
                  </div>
                )}
              </div>
            )}

            {activeTab === "gallery" && (
              <div className="w-full space-y-2 text-center font-mono text-xs">
                {gallery.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                    {gallery.map((g, idx) => (
                      <div key={g._id || idx} className="bg-black/40 border border-white/25 p-1">
                        <img
                          src={g.url}
                          alt={g.caption || `Gallery ${idx + 1}`}
                          className="w-full h-16 object-cover"
                        />
                        {g.caption && (
                          <div className="truncate text-[10px] text-white/80 mt-0.5">
                            {g.caption}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 border border-dashed border-white/30 text-white/70">
                    No gallery images ({stagedGallery.length} staged)
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center my-3 gap-3">
            {activeTab === "gallery" && !allowCreateGalleryStaging ? (
              <div className="p-4 border border-dashed border-white/35 bg-black/30 text-center font-mono text-xs space-y-1">
                <div className="text-eva-teal font-bold uppercase">
                  Dedicated Gallery Management (Phase 3b)
                </div>
                <p className="text-white/80 text-[11px]">
                  Existing project/version gallery items use dedicated gallery endpoints rather than PUT save ({gallery.length} saved).
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={disabled}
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
                      disabled={disabled}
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
                      disabled={disabled}
                      className="text-eva-red font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {activeTab === "3d" && (
                  <div className="w-full space-y-2 font-mono text-xs">
                    {stagedThreeD && (
                      <div className="flex items-center justify-between bg-black/40 px-2.5 py-1 border border-eva-lime/50">
                        <span className="truncate text-eva-lime">
                          {`Staged: ${stagedThreeD.name} (${formatFileSize(stagedThreeD.size)})`}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStageThreeD(null)}
                          disabled={disabled}
                          className="text-eva-red font-bold cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}

                    {supportsThreeDSettings && threeDSettings && onThreeDSettingsChange && (
                      <div className="p-2 bg-black/40 border border-white/25 space-y-1.5">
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
                            disabled={disabled}
                            className="accent-eva-teal"
                          />
                          <span>Enable Exploded View</span>
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(["X", "Y", "Z"] as const).map((axis, idx) => (
                            <label key={axis} className="block text-[10px]">
                              Rot {axis} (rad)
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
                                disabled={disabled}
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
                            #{idx + 1} {entry.file.name} ({Math.min(stagedGallery.length, MAX_GALLERY_BATCH)}/{MAX_GALLERY_BATCH})
                          </span>
                          <button
                            type="button"
                            onClick={() => onStageGalleryRemove?.(entry.id)}
                            disabled={disabled}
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
                          disabled={disabled}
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
                                onClick={() => handleAddGalleryTag(entry.id, entry.tags)}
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
              </>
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
    </div>
  );
}

export default DrawerMediaPane;
