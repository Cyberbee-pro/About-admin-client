import { apiClient } from "./client";
import { ServiceAuthOption } from "./projectService";
import {
  ApiListResponse,
  ApiResponse,
  ConnectResponse,
  ContactMessage,
  ContactMessagesResponse,
  CreateSiteSocialLinkInput,
  ResumeMutationResponse,
  SiteSocialLink,
  UpdateContactMessageInput,
  UpdateSiteSocialLinkInput,
} from "./types";

export const UNREAD_MESSAGES_EVENT_NAME = "nerv:unread-messages-updated";

export interface UnreadMessagesEventDetail {
  unreadCount: number;
}

/**
 * Broadcasts the latest server-verified unread message count so AdminSidebar
 * stays synchronized after inbox mutations without polling.
 */
export function emitUnreadMessagesCount(unreadCount: number): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  const safeCount = Number.isFinite(unreadCount) ? Math.max(0, Math.floor(unreadCount)) : 0;
  window.dispatchEvent(
    new CustomEvent<UnreadMessagesEventDetail>(UNREAD_MESSAGES_EVENT_NAME, {
      detail: { unreadCount: safeCount },
    })
  );
}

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
 * Uploads or replaces the singleton resume PDF (`POST /api/v1/admin/resume`).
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

/**
 * Lists incoming contact form submissions newest first with `unreadCount`.
 * Requires admin authentication.
 */
export async function getContactMessages(
  options?: ServiceAuthOption
): Promise<ContactMessagesResponse> {
  return apiClient<ContactMessagesResponse>("/api/v1/admin/messages", {
    method: "GET",
    auth: options?.adminToken || true,
    cache: "no-store",
  });
}

/**
 * Explicitly sets `read` status on a contact message (`PATCH /api/v1/admin/messages/:id`).
 * Requires admin authentication.
 */
export async function updateContactMessage(
  id: string,
  data: UpdateContactMessageInput,
  options?: ServiceAuthOption
): Promise<ApiResponse<ContactMessage>> {
  return apiClient<ApiResponse<ContactMessage>>(
    `/api/v1/admin/messages/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: { read: data.read },
      auth: options?.adminToken || true,
    }
  );
}

/**
 * Deletes a contact message by ID.
 * Requires admin authentication.
 */
export async function deleteContactMessage(
  id: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<ContactMessage>> {
  return apiClient<ApiResponse<ContactMessage>>(
    `/api/v1/admin/messages/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      auth: options?.adminToken || true,
    }
  );
}
