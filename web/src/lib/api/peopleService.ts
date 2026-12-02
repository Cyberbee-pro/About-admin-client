import { apiClient } from "./client";
import {
  Person,
  CreatePersonInput,
  UpdatePersonInput,
  PersonFiles,
  ApiResponse,
  ApiListResponse,
} from "./types";
import { ServiceAuthOption } from "./projectService";

export type { PersonFiles };

/**
 * Lists all shared people sorted case-insensitively by name.
 * Public endpoint.
 */
export async function getPeople(): Promise<ApiListResponse<Person>> {
  return apiClient<ApiListResponse<Person>>("/api/v1/people", {
    method: "GET",
  });
}

/**
 * Fetches a single person by MongoDB ObjectId.
 * Public endpoint.
 */
export async function getPersonById(id: string): Promise<ApiResponse<Person>> {
  return apiClient<ApiResponse<Person>>(`/api/v1/people/${encodeURIComponent(id)}`, {
    method: "GET",
  });
}

/**
 * Creates a new person. Supports multipart image upload on `profilePicUrl` or URL string.
 * Requires admin authentication.
 */
export async function createPerson(
  data: CreatePersonInput,
  files?: PersonFiles,
  options?: ServiceAuthOption
): Promise<ApiResponse<Person>> {
  if (files?.profilePicUrl) {
    const formData = new FormData();
    formData.append("name", data.name.trim());
    if (data.profileLink !== undefined) {
      formData.append("profileLink", data.profileLink);
    }
    formData.append("profilePicUrl", files.profilePicUrl);

    return apiClient<ApiResponse<Person>>("/api/v1/people", {
      method: "POST",
      body: formData,
      auth: options?.adminToken || true,
    });
  }

  return apiClient<ApiResponse<Person>>("/api/v1/people", {
    method: "POST",
    body: {
      ...data,
      name: data.name.trim(),
    },
    auth: options?.adminToken || true,
  });
}

/**
 * Updates an existing person by MongoDB ObjectId.
 * Empty string `""` for `profileLink` clears the field.
 * Requires admin authentication.
 */
export async function updatePerson(
  id: string,
  data: UpdatePersonInput,
  files?: PersonFiles,
  options?: ServiceAuthOption
): Promise<ApiResponse<Person>> {
  if (files?.profilePicUrl) {
    const formData = new FormData();
    if (data.name !== undefined) {
      formData.append("name", data.name.trim());
    }
    if (data.profileLink !== undefined) {
      formData.append("profileLink", data.profileLink);
    }
    formData.append("profilePicUrl", files.profilePicUrl);

    return apiClient<ApiResponse<Person>>(`/api/v1/people/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: formData,
      auth: options?.adminToken || true,
    });
  }

  return apiClient<ApiResponse<Person>>(`/api/v1/people/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: data.name !== undefined ? { ...data, name: data.name.trim() } : data,
    auth: options?.adminToken || true,
  });
}

/**
 * Deletes a person by MongoDB ObjectId.
 * Rejects with 409 Conflict if referenced by any project or version (as contributor or host).
 * Requires admin authentication.
 */
export async function deletePerson(
  id: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<void>> {
  return apiClient<ApiResponse<void>>(`/api/v1/people/${encodeURIComponent(id)}`, {
    method: "DELETE",
    auth: options?.adminToken || true,
  });
}
