import {
  formatCertificateDate,
  isValidCredentialUrl,
} from "@/app/admin/certificates/utils";
import { parseDateInput } from "@/app/admin/experiences/utils";
import {
  GalleryImage,
  Project,
  ProjectHost,
  ProjectStatus,
  SocialLink,
} from "@/lib/api/types";

export { formatCertificateDate, isValidCredentialUrl, parseDateInput };

/**
 * Validates asset preview/link URLs: allows only `http:`, `https:`, or `blob:` protocols.
 * Rejects `javascript:`, `data:`, `vbscript:`, protocol-relative, or malformed strings.
 */
export function isSafePreviewOrLinkUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "blob:"
    );
  } catch {
    return false;
  }
}

/**
 * Detects whether a staged File is an SVG (`image/svg+xml` MIME or `.svg` extension),
 * used to prevent opening same-origin `blob:` SVG previews in a top-level `_blank` tab.
 */
export function isSvgFile(
  file?: Pick<File, "type" | "name"> | null
): boolean {
  if (!file) return false;
  const mime = (file.type || "").toLowerCase();
  return mime === "image/svg+xml" || /\.svg$/i.test((file.name || "").trim());
}

export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB (Multer backend limit)
export const CLOUDINARY_FREE_IMAGE_RAW_MAX_BYTES = 10 * 1024 * 1024; // 10 MB (10,485,760 B Cloudinary Free cap)
export const MAX_GALLERY_BATCH = 10;
export const MAX_GALLERY_ITEMS = 30;
export const MAX_GALLERY_TAGS = 8;
export const MAX_GALLERY_CAPTION_LENGTH = 200;
export const MAX_CONTRIBUTOR_ROLE_LENGTH = 40;
export const MAX_FORKED_FROM_LENGTH = 2048;

export const GALLERY_TAG_REGEX = /^[a-z0-9][a-z0-9_+#.-]{0,23}$/;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-matroska",
]);

export interface ProjectStatusMeta {
  value: ProjectStatus;
  label: string;
  badgeVariant: "active" | "progress" | "hold" | "invisible" | "planning";
}

export const PROJECT_STATUS_OPTIONS: ProjectStatusMeta[] = [
  { value: "planning", label: "PLANNING", badgeVariant: "planning" },
  { value: "work_in_progress", label: "IN PROGRESS", badgeVariant: "progress" },
  { value: "delay_hold", label: "ON HOLD", badgeVariant: "hold" },
  { value: "active", label: "ACTIVE", badgeVariant: "active" },
  { value: "invisible", label: "INVISIBLE", badgeVariant: "invisible" },
];

export function getProjectStatusMeta(status: ProjectStatus): ProjectStatusMeta {
  return (
    PROJECT_STATUS_OPTIONS.find((opt) => opt.value === status) ?? {
      value: status,
      label: "PLANNING",
      badgeVariant: "planning",
    }
  );
}

/**
 * Derives a URL-safe project slug matching `about-core` (`projectController.ts`):
 * `title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "")`
 */
export function deriveProjectSlug(title: string): string {
  if (!title || typeof title !== "string") return "";
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

/**
 * Formats a UTC date string as "dd/mm/yyyy" (or fallback when null/undefined/invalid).
 */
export function formatProjectDate(
  dateInput?: string | Date | null,
  fallback: string = "—"
): string {
  if (!dateInput) return fallback;
  const formatted = formatCertificateDate(dateInput);
  return formatted === "dd/mm/yyyy" ? fallback : formatted;
}

/**
 * Formats a start/end date range for project cards and version rows.
 * - Project cards: `01/01/2026 - ongoing` or `12/11/2025 - 02/02/2026`
 * - Version rows (nullable startDate/endDate): `— ~ —`
 */
export function formatProjectDateRange(
  startDate?: string | null,
  endDate?: string | null,
  options: { emptyLabel?: string; ongoingLabel?: string; separator?: string } = {}
): string {
  const emptyLabel = options.emptyLabel ?? "—";
  const ongoingLabel = options.ongoingLabel ?? "ongoing";
  const separator = options.separator ?? " - ";

  const startStr = formatProjectDate(startDate, emptyLabel);
  const endStr = endDate ? formatProjectDate(endDate, emptyLabel) : ongoingLabel;
  return `${startStr}${separator}${endStr}`;
}

/**
 * Derives a human-readable filename from a URL or File object without hardcoding mockup placeholders.
 */
export function deriveFilenameFromUrl(
  url?: string | null,
  fallback: string = "asset"
): string {
  if (!url || typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  try {
    const parsed = new URL(trimmed);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1];
    return last ? decodeURIComponent(last) : fallback;
  } catch {
    const segments = trimmed.split("/").filter(Boolean);
    const last = segments[segments.length - 1];
    return last || fallback;
  }
}

/**
 * Normalizes a gallery tag matching `about-core` (`normalizeAndValidateGalleryTags`):
 * trims, lowercases, and collapses whitespace runs into a single hyphen.
 */
export function normalizeGalleryTag(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, "-");
}

