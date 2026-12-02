import { apiClient } from "./client";
import {
  Project,
  CreateProjectInput,
  UpdateProjectInput,
  CreateVersionInput,
  UpdateVersionInput,
  ProjectFiles,
  VersionFiles,
  ProjectHost,
  ProjectStatus,
  GalleryMetaItem,
  GalleryUrlItem,
  UpdateGalleryImageInput,
  ApiResponse,
  ApiListResponse,
} from "./types";

export interface ProjectListQuery {
  category?: string;
  featured?: boolean | "true" | "false";
  tag?: string;
  host?: ProjectHost;
  forked?: boolean | "true" | "false";
}

export interface AdminProjectListQuery extends ProjectListQuery {
  status?: ProjectStatus;
}

export interface ServiceAuthOption {
  adminToken?: string;
}

export interface AddGalleryInput {
  files?: (File | Blob)[];
  galleryMeta?: GalleryMetaItem[];
  items?: GalleryUrlItem[];
}

const JSON_PROJECT_FIELDS = new Set([
  "contributors",
  "socialLinks",
  "threeDModel",
  "tags",
  "skills",
  "hostedBy",
  "galleryMeta",
]);

const JSON_VERSION_FIELDS = new Set([
  "changelog",
  "threeDModel",
  "contributors",
  "socialLinks",
  "hostedBy",
  "galleryMeta",
]);

/**
 * Strips disallowed fields (`versions`, `gallery`, `galleryMeta`, `galleryImages`) from project
 * payloads and enforces the `host === "self"` invariant (never sending non-empty `hostedBy`).
 */
export function sanitizeProjectPayload<
  T extends CreateProjectInput | UpdateProjectInput
>(data: T, options: { allowGalleryMeta?: boolean } = {}): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (value === undefined) continue;
    if (key === "versions" || key === "gallery" || key === "galleryImages") continue;
    if (key === "galleryMeta" && !options.allowGalleryMeta) continue;
    sanitized[key] = value;
  }

  if (sanitized.host === "self") {
    delete sanitized.hostedBy;
  }

  return sanitized;
}

/**
 * Builds a FormData payload from project inputs and optional media files.
 * Complex objects and arrays are JSON-stringified per about-core backend expectations.
 */
function buildProjectFormData(
  sanitizedData: Record<string, unknown>,
  files?: ProjectFiles,
  options: { allowGalleryFiles?: boolean } = {}
): FormData {
  const formData = new FormData();

  for (const [key, value] of Object.entries(sanitizedData)) {
    if (value === undefined) continue;
    if (value === null) {
      // Preserve explicit null clear semantics (e.g. forkedFrom: null -> "")
      formData.append(key, "");
      continue;
    }

    if (JSON_PROJECT_FIELDS.has(key)) {
      formData.append(key, JSON.stringify(value));
    } else {
      formData.append(key, String(value));
    }
  }

  if (files) {
    if (files.image) formData.append("image", files.image);
    if (files.videoDemo) formData.append("videoDemo", files.videoDemo);
    if (files.threeDModel) formData.append("threeDModel", files.threeDModel);
    if (options.allowGalleryFiles && files.galleryImages) {
      for (const file of files.galleryImages) {
        formData.append("galleryImages", file);
      }
    }
  }

  return formData;
}

/**
 * Builds a FormData payload for version creation or update.
 */
function buildVersionFormData(
  versionData: Record<string, unknown>,
  files?: VersionFiles,
  options: { allowGalleryFiles?: boolean } = {}
): FormData {
  const formData = new FormData();

  for (const [key, value] of Object.entries(versionData)) {
    if (value === undefined) continue;
    if (key === "gallery" || key === "galleryImages") continue;
    if (key === "galleryMeta" && !options.allowGalleryFiles) continue;

    if (value === null) {
      formData.append(key, "");
      continue;
    }

    if (JSON_VERSION_FIELDS.has(key)) {
      formData.append(key, JSON.stringify(value));
    } else {
      formData.append(key, String(value));
    }
  }

  if (files) {
    if (files.image) formData.append("image", files.image);
    if (files.videoDemo) formData.append("videoDemo", files.videoDemo);
    if (files.threeDModel) formData.append("threeDModel", files.threeDModel);
    if (options.allowGalleryFiles && files.galleryImages) {
      for (const file of files.galleryImages) {
        formData.append("galleryImages", file);
      }
    }
  }

  return formData;
}

/**
 * Fetches visible projects with optional filtering.
 */
