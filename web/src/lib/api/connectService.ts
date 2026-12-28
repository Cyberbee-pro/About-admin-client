import { apiClient } from "./client";
import { ServiceAuthOption } from "./projectService";
import {
  ApiListResponse,
  ApiResponse,
  ConnectResponse,
  CreateSiteSocialLinkInput,
  ResumeMutationResponse,
  SiteSocialLink,
  UpdateSiteSocialLinkInput,
} from "./types";

/**
 * Fetches visible footer social links and active resume metadata.
 * Public endpoint (`GET /api/v1/connect`). Used to read resume state because
 * no `GET /api/v1/admin/resume` endpoint exists.
 */
export async function getConnect(): Promise<ConnectResponse> {
  return apiClient<ConnectResponse>("/api/v1/connect", {
    method: "GET",
    cache: "no-store",
  });
}

/**
 * Lists all social links (including hidden entries) sorted by order ascending.
 * Requires admin authentication.
 */
export async function getAdminSocials(
  options?: ServiceAuthOption
): Promise<ApiListResponse<SiteSocialLink>> {
  return apiClient<ApiListResponse<SiteSocialLink>>("/api/v1/admin/socials", {
    method: "GET",
    auth: options?.adminToken || true,
    cache: "no-store",
  });
}

/**
 * Creates a new public social link.
 * Requires admin authentication.
 */
export async function createSocialLink(
  data: CreateSiteSocialLinkInput,
  options?: ServiceAuthOption
): Promise<ApiResponse<SiteSocialLink>> {
  return apiClient<ApiResponse<SiteSocialLink>>("/api/v1/admin/socials", {
    method: "POST",
    body: data,
    auth: options?.adminToken || true,
  });
}

/**
 * Partially updates or reorders a social link by ID.
 * Requires admin authentication.
 */
export async function updateSocialLink(
  id: string,
  data: UpdateSiteSocialLinkInput,
  options?: ServiceAuthOption
): Promise<ApiResponse<SiteSocialLink>> {
  return apiClient<ApiResponse<SiteSocialLink>>(
    `/api/v1/admin/socials/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: data,
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Deletes a social link by ID.
 * Requires admin authentication.
 */
export async function deleteSocialLink(
  id: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<SiteSocialLink>> {
  return apiClient<ApiResponse<SiteSocialLink>>(
    `/api/v1/admin/socials/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Uploads or replaces the active resume PDF (`POST /api/v1/admin/resume`).
 * Sends the file under multipart field `"resume"` without manually setting Content-Type.
 * Requires admin authentication.
 */
export async function uploadAdminResume(
  file: File,
  options?: ServiceAuthOption
): Promise<ResumeMutationResponse> {
  const formData = new FormData();
  formData.append("resume", file);

  return apiClient<ResumeMutationResponse>("/api/v1/admin/resume", {
    method: "POST",
    body: formData,
    auth: options?.adminToken || true,
  });
}

/**
 * Removes the active resume PDF (`DELETE /api/v1/admin/resume`).
 * Requires admin authentication.
 */
export async function deleteAdminResume(
  options?: ServiceAuthOption
): Promise<ResumeMutationResponse> {
  return apiClient<ResumeMutationResponse>("/api/v1/admin/resume", {
    method: "DELETE",
    auth: options?.adminToken || true,
  });
}