export function validateGalleryTags(
  rawTags: string[]
): { valid: boolean; tags: string[]; error?: string } {
  const deduped = new Set<string>();
  for (const raw of rawTags) {
    const normalized = normalizeGalleryTag(raw);
    if (!normalized) continue;
    deduped.add(normalized);
  }

  const tags = Array.from(deduped);
  if (tags.length > MAX_GALLERY_TAGS) {
    return {
      valid: false,
      tags,
      error: `At most ${MAX_GALLERY_TAGS} tags allowed per image`,
    };
  }

  for (const tag of tags) {
    if (!GALLERY_TAG_REGEX.test(tag)) {
      return {
        valid: false,
        tags,
        error: `Invalid tag "${tag}". Use 1-24 lowercase alphanumeric chars (plus _ + # . -), starting with a-z or 0-9.`,
      };
    }
  }

  return { valid: true, tags };
}

export function validateGalleryCaption(
  caption: string
): { valid: boolean; caption: string; error?: string } {
  const trimmed = caption.trim();
  if (trimmed.length > MAX_GALLERY_CAPTION_LENGTH) {
    return {
      valid: false,
      caption: trimmed,
      error: `Caption cannot exceed ${MAX_GALLERY_CAPTION_LENGTH} characters`,
    };
  }
  return { valid: true, caption: trimmed };
}

export function validateProjectImageFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File "${file.name}" exceeds the 100 MB limit.`;
  }
  const hasAllowedMime =
    ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) ||
    file.type.toLowerCase().startsWith("image/");
  if (!hasAllowedMime) {
    return `Unsupported image type for "${file.name}". Allowed: JPEG, PNG, WebP, GIF, SVG.`;
  }
  return null;
}

export function validateProjectVideoFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File "${file.name}" exceeds the 100 MB limit.`;
  }
  const hasAllowedMime =
    ALLOWED_VIDEO_MIME_TYPES.has(file.type.toLowerCase()) ||
    file.type.toLowerCase().startsWith("video/");
  if (!hasAllowedMime) {
    return `Unsupported video type for "${file.name}". Allowed: MP4, WebM, MOV, MKV.`;
  }
  return null;
}

/**
 * Client-side 3D model validation: `.glb` only (`.gltf` uploads drop external asset buffers).
 */