export async function getProjects(
  query?: ProjectListQuery
): Promise<ApiListResponse<Project>> {
  return apiClient<ApiListResponse<Project>>("/api/v1/projects", {
    method: "GET",
    params: {
      category: query?.category,
      featured: query?.featured !== undefined ? String(query.featured) : undefined,
      tag: query?.tag,
      host: query?.host,
      forked: query?.forked !== undefined ? String(query.forked) : undefined,
    },
  });
}

/**
 * Fetches all projects (including invisible/drafts) for the admin console.
 */
export async function getAdminProjects(
  query?: AdminProjectListQuery,
  options?: ServiceAuthOption
): Promise<ApiListResponse<Project>> {
  return apiClient<ApiListResponse<Project>>("/api/v1/admin/projects", {
    method: "GET",
    params: {
      status: query?.status,
      category: query?.category,
      featured: query?.featured !== undefined ? String(query.featured) : undefined,
      tag: query?.tag,
      host: query?.host,
      forked: query?.forked !== undefined ? String(query.forked) : undefined,
    },
    auth: options?.adminToken || true,
  });
}

/**
 * Fetches distinct categories from visible projects.
 */
export async function getCategories(): Promise<ApiListResponse<string>> {
  return apiClient<ApiListResponse<string>>("/api/v1/projects/categories", {
    method: "GET",
  });
}

/**
 * Fetches a single project by its slug.
 * If admin authentication is supplied, invisible projects can also be viewed.
 */
export async function getProjectBySlug(
  slug: string,
  options?: { admin?: boolean; adminToken?: string }
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(`/api/v1/projects/${encodeURIComponent(slug)}`, {
    method: "GET",
    auth: options?.adminToken ? options.adminToken : options?.admin ? true : undefined,
  });
}

/**
 * Creates a new project. Accepts optional media & gallery file uploads via multipart/form-data.
 */
export async function createProject(
  data: CreateProjectInput,
  files?: ProjectFiles,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  const sanitized = sanitizeProjectPayload(data, { allowGalleryMeta: true });
  const hasFiles = Boolean(
    files &&
      (files.image ||
        files.videoDemo ||
        files.threeDModel ||
        (files.galleryImages && files.galleryImages.length > 0))
  );
  const body = hasFiles
    ? buildProjectFormData(sanitized, files, { allowGalleryFiles: true })
    : sanitized;

  return apiClient<ApiResponse<Project>>("/api/v1/projects", {
    method: "POST",
    body,
    auth: options?.adminToken || true,
  });
}

/**
 * Updates an existing project by MongoDB ObjectId.
 * Never sends `versions` or `gallery` fields.
 */
export async function updateProject(
  id: string,
  data: UpdateProjectInput,
  files?: Omit<ProjectFiles, "galleryImages">,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  const sanitized = sanitizeProjectPayload(data, { allowGalleryMeta: false });
  const hasFiles = Boolean(files && (files.image || files.videoDemo || files.threeDModel));
  const body = hasFiles
    ? buildProjectFormData(sanitized, files, { allowGalleryFiles: false })
    : sanitized;

  return apiClient<ApiResponse<Project>>(`/api/v1/projects/${encodeURIComponent(id)}`, {
    method: "PUT",
    body,
    auth: options?.adminToken || true,
  });
}

/**
 * Deletes a project by its MongoDB ObjectId.
 */
