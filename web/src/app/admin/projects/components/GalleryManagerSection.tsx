"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { GalleryImage, GalleryMetaItem } from "@/lib/api/types";
import DeleteConfirmModal from "@/app/admin/skills-achievements/components/DeleteConfirmModal";
import { StagedGalleryEntry } from "../contracts";
import {
  collectCloudinarySizeWarnings,
  deriveFilenameFromUrl,
  formatFileSize,
  isSafePreviewOrLinkUrl,
  MAX_GALLERY_BATCH,
  MAX_GALLERY_CAPTION_LENGTH,
  MAX_GALLERY_ITEMS,
  MAX_GALLERY_TAGS,
  normalizeGalleryTag,
  validateGalleryBatch,
  validateGalleryCaption,
  validateGalleryTags,
  validateProjectImageFile,
} from "../utils";

export interface GalleryCarouselPreviewProps {
  gallery: GalleryImage[];
  onSwitchToUpload: () => void;
}

/**
 * Interactive Gallery carousel (`<` / `>`) + open/upload/download icons
 * and compact read-only tag/caption strip matching `edit projects gallery.png`.
 */
export function GalleryCarouselPreview({
  gallery,
  onSwitchToUpload,
}: GalleryCarouselPreviewProps) {
  const [rawIndex, setRawIndex] = useState(0);

  if (gallery.length === 0) {
    return (
      <div
        data-testid="gallery-carousel-empty"
        className="p-6 border border-dashed border-white/35 text-center font-mono text-xs text-white/80 space-y-2"
      >
        <div>No gallery images saved yet.</div>
        <button
          type="button"
          onClick={onSwitchToUpload}
          className="px-3 py-1 bg-black/45 border border-white/40 hover:border-white text-white text-[11px] uppercase cursor-pointer"
        >
          Upload Gallery Images
        </button>
      </div>
    );
  }

  const activeIndex = ((rawIndex % gallery.length) + gallery.length) % gallery.length;
  const current = gallery[activeIndex];
  const hasSafeUrl = isSafePreviewOrLinkUrl(current.url);
  const filename = deriveFilenameFromUrl(current.url, `gallery-${activeIndex + 1}`);

  const handlePrev = () => {
    setRawIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
  };

  const handleNext = () => {
    setRawIndex((prev) => (prev + 1) % gallery.length);
  };

  return (
    <div className="w-full space-y-2.5" data-testid="gallery-carousel-preview">
      {/* Main Centered Image Viewport */}
      <div className="w-full flex items-center justify-center bg-black/35 border border-white/25 min-h-[156px] p-2">
        {hasSafeUrl ? (
          <img
            src={current.url}
            alt={current.caption || filename}
            className="max-h-44 max-w-full object-contain"
          />
        ) : (
          <span className="font-mono text-xs text-white/70">
            Invalid gallery asset URL
          </span>
        )}
      </div>

      {/* Footer Strip: < filename (1/N) > + Open / Upload / Download */}
      <div className="flex items-center justify-between gap-2 font-mono text-xs text-white">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={handlePrev}
            disabled={gallery.length <= 1}
            aria-label="Previous gallery image"
            className="px-2 py-0.5 bg-black/35 border border-white/35 hover:border-white disabled:opacity-40 cursor-pointer"
          >
            &lt;
          </button>

          <span className="truncate text-center flex-1">
            {`${filename} (${activeIndex + 1}/${gallery.length})`}
          </span>

          <button
            type="button"
            onClick={handleNext}
            disabled={gallery.length <= 1}
            aria-label="Next gallery image"
            className="px-2 py-0.5 bg-black/35 border border-white/35 hover:border-white disabled:opacity-40 cursor-pointer"
          >
            &gt;
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasSafeUrl && (
            <a
              href={current.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${filename} in new tab`}
              className="px-1.5 py-0.5 bg-black/35 border border-white/35 hover:border-white text-[11px]"
            >
              ↗
            </a>
          )}
          <button
            type="button"
            onClick={onSwitchToUpload}
            aria-label="Manage gallery images"
            className="px-1.5 py-0.5 bg-black/35 border border-white/35 hover:border-white text-[11px] cursor-pointer"
          >
            ↑
          </button>
          {hasSafeUrl && (
            <a
              href={current.url}
              download={filename}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Download ${filename}`}
              className="px-1.5 py-0.5 bg-black/35 border border-white/35 hover:border-white text-[11px]"
            >
              ↓
            </a>
          )}
        </div>
      </div>

      {/* Small Read-Only Tag & Caption Strip */}
      {(current.caption || (current.tags && current.tags.length > 0)) && (
        <div
          data-testid="gallery-preview-meta-strip"
          className="px-2.5 py-1.5 bg-black/45 border border-white/20 space-y-1 font-mono text-[11px]"
        >
          {current.caption && (
            <p className="text-white/90 break-words">{current.caption}</p>
          )}
          {current.tags && current.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {current.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 bg-black/70 border border-white/30 text-eva-teal text-[10px]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface SavedGalleryRowProps {
  item: GalleryImage;
  index: number;
  total: number;
  isBusy: boolean;
  onSaveMeta: (
    imageId: string,
    updates: { tags: string[]; caption: string },
    replacementFile?: File
  ) => Promise<void>;
  onMove: (index: number, direction: -1 | 1) => Promise<void>;
  onRequestDelete: (item: GalleryImage) => void;
  onRowError: (message: string | null) => void;
}

function SavedGalleryRow({
  item,
  index,
  total,
  isBusy,
  onSaveMeta,
  onMove,
  onRequestDelete,
  onRowError,
}: SavedGalleryRowProps) {
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [tags, setTags] = useState<string[]>(item.tags || []);
  const [caption, setCaption] = useState(item.caption || "");
  const [tagDraft, setTagDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const filename = deriveFilenameFromUrl(item.url, `image-${index + 1}`);
  const initialTagsKey = (item.tags || []).join(",");
  const currentTagsKey = tags.join(",");
  const isDirty =
    initialTagsKey !== currentTagsKey || (item.caption || "") !== caption;

  const handleAddTag = () => {
    const normalized = normalizeGalleryTag(tagDraft);
    if (!normalized) return;

    const res = validateGalleryTags([...tags, normalized]);
    if (!res.valid) {
      setLocalError(res.error ?? "Invalid tag.");
      return;
    }
    setLocalError(null);
    onRowError(null);
    setTags(res.tags);
    setTagDraft("");
  };

  const handleRemoveTag = (target: string) => {
    setLocalError(null);
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleCommitMeta = async (replacementFile?: File) => {
    const tagRes = validateGalleryTags(tags);
    if (!tagRes.valid) {
      const msg = tagRes.error ?? "Invalid tags.";
      setLocalError(msg);
      onRowError(msg);
      return;
    }
    const capRes = validateGalleryCaption(caption);
    if (!capRes.valid) {
      const msg = capRes.error ?? "Invalid caption.";
      setLocalError(msg);
      onRowError(msg);
      return;
    }

    setLocalError(null);
    onRowError(null);
    try {
      await onSaveMeta(
        item._id,
        { tags: tagRes.tags, caption: capRes.caption },
        replacementFile
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to save row.");
    }
  };

  const handleReplaceSelect = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file || isBusy) return;
    const err = validateProjectImageFile(file);
    if (err) {
      setLocalError(err);
      onRowError(err);
      return;
    }
    void handleCommitMeta(file);
  };

  return (
    <div
      data-testid={`saved-gallery-row-${item._id}`}
      className="bg-black/50 border border-white/25 p-2.5 space-y-2 font-mono text-xs"
    >
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        disabled={isBusy}
        onChange={(e) => {
          handleReplaceSelect(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Row Top: Thumbnail, Filename, Reorder Up/Down, Replace, Del */}
      <div className="flex items-start gap-2">
        <img
          src={item.url}
          alt={item.caption || filename}
          className="w-11 h-11 object-cover border border-white/30 bg-black shrink-0"
        />

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-semibold text-white">
              {`#${index + 1} ${filename}`}
            </span>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void onMove(index, -1)}
                disabled={isBusy || index === 0}
                aria-label={`Move gallery image ${index + 1} up`}
                className="px-1.5 py-0.5 bg-black border border-white/35 hover:border-white text-[10px] cursor-pointer disabled:opacity-35"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => void onMove(index, 1)}
                disabled={isBusy || index === total - 1}
                aria-label={`Move gallery image ${index + 1} down`}
                className="px-1.5 py-0.5 bg-black border border-white/35 hover:border-white text-[10px] cursor-pointer disabled:opacity-35"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => replaceInputRef.current?.click()}
                disabled={isBusy}
                aria-label={`Replace image ${index + 1}`}
                className="px-1.5 py-0.5 bg-black border border-eva-teal/60 text-eva-teal hover:bg-eva-teal/15 text-[10px] uppercase cursor-pointer disabled:opacity-40"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(item)}
                disabled={isBusy}
                aria-label={`Delete gallery image ${index + 1}`}
                className="px-1.5 py-0.5 bg-eva-red/90 hover:bg-eva-red text-white text-[10px] uppercase cursor-pointer disabled:opacity-40"
              >
                Del
              </button>
            </div>
          </div>

          {/* Caption Input + Save Row Button */}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={caption}
              maxLength={MAX_GALLERY_CAPTION_LENGTH}
              onChange={(e) => setCaption(e.target.value)}
              disabled={isBusy}
              placeholder="caption (max 200 chars)"
              aria-label={`Caption for saved gallery image ${index + 1}`}
              className="flex-1 bg-black border border-white/30 px-1.5 py-0.5 text-[11px] text-white focus:outline-none focus:border-eva-teal"
            />
            <span className="text-[10px] text-white/55 shrink-0">
              {`${caption.length}/${MAX_GALLERY_CAPTION_LENGTH}`}
            </span>
            <button
              type="button"
              onClick={() => void handleCommitMeta()}
              disabled={isBusy || !isDirty}
              aria-label={`Save metadata for gallery image ${index + 1}`}
              className={`px-2 py-0.5 text-[10px] uppercase cursor-pointer ${
                isDirty
                  ? "bg-eva-lime text-black font-bold hover:opacity-90"
                  : "bg-black/60 border border-white/25 text-white/45"
              } disabled:cursor-not-allowed`}
            >
              Save Meta
            </button>
          </div>
        </div>
      </div>

      {/* Removable Tag Chips + Tag Adder */}
      <div className="flex flex-wrap items-center gap-1">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 bg-black border border-white/35 px-1.5 py-0.5 text-[10px]"
          >
            <span>{tag}</span>
            <button
              type="button"
              onClick={() => handleRemoveTag(tag)}
              disabled={isBusy}
              aria-label={`Remove tag ${tag}`}
              className="text-white/60 hover:text-eva-red cursor-pointer disabled:opacity-40"
            >
              ×
            </button>
          </span>
        ))}

        {tags.length < MAX_GALLERY_TAGS && (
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
              disabled={isBusy}
              placeholder="add tag"
              aria-label={`Add tag for saved gallery image ${index + 1}`}
              className="w-20 bg-black border border-white/30 px-1.5 py-0.5 text-[10px] text-white focus:outline-none focus:border-eva-teal"
            />
            <button
              type="button"
              onClick={handleAddTag}
              disabled={isBusy}
              className="px-1.5 py-0.5 bg-[#1740A2] hover:bg-[#1f4dc2] text-white text-[10px] uppercase cursor-pointer disabled:opacity-40"
            >
              +Tag
            </button>
          </div>
        )}
      </div>

      {localError && (
        <div role="alert" className="text-eva-red text-[11px]">
          {localError}
        </div>
      )}
    </div>
  );
}

export interface GalleryUploadManagerProps {
  gallery: GalleryImage[];
  onGalleryUpload: (files: File[], meta: GalleryMetaItem[]) => Promise<void>;
  onGalleryUpdateItem: (
    imageId: string,
    updates: { tags?: string[]; caption?: string },
    replacementFile?: File
  ) => Promise<void>;
  onGalleryReorder: (orderedIds: string[]) => Promise<void>;
  onGalleryDeleteItem: (imageId: string) => Promise<void>;
  isBusy: boolean;
  onError: (msg: string | null) => void;
}

/**
 * Dedicated Upload > Gallery management view for existing projects and existing versions.
 */
export function GalleryUploadManager({
  gallery,
  onGalleryUpload,
  onGalleryUpdateItem,
  onGalleryReorder,
  onGalleryDeleteItem,
  isBusy,
  onError,
}: GalleryUploadManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [queued, setQueued] = useState<StagedGalleryEntry[]>([]);
  const [queueTagDrafts, setQueueTagDrafts] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<GalleryImage | null>(null);

  const queuedUrlsRef = useRef<string[]>([]);
  useEffect(() => {
    queuedUrlsRef.current = queued.map((q) => q.previewUrl);
  }, [queued]);
  useEffect(() => {
    return () => {
      queuedUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const sizeWarnings = useMemo(
    () =>
      collectCloudinarySizeWarnings({
        galleryFiles: queued.map((q) => q.file),
      }),
    [queued]
  );

  const handleSelectBatch = (fileList: FileList | null) => {
    if (!fileList || isBusy) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const batchError = validateGalleryBatch(files, gallery.length + queued.length);
    if (batchError) {
      onError(batchError);
      return;
    }

    onError(null);
    const nextEntries: StagedGalleryEntry[] = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      tags: [],
      caption: "",
    }));
    setQueued((prev) => [...prev, ...nextEntries]);
  };

  const handleRemoveQueued = (id: string) => {
    setQueued((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleAddQueuedTag = (entry: StagedGalleryEntry) => {
    const normalized = normalizeGalleryTag(queueTagDrafts[entry.id] ?? "");
    if (!normalized) return;

    const res = validateGalleryTags([...entry.tags, normalized]);
    if (!res.valid) {
      onError(res.error ?? "Invalid gallery tag.");
      return;
    }
    onError(null);
    setQueued((prev) =>
      prev.map((q) => (q.id === entry.id ? { ...q, tags: res.tags } : q))
    );
    setQueueTagDrafts((prev) => ({ ...prev, [entry.id]: "" }));
  };

  const handleUploadQueued = async () => {
    if (queued.length === 0 || isBusy) return;
    const meta: GalleryMetaItem[] = [];
    for (let i = 0; i < queued.length; i += 1) {
      const entry = queued[i];
      const tagRes = validateGalleryTags(entry.tags);
      if (!tagRes.valid) {
        onError(`Queued image #${i + 1}: ${tagRes.error}`);
        return;
      }
      const capRes = validateGalleryCaption(entry.caption);
      if (!capRes.valid) {
        onError(`Queued image #${i + 1}: ${capRes.error}`);
        return;
      }
      meta.push({ tags: tagRes.tags, caption: capRes.caption });
    }

    onError(null);
    try {
      await onGalleryUpload(
        queued.map((q) => q.file),
        meta
      );
      setQueued((prev) => {
        prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        return [];
      });
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Failed to upload gallery images."
      );
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= gallery.length || isBusy) return;

    const reordered = [...gallery];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const orderedIds = reordered.map((item) => item._id);

    onError(null);
    try {
      await onGalleryReorder(orderedIds);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Failed to reorder gallery."
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await onGalleryDeleteItem(deleteTarget._id);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Failed to delete gallery image."
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  const canAddMore = gallery.length + queued.length < MAX_GALLERY_ITEMS;

  return (
    <div className="w-full space-y-3" data-testid="gallery-upload-manager">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        disabled={isBusy || !canAddMore}
        aria-label="Add gallery images"
        onChange={(e) => {
          handleSelectBatch(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Batch Selector & Upload Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/20 font-mono text-xs">
        <span className="text-white/85">
          {`Saved: ${gallery.length}/${MAX_GALLERY_ITEMS} • Max ${MAX_GALLERY_BATCH}/batch`}
        </span>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy || !canAddMore}
          className="px-2.5 py-1 bg-black/50 border border-eva-teal text-eva-teal hover:bg-eva-teal/15 text-[11px] uppercase cursor-pointer disabled:opacity-40"
        >
          + Add Gallery Images
        </button>
      </div>

      {/* Queued Batch for Upload */}
      {queued.length > 0 && (
        <div
          data-testid="gallery-queued-batch"
          className="space-y-2 p-2 bg-black/60 border border-eva-teal/50"
        >
          {queued.map((entry, idx) => (
            <div key={entry.id} className="space-y-1.5 border-b border-white/15 pb-2 last:border-b-0 last:pb-0 font-mono text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] text-white">
                  {`New #${idx + 1}: ${entry.file.name} (${formatFileSize(entry.file.size)})`}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveQueued(entry.id)}
                  disabled={isBusy}
                  className="text-eva-red text-[10px] uppercase font-bold cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={entry.caption}
                maxLength={MAX_GALLERY_CAPTION_LENGTH}
                onChange={(e) =>
                  setQueued((prev) =>
                    prev.map((q) =>
                      q.id === entry.id ? { ...q, caption: e.target.value } : q
                    )
                  )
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
                        setQueued((prev) =>
                          prev.map((q) =>
                            q.id === entry.id
                              ? { ...q, tags: q.tags.filter((t) => t !== tag) }
                              : q
                          )
                        )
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
                      value={queueTagDrafts[entry.id] ?? ""}
                      onChange={(e) =>
                        setQueueTagDrafts((prev) => ({
                          ...prev,
                          [entry.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddQueuedTag(entry);
                        }
                      }}
                      placeholder="tag"
                      className="w-16 bg-black border border-white/30 px-1 py-0.5 text-[10px]"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddQueuedTag(entry)}
                      className="px-1 bg-black border border-eva-teal text-eva-teal text-[10px] cursor-pointer"
                    >
                      +
                    </button>
                  </span>
                )}
              </div>
            </div>
          ))}

          {sizeWarnings.length > 0 && (
            <div
              role="status"
              className="px-2 py-1 bg-black/85 border border-eva-orange text-eva-orange font-mono text-[11px]"
            >
              {sizeWarnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleUploadQueued()}
            disabled={isBusy}
            className="w-full py-1.5 bg-eva-lime text-black font-mono font-bold text-xs uppercase hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            {isBusy
              ? "Uploading..."
              : `Upload ${queued.length} Gallery Image${queued.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}

      {/* Saved Gallery Item Rows */}
      {gallery.length === 0 ? (
        <div className="p-4 border border-dashed border-white/30 text-center font-mono text-xs text-white/75">
          No saved gallery items yet. Click &ldquo;+ Add Gallery Images&rdquo; above.
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto eva-custom-scrollbar pr-1">
          {gallery.map((item, idx) => (
            <SavedGalleryRow
              key={`${item._id}-${item.url}-${item.caption}-${(item.tags || []).join(",")}`}
              item={item}
              index={idx}
              total={gallery.length}
              isBusy={isBusy}
              onSaveMeta={onGalleryUpdateItem}
              onMove={handleMove}
              onRequestDelete={setDeleteTarget}
              onRowError={onError}
            />
          ))}
        </div>
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          isOpen={true}
          itemType="gallery image"
          itemName={deriveFilenameFromUrl(deleteTarget.url, "Gallery Image")}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setDeleteTarget(null)}
          isDeleting={isBusy}
        />
      )}
    </div>
  );
}
