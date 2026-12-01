import { Project } from "@/lib/api/types";
import {
  addProjectGallery,
  addVersionGallery,
  deleteProjectGalleryImage,
  deleteVersionGalleryImage,
  getProjectBySlug,
  reorderProjectGallery,
  reorderVersionGallery,
  updateProjectGalleryImage,
  updateVersionGalleryImage,
} from "@/lib/api/projectService";
import { ProjectMediaManagerProps } from "./contracts";
import { formatUploadErrorMessage } from "./utils";

export type GalleryTarget =
  | { kind: "project"; slug: string }
  | { kind: "version"; slug: string; versionId: string };

export interface BuildGalleryHandlersOptions {
  target: GalleryTarget;
  setBusy: (busy: boolean) => void;
  onAuthoritativeProject: (project: Project) => Promise<void>;
  onNotice: (notice: { type: "success" | "error"; message: string }) => void;
}

export type GalleryActionHandlers = Pick<
  ProjectMediaManagerProps,
  | "onGalleryUpload"
  | "onGalleryUpdateItem"
  | "onGalleryReorder"
  | "onGalleryDeleteItem"
>;

/**
 * Reloads authoritative project state from `/api/v1/projects/:slug` (admin-authenticated so
 * invisible/planning records stay accessible) with fallback to the mutation payload.
 */
async function resolveAuthoritativeProject(
  slug: string,
  fallback?: Project
): Promise<Project | undefined> {
  try {
    const fresh = await getProjectBySlug(slug, { admin: true });
    if (fresh.data) {
      return fresh.data;
    }
  } catch {
    // Fallback cleanly to mutation response when reload fails transiently
  }
  return fallback;
}

/**
 * Builds shared dedicated gallery mutation handlers for both Project and Version scopes.
 */
export function buildGalleryHandlers({
  target,
  setBusy,
  onAuthoritativeProject,
  onNotice,
}: BuildGalleryHandlersOptions): GalleryActionHandlers {
  const runMutation = async (
    action: () => Promise<{ data?: Project }>,
    successMessage: string,
    fallbackError: string
  ) => {
    setBusy(true);
    try {
      const res = await action();
      const authoritative = await resolveAuthoritativeProject(target.slug, res.data);
      if (authoritative) {
        await onAuthoritativeProject(authoritative);
      }
      onNotice({ type: "success", message: successMessage });
    } catch (err) {
      const raw = err instanceof Error ? err.message : fallbackError;
      const msg = formatUploadErrorMessage(raw);
      onNotice({ type: "error", message: msg });
      throw new Error(msg);
    } finally {
      setBusy(false);
    }
  };

  return {
    onGalleryUpload: async (files, meta) => {
      await runMutation(
        () =>
          target.kind === "project"
            ? addProjectGallery(target.slug, { files, galleryMeta: meta })
            : addVersionGallery(target.slug, target.versionId, {
                files,
                galleryMeta: meta,
              }),
        `Uploaded ${files.length} gallery image${files.length === 1 ? "" : "s"}.`,
        "Failed to upload gallery images."
      );
    },

    onGalleryUpdateItem: async (imageId, updates, replacementFile) => {
      await runMutation(
        () =>
          target.kind === "project"
            ? updateProjectGalleryImage(
                target.slug,
                imageId,
                updates,
                replacementFile
              )
            : updateVersionGalleryImage(
                target.slug,
                target.versionId,
                imageId,
                updates,
                replacementFile
              ),
        replacementFile
          ? "Gallery image & metadata updated."
          : "Gallery item metadata updated.",
        "Failed to update gallery item."
      );
    },

    onGalleryReorder: async (orderedIds) => {
      await runMutation(
        () =>
          target.kind === "project"
            ? reorderProjectGallery(target.slug, orderedIds)
            : reorderVersionGallery(target.slug, target.versionId, orderedIds),
        "Gallery order updated.",
        "Failed to reorder gallery."
      );
    },

    onGalleryDeleteItem: async (imageId) => {
      await runMutation(
        () =>
          target.kind === "project"
            ? deleteProjectGalleryImage(target.slug, imageId)
            : deleteVersionGalleryImage(target.slug, target.versionId, imageId),
        "Gallery image deleted.",
        "Failed to delete gallery image."
      );
    },
  };
}