export function validateProject3DFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File "${file.name}" exceeds the 100 MB limit.`;
  }
  if (!/\.glb$/i.test(file.name.trim())) {
    return `Only .glb 3D models are supported on upload ("${file.name}" is invalid).`;
  }
  return null;
}

export function validateGalleryBatch(
  newFiles: File[],
  existingCount: number = 0
): string | null {
  if (newFiles.length === 0) {
    return "Select at least one image file.";
  }
  if (newFiles.length > MAX_GALLERY_BATCH) {
    return `At most ${MAX_GALLERY_BATCH} gallery files can be uploaded per request.`;
  }
  if (existingCount + newFiles.length > MAX_GALLERY_ITEMS) {
    return `Gallery cannot exceed ${MAX_GALLERY_ITEMS} items (current: ${existingCount}, adding: ${newFiles.length}).`;
  }
  for (const file of newFiles) {
    const err = validateProjectImageFile(file);
    if (err) return err;
  }
  return null;
}

export interface ProjectFormValidationInput {
  title: string;
  category: string;
  description: string;
  startDateInput: string;
  endDateInput: string;
  isOngoing: boolean;
  hasCoverImage: boolean;
  host: ProjectHost;
  hostedBy: string[];
  forkedFrom?: string;
  githubLink?: string;
  deployedLink?: string;
}

export function validateProjectForm(
  input: ProjectFormValidationInput
): { isValid: boolean; error: string | null; field?: string } {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    return { isValid: false, error: "Title is required.", field: "title" };
  }
  if (!deriveProjectSlug(trimmedTitle)) {
    return {
      isValid: false,
      error: "Title must include at least one alphanumeric character to derive a slug.",
      field: "title",
    };
  }
  if (!input.description.trim()) {
    return { isValid: false, error: "Description is required.", field: "description" };
  }
  if (!input.category.trim()) {
    return { isValid: false, error: "Category is required.", field: "category" };
  }
  if (!input.hasCoverImage) {
    return {
      isValid: false,
      error: "Cover Image is required (upload via Image tab).",
      field: "image",
    };
  }

  const startParsed = parseDateInput(input.startDateInput);
  if (!startParsed.isValid || !startParsed.isoString) {
    return {
      isValid: false,
      error: startParsed.error || "Start date is required (dd/mm/yyyy).",
      field: "startDate",
    };
  }

  if (!input.isOngoing && input.endDateInput.trim()) {
    const endParsed = parseDateInput(input.endDateInput);
    if (!endParsed.isValid || !endParsed.isoString) {
      return {
        isValid: false,
        error: endParsed.error || "Invalid end date (dd/mm/yyyy).",
        field: "endDate",
      };
    }
    if (new Date(endParsed.isoString).getTime() < new Date(startParsed.isoString).getTime()) {
      return {
        isValid: false,
        error: "End date cannot be earlier than start date.",
        field: "endDate",
      };
    }
  } else if (!input.isOngoing && !input.endDateInput.trim()) {
    // Allow optional endDate when ongoing is unchecked? Check endDate only if provided,
    // or enforce ongoing toggle if endDate is blank — matches standard optional endDate.
  }

  if (input.host === "people" && input.hostedBy.length === 0) {
    return {
      isValid: false,
      error: "Select at least one person when Host is set to people.",
      field: "hostedBy",
    };
  }

  if (input.forkedFrom && input.forkedFrom.trim()) {
    const trimmedFork = input.forkedFrom.trim();
    if (trimmedFork.length > MAX_FORKED_FROM_LENGTH) {
      return {
        isValid: false,
        error: `Forked From URL cannot exceed ${MAX_FORKED_FROM_LENGTH} characters.`,
        field: "forkedFrom",
      };
    }
    if (!isValidCredentialUrl(trimmedFork)) {
      return {
        isValid: false,
        error: "Forked From must be a valid http:// or https:// URL.",
        field: "forkedFrom",
      };
    }
  }

  if (input.githubLink && input.githubLink.trim() && !isValidCredentialUrl(input.githubLink)) {
    return {
      isValid: false,
      error: "GitHub link must be a valid http:// or https:// URL.",
      field: "githubLink",
    };
  }

  if (input.deployedLink && input.deployedLink.trim() && !isValidCredentialUrl(input.deployedLink)) {
    return {
      isValid: false,
      error: "Deployed link must be a valid http:// or https:// URL.",
      field: "deployedLink",
    };
  }

  return { isValid: true, error: null };
}

/**
 * Extracts unique sorted category suggestions from loaded projects.
 */
export function extractUniqueCategories(projects: Project[]): string[] {
  const set = new Set<string>();
  for (const p of projects) {
    const cat = p.category?.trim().toLowerCase();
    if (cat) set.add(cat);
  }
  return Array.from(set).sort();
}

/**
 * Checks whether a project has a 3D model attached without relying on `.glb` URL suffixes
 * (since Cloudinary raw URLs omit file extensions).
 */
export function hasProject3DModel(project: Project): boolean {
  return Boolean(project.threeDModel?.fileUrl && project.threeDModel.fileUrl.trim() !== "");
}

/**
 * Safe empty gallery helper.
 */
export function getSafeGallery(gallery?: GalleryImage[] | null): GalleryImage[] {
  return Array.isArray(gallery) ? gallery : [];
}

/**
 * Builds the `threeDModel` payload for project `PUT` when updating settings without uploading
 * a new `.glb` file. Preserves `fileUrl` because `about-core` replaces the entire `threeDModel`
 * subdocument in `findByIdAndUpdate` rather than merging fields.
 */
export function buildThreeDModelUpdatePayload(
  existingFileUrl: string | null | undefined,
  settings: {
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  }
): { fileUrl: string; initialRotation: [number, number, number]; enableExplodedView: boolean } | undefined {
  const trimmedUrl = existingFileUrl?.trim();
  if (!trimmedUrl) return undefined;
  return {
    fileUrl: trimmedUrl,
    initialRotation: settings.initialRotation,
    enableExplodedView: settings.enableExplodedView,
  };
}

/**
 * Formats an optional ISO/Date string for dd/mm/yyyy text inputs (returns "" when null/empty).
 */
export function formatDateForInput(dateInput?: string | Date | null): string {
  return formatProjectDate(dateInput, "");
}

/**
 * Splits a multi-line changelog textarea into trimmed non-empty string entries.
 */
export function parseChangelogLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Joins backend changelog entries into a newline-separated string for textarea editing.
 */
export function formatChangelogLines(entries?: string[] | null): string {
  if (!Array.isArray(entries)) return "";
  return entries.join("\n");
}

/**
 * Normalizes and validates social link rows across Project and Version forms.
 */
export function validateSocialLinks(
  links: SocialLink[]
): { isValid: boolean; links: SocialLink[]; error?: string } {
  const normalized: SocialLink[] = [];
  for (const link of links) {
    const platform = link.platform.trim();
    const url = link.url.trim();
    if (!platform && !url) continue;
    if (!platform || !url || !isValidCredentialUrl(url)) {
      return {
        isValid: false,
        links: normalized,
        error: "Each social link requires a platform name and a valid http:// or https:// URL.",
      };
    }
    normalized.push({ platform, url });
  }
  return { isValid: true, links: normalized };
}

export interface VersionFormValidationInput {
  versionTag: string;
  startDateInput: string;
  endDateInput: string;
  isOngoing: boolean;
  githubLink?: string;
  deployedLink?: string;
}

export function validateVersionForm(
  input: VersionFormValidationInput
): {
  isValid: boolean;
  error: string | null;
  field?: string;
  startDateIso?: string | null;
  endDateIso?: string | null;
} {
  if (!input.versionTag.trim()) {
    return { isValid: false, error: "Version Tag is required.", field: "versionTag" };
  }

  let startDateIso: string | null = null;
  if (input.startDateInput.trim()) {
    const startParsed = parseDateInput(input.startDateInput);
    if (!startParsed.isValid || !startParsed.isoString) {
      return {
        isValid: false,
        error: startParsed.error || "Invalid start date (dd/mm/yyyy).",
        field: "startDate",
      };
    }
    startDateIso = startParsed.isoString;
  }

  let endDateIso: string | null = null;
  if (!input.isOngoing && input.endDateInput.trim()) {
    const endParsed = parseDateInput(input.endDateInput);
    if (!endParsed.isValid || !endParsed.isoString) {
      return {
        isValid: false,
        error: endParsed.error || "Invalid end date (dd/mm/yyyy).",
        field: "endDate",
      };
    }
    endDateIso = endParsed.isoString;
    if (
      startDateIso &&
      new Date(endDateIso).getTime() < new Date(startDateIso).getTime()
    ) {
      return {
        isValid: false,
        error: "End date cannot be earlier than start date.",
        field: "endDate",
      };
    }
  }

  if (input.githubLink && input.githubLink.trim() && !isValidCredentialUrl(input.githubLink)) {
    return {
      isValid: false,
      error: "GitHub link must be a valid http:// or https:// URL.",
      field: "githubLink",
    };
  }

  if (input.deployedLink && input.deployedLink.trim() && !isValidCredentialUrl(input.deployedLink)) {
    return {
      isValid: false,
      error: "Deployed link must be a valid http:// or https:// URL.",
      field: "deployedLink",
    };
  }

  return { isValid: true, error: null, startDateIso, endDateIso };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Checks whether an image or raw (.glb) file exceeds Cloudinary Free Tier's 10 MB cap.
 */
export function getCloudinarySizeWarning(
  file: Pick<File, "name" | "size"> | null | undefined,
  kind: "image" | "3d" | "gallery"
): string | null {
  if (!file || file.size <= CLOUDINARY_FREE_IMAGE_RAW_MAX_BYTES) return null;
  const assetKind = kind === "3d" ? "raw (.glb)" : "image";
  return `"${file.name}" is ${formatFileSize(file.size)}, which exceeds Cloudinary Free tier's 10.0 MB cap for ${assetKind} uploads (10,485,760 B). Compress under 10 MB or upgrade Cloudinary storage before submitting.`;
}

