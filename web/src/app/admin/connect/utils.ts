import { ApiClientError } from "@/lib/api/client";
import { ContactMessage, SiteSocialLink } from "@/lib/api/types";

export const SOCIAL_PLATFORM_OPTIONS = [
  "github",
  "linkedin",
  "threads",
  "twitter",
  "email",
  "website",
] as const;

export type SocialPlatformPreset = (typeof SOCIAL_PLATFORM_OPTIONS)[number];

export const SOCIAL_LABEL_MAX_LENGTH = 80;
export const SOCIAL_URL_MAX_LENGTH = 500;
export const SOCIAL_PLATFORM_MAX_LENGTH = 50;
export const RESUME_MAX_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB (CL_RESUME_MAX_SIZE)

export interface SocialLinkFormValues {
  label: string;
  platform: string;
  url: string;
  order: string;
  visible: boolean;
}

export interface SocialLinkValidationResult {
  isValid: boolean;
  error: string | null;
  invalidField: "label" | "platform" | "url" | "order" | null;
  normalized?: {
    label: string;
    platform: string;
    icon: string;
    url: string;
    order: number;
    visible: boolean;
  };
}

export interface ConnectErrorInfo {
  status?: number;
  message: string;
  isUnauthorized: boolean;
}

const CONTROL_OR_WHITESPACE_RE = /[\s\x00-\x1f\x7f]/;
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function resolveSocialId(link: Pick<SiteSocialLink, "id" | "_id">): string {
  return link.id || link._id;
}

export function resolveMessageId(msg: Pick<ContactMessage, "id" | "_id">): string {
  return msg.id || msg._id;
}

/**
 * Validates social URLs matching backend `isValidSocialUrl`:
 * - Non-empty, max 500 chars, no embedded whitespace or control characters
 * - Absolute `http:`, `https:`, or `mailto:` with a valid email address
 */
export function isValidSocialUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > SOCIAL_URL_MAX_LENGTH) return false;
  if (CONTROL_OR_WHITESPACE_RE.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return /^https?:\/\//i.test(trimmed) && Boolean(parsed.hostname);
    }
    if (parsed.protocol === "mailto:") {
      const address = trimmed.slice("mailto:".length).split("?")[0]?.trim() ?? "";
      return address.length > 0 && SIMPLE_EMAIL_RE.test(address);
    }
    return false;
  } catch {
    return false;
  }
}

export function validateSocialLinkForm(
  values: SocialLinkFormValues
): SocialLinkValidationResult {
  const label = values.label.trim();
  if (!label) {
    return { isValid: false, error: "Label is required.", invalidField: "label" };
  }
  if (label.length > SOCIAL_LABEL_MAX_LENGTH) {
    return {
      isValid: false,
      error: `Label must be at most ${SOCIAL_LABEL_MAX_LENGTH} characters.`,
      invalidField: "label",
    };
  }

  const platform = values.platform.trim();
  if (!platform) {
    return {
      isValid: false,
      error: "Platform is required.",
      invalidField: "platform",
    };
  }
  if (platform.length > SOCIAL_PLATFORM_MAX_LENGTH) {
    return {
      isValid: false,
      error: `Platform must be at most ${SOCIAL_PLATFORM_MAX_LENGTH} characters.`,
      invalidField: "platform",
    };
  }

  const url = values.url.trim();
  if (!url) {
    return { isValid: false, error: "URL is required.", invalidField: "url" };
  }
  if (url.length > SOCIAL_URL_MAX_LENGTH) {
    return {
      isValid: false,
      error: `URL must be at most ${SOCIAL_URL_MAX_LENGTH} characters.`,
      invalidField: "url",
    };
  }
  if (!isValidSocialUrl(url)) {
    return {
      isValid: false,
      error: "URL must use http://, https://, or a valid mailto: address.",
      invalidField: "url",
    };
  }

  const orderRaw = values.order.trim();
  const parsedOrder = orderRaw === "" ? 0 : Number(orderRaw);
  if (!Number.isInteger(parsedOrder)) {
    return {
      isValid: false,
      error: "Order must be a whole integer.",
      invalidField: "order",
    };
  }

  return {
    isValid: true,
    error: null,
    invalidField: null,
    normalized: {
      label,
      platform,
      icon: platform,
      url,
      order: parsedOrder,
      visible: Boolean(values.visible),
    },
  };
}

/**
 * Linux-safe client-side resume PDF validator:
 * accepts `application/pdf` MIME or `.pdf` filename extension (handles empty MIME on Linux pickers)
 * and enforces the 15 MB (`CL_RESUME_MAX_SIZE`) limit before upload.
 */
export function validateResumePdfFile(
  file: Pick<File, "name" | "type" | "size"> | null | undefined
): string | null {
  if (!file) return "Select a PDF file to upload.";
  const isPdfMime = (file.type || "").toLowerCase() === "application/pdf";
  const isPdfExt = (file.name || "").trim().toLowerCase().endsWith(".pdf");
  if (!isPdfMime && !isPdfExt) {
    return "Only PDF files (.pdf) are allowed.";
  }
  if (file.size > RESUME_MAX_SIZE_BYTES) {
    return "Resume PDF exceeds the maximum allowed limit of 15 MB.";
  }
  return null;
}

export function formatConnectDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm} UTC`;
}

export function formatMessageReplyHref(email: string): string {
  return `mailto:${encodeURIComponent(email.trim())}`;
}

export function isPresetPlatform(value: string): value is SocialPlatformPreset {
  return (SOCIAL_PLATFORM_OPTIONS as readonly string[]).includes(
    value.trim().toLowerCase()
  );
}

export function classifyConnectError(
  err: unknown,
  fallback = "Request failed. Please try again."
): ConnectErrorInfo {
  if (err instanceof ApiClientError) {
    if (err.status === 401) {
      return {
        status: 401,
        message: "Admin session expired. Redirecting to login...",
        isUnauthorized: true,
      };
    }
    if (err.status === 413) {
      return {
        status: 413,
        message:
          err.message && err.message.includes("15 MB")
            ? err.message
            : "File size exceeds the maximum allowed limit of 15 MB.",
        isUnauthorized: false,
      };
    }
    if (err.status === 429) {
      return {
        status: 429,
        message: "Rate limit exceeded (60 req/min). Wait a moment and retry.",
        isUnauthorized: false,
      };
    }
    if (err.status === 400) {
      return {
        status: 400,
        message: err.message || "Validation failed. Check the fields and try again.",
        isUnauthorized: false,
      };
    }
    return {
      status: err.status,
      message: err.message || fallback,
      isUnauthorized: false,
    };
  }

  if (err instanceof TypeError) {
    return {
      message: "Network error: unable to reach the backend API.",
      isUnauthorized: false,
    };
  }

  if (err instanceof Error) {
    return {
      message: err.message || fallback,
      isUnauthorized: false,
    };
  }

  return {
    message: fallback,
    isUnauthorized: false,
  };
}