export async function deleteProject(
  id: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<{ id: string }>> {
  return apiClient<ApiResponse<{ id: string }>>(`/api/v1/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
    auth: options?.adminToken || true,
  });
}

/**
 * Appends a new version to a project identified by slug.
 */
export async function appendProjectVersion(
  slug: string,
  versionData: CreateVersionInput,
  files?: VersionFiles,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  const normalized: Record<string, unknown> = {
    ...versionData,
    versionTag: versionData.versionTag.trim(),
  };
  if (normalized.host === "self") {
    delete normalized.hostedBy;
  }

  const hasFiles = Boolean(
    files &&
      (files.image ||
        files.videoDemo ||
        files.threeDModel ||
        (files.galleryImages && files.galleryImages.length > 0))
  );
  const body = hasFiles
    ? buildVersionFormData(normalized, files, { allowGalleryFiles: true })
    : normalized;

  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/versions`,
    {
      method: "POST",
      body,
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Updates an existing version subdocument in-place by project slug and version ID.
 * Never attaches gallery files.
 */
export async function updateProjectVersion(
  slug: string,
  versionId: string,
  versionData: UpdateVersionInput,
  files?: Omit<VersionFiles, "galleryImages">,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  const normalized: Record<string, unknown> = { ...versionData };
  if (typeof normalized.versionTag === "string") {
    normalized.versionTag = normalized.versionTag.trim();
  }
  if (normalized.host === "self" || normalized.host === "" || normalized.host === null) {
    delete normalized.hostedBy;
  }

  const hasFiles = Boolean(files && (files.image || files.videoDemo || files.threeDModel));
  const body = hasFiles
    ? buildVersionFormData(normalized, files, { allowGalleryFiles: false })
    : normalized;

  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/versions/${encodeURIComponent(versionId)}`,
    {
      method: "PUT",
      body,
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Deletes a single version subdocument by project slug and version ID.
 */
export async function deleteProjectVersion(
  slug: string,
  versionId: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/versions/${encodeURIComponent(versionId)}`,
    {
      method: "DELETE",
      auth: options?.adminToken || true,
    }
  );
}

function buildAddGalleryBody(input: AddGalleryInput): FormData | { items: GalleryUrlItem[] } {
  if (input.files && input.files.length > 0) {
    const formData = new FormData();
    for (const file of input.files) {
      formData.append("galleryImages", file);
    }
    if (input.galleryMeta && input.galleryMeta.length > 0) {
      formData.append("galleryMeta", JSON.stringify(input.galleryMeta));
    }
    return formData;
  }

  return { items: input.items || [] };
}

function buildUpdateGalleryBody(
  data: UpdateGalleryImageInput,
  file?: File | Blob
): FormData | UpdateGalleryImageInput {
  if (file) {
    const formData = new FormData();
    formData.append("galleryImage", file);
    if (data.tags !== undefined) {
      formData.append("tags", data.tags === "" ? "" : JSON.stringify(data.tags));
    }
    if (data.caption !== undefined) {
      formData.append("caption", data.caption);
    }
    return formData;
  }

  return data;
}

/**
 * Adds images to a project's gallery (multipart files or JSON URL items).
 */
export async function addProjectGallery(
  slug: string,
  input: AddGalleryInput,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/gallery`,
    {
      method: "POST",
      body: buildAddGalleryBody(input),
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Reorders a project's gallery items. `order` must contain every current image _id once.
 */
export async function reorderProjectGallery(
  slug: string,
  order: string[],
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/gallery/order`,
    {
      method: "PUT",
      body: { order },
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Updates a single project gallery image (tags, caption, or replacement file/URL).
 */
export async function updateProjectGalleryImage(
  slug: string,
  imageId: string,
  data: UpdateGalleryImageInput,
  file?: File | Blob,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/gallery/${encodeURIComponent(imageId)}`,
    {
      method: "PUT",
      body: buildUpdateGalleryBody(data, file),
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Deletes a single image from a project's gallery.
 */
export async function deleteProjectGalleryImage(
  slug: string,
  imageId: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/gallery/${encodeURIComponent(imageId)}`,
    {
      method: "DELETE",
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Adds images to a version's gallery (multipart files or JSON URL items).
 */
export async function addVersionGallery(
  slug: string,
  versionId: string,
  input: AddGalleryInput,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/versions/${encodeURIComponent(versionId)}/gallery`,
    {
      method: "POST",
      body: buildAddGalleryBody(input),
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Reorders a version's gallery items. `order` must contain every current image _id once.
 */
export async function reorderVersionGallery(
  slug: string,
  versionId: string,
  order: string[],
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/versions/${encodeURIComponent(versionId)}/gallery/order`,
    {
      method: "PUT",
      body: { order },
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Updates a single version gallery image (tags, caption, or replacement file/URL).
 */
export async function updateVersionGalleryImage(
  slug: string,
  versionId: string,
  imageId: string,
  data: UpdateGalleryImageInput,
  file?: File | Blob,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/versions/${encodeURIComponent(versionId)}/gallery/${encodeURIComponent(imageId)}`,
    {
      method: "PUT",
      body: buildUpdateGalleryBody(data, file),
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Deletes a single image from a version's gallery.
 */
export async function deleteVersionGalleryImage(
  slug: string,
  versionId: string,
  imageId: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<Project>> {
  return apiClient<ApiResponse<Project>>(
    `/api/v1/projects/${encodeURIComponent(slug)}/versions/${encodeURIComponent(versionId)}/gallery/${encodeURIComponent(imageId)}`,
    {
      method: "DELETE",
      auth: options?.adminToken || true,
    }
  );
}