export function collectCloudinarySizeWarnings(params: {
  imageFile?: Pick<File, "name" | "size"> | null;
  threeDFile?: Pick<File, "name" | "size"> | null;
  galleryFiles?: Array<Pick<File, "name" | "size">>;
}): string[] {
  const warnings: string[] = [];
  const imgWarn = getCloudinarySizeWarning(params.imageFile, "image");
  if (imgWarn) warnings.push(imgWarn);
  const threeDWarn = getCloudinarySizeWarning(params.threeDFile, "3d");
  if (threeDWarn) warnings.push(threeDWarn);
  for (const gf of params.galleryFiles ?? []) {
    const gWarn = getCloudinarySizeWarning(gf, "gallery");
    if (gWarn) warnings.push(gWarn);
  }
  return warnings;
}

/**
 * Preserves backend upload and storage provider errors (such as 413 Multer CL_MAX_SIZE
 * or Cloudinary provider limit messages) verbatim without overriding them.
 */
export function formatUploadErrorMessage(message: string): string {
  return message;
}

/**
 * Downloads a remote or blob URL cleanly via blob fetch with fallback to direct anchor navigation.
 */
export async function downloadAssetAsBlob(
  url: string,
  filename: string
): Promise<void> {
  if (typeof window === "undefined" || !url) return;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

/**
 * Creates a blob object URL only when `file` is a real Blob/File instance,
 * preventing crashes in SSR or Node test mocks that pass plain File-shaped objects.
 */
export function createSafeObjectUrl(file: File | null | undefined): string | null {
  if (!file || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return null;
  }
  if (typeof Blob !== "undefined" && !(file instanceof Blob)) {
    return null;
  }
  return URL.createObjectURL(file);
}
