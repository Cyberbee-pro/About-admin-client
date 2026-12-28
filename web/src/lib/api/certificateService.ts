import { apiClient } from "./client";
import {
  Certificate,
  CreateCertificateInput,
  UpdateCertificateInput,
  GetCertificatesParams,
  ApiResponse,
  ApiListResponse,
  CertificateFiles,
} from "./types";
import { ServiceAuthOption } from "./projectService";

export type { CertificateFiles, GetCertificatesParams };

/**
 * Normalizes Certificate payloads from `about-core`, defaulting legacy/absent
 * `featured` values safely to `false`.
 */
export function normalizeCertificate(cert: Certificate): Certificate {
  return {
    ...cert,
    featured: Boolean(cert.featured),
  };
}

/**
 * Lists all certificates sorted by weight (ascending) and title.
 * Public endpoint. Supports optional `?featured=true|false` filter.
 */
export async function getCertificates(
  query?: GetCertificatesParams
): Promise<ApiListResponse<Certificate>> {
  const res = await apiClient<ApiListResponse<Certificate>>("/api/v1/certificates", {
    method: "GET",
    params: {
      featured: query?.featured !== undefined ? String(query.featured) : undefined,
    },
  });
  return {
    ...res,
    data: Array.isArray(res.data) ? res.data.map(normalizeCertificate) : [],
  };
}

/**
 * Fetches a single certificate by MongoDB ObjectId.
 * Public endpoint.
 */
export async function getCertificateById(id: string): Promise<ApiResponse<Certificate>> {
  const res = await apiClient<ApiResponse<Certificate>>(`/api/v1/certificates/${id}`, {
    method: "GET",
  });
  return {
    ...res,
    data: res.data ? normalizeCertificate(res.data) : res.data,
  };
}

/**
 * Creates a new certificate. Duplicate titles are allowed unconditionally.
 * Requires admin authentication. Supports media file upload on mediaUrl.
 */
export async function createCertificate(
  data: CreateCertificateInput,
  files?: CertificateFiles,
  options?: ServiceAuthOption
): Promise<ApiResponse<Certificate>> {
  const featuredValue = Boolean(data.featured);

  if (files?.mediaUrl) {
    const formData = new FormData();
    formData.append("title", data.title);
    if (data.organization !== undefined) formData.append("organization", data.organization);
    if (data.description !== undefined) formData.append("description", data.description);
    if (data.link !== undefined) formData.append("link", data.link);
    if (data.weight !== undefined) formData.append("weight", String(data.weight));
    formData.append("featured", featuredValue ? "true" : "false");
    if (data.createdAt !== undefined) formData.append("createdAt", data.createdAt);
    formData.append("mediaUrl", files.mediaUrl);

    const res = await apiClient<ApiResponse<Certificate>>("/api/v1/certificates", {
      method: "POST",
      body: formData,
      auth: options?.adminToken || true,
    });
    return {
      ...res,
      data: res.data ? normalizeCertificate(res.data) : res.data,
    };
  }

  const res = await apiClient<ApiResponse<Certificate>>("/api/v1/certificates", {
    method: "POST",
    body: {
      ...data,
      featured: featuredValue,
    },
    auth: options?.adminToken || true,
  });
  return {
    ...res,
    data: res.data ? normalizeCertificate(res.data) : res.data,
  };
}

/**
 * Updates an existing certificate by MongoDB ObjectId.
 * Requires admin authentication. Supports media file upload on mediaUrl.
 * `featured` is sent explicitly only when defined so omitting preserves stored value
 * and passing `false` explicitly clears it (`"false"` in multipart / `false` in JSON).
 */
export async function updateCertificate(
  id: string,
  data: UpdateCertificateInput,
  files?: CertificateFiles,
  options?: ServiceAuthOption
): Promise<ApiResponse<Certificate>> {
  if (files?.mediaUrl) {
    const formData = new FormData();
    if (data.title !== undefined) formData.append("title", data.title);
    if (data.organization !== undefined) formData.append("organization", data.organization);
    if (data.description !== undefined) formData.append("description", data.description);
    if (data.link !== undefined) formData.append("link", data.link);
    if (data.weight !== undefined) formData.append("weight", String(data.weight));
    if (data.featured !== undefined) {
      formData.append("featured", data.featured ? "true" : "false");
    }
    if (data.createdAt !== undefined) formData.append("createdAt", data.createdAt);
    formData.append("mediaUrl", files.mediaUrl);

    const res = await apiClient<ApiResponse<Certificate>>(`/api/v1/certificates/${id}`, {
      method: "PUT",
      body: formData,
      auth: options?.adminToken || true,
    });
    return {
      ...res,
      data: res.data ? normalizeCertificate(res.data) : res.data,
    };
  }

  const jsonBody: UpdateCertificateInput = {
    ...data,
    ...(data.featured !== undefined ? { featured: Boolean(data.featured) } : {}),
  };

  const res = await apiClient<ApiResponse<Certificate>>(`/api/v1/certificates/${id}`, {
    method: "PUT",
    body: jsonBody,
    auth: options?.adminToken || true,
  });
  return {
    ...res,
    data: res.data ? normalizeCertificate(res.data) : res.data,
  };
}

/**
 * Deletes a certificate by MongoDB ObjectId.
 * Requires admin authentication.
 */
export async function deleteCertificate(
  id: string,
  options?: ServiceAuthOption
): Promise<ApiResponse<void>> {
  return apiClient<ApiResponse<void>>(`/api/v1/certificates/${id}`, {
    method: "DELETE",
    auth: options?.adminToken || true,
  });
}
