import { ApiClientError } from "@/lib/api/client";
import { SiteSocialLink } from "@/lib/api/types";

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
export const SOCIAL_SUBADDRESS_MAX_LENGTH = 64;
export const RESUME_MAX_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB (CL_RESUME_MAX_SIZE)

export interface SocialLinkFormValues {
  label: string;
  platform: string;
  url: string;
  email?: string;
  subaddress?: string;
  order: string;
  visible: boolean;
}

export interface SocialLinkValidationResult {
  isValid: boolean;
  error: string | null;
  invalidField: "label" | "platform" | "url" | "email" | "subaddress" | "order" | null;
  normalized?: {
    label: string;
    platform: string;
    icon: string;
    url: string;
    subaddress?: string;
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
const SUBADDRESS_RE = /^[a-zA-Z0-9._-]+$/;

export function resolveSocialId(link: Pick<SiteSocialLink, "id" | "_id">): string {
  return link.id || link._id;
}

export function isEmailPlatform(platform: string | null | undefined): boolean {
  return (platform ?? "").trim().toLowerCase() === "email";
}

interface ParsedMailtoInput {
  address: string;
  hasMailtoPrefix: boolean;
  isMalformedPercent: boolean;
}

function parseMailtoInput(raw: string): ParsedMailtoInput {
  const trimmed = raw.trim();
  const hasMailtoPrefix = /^mailto:/i.test(trimmed);
  if (!hasMailtoPrefix) {
    return {
      address: trimmed,
      hasMailtoPrefix: false,
      isMalformedPercent: false,
    };
  }

  let withoutScheme = trimmed.slice("mailto:".length);
  const queryIdx = withoutScheme.indexOf("?");
  if (queryIdx !== -1) {
    withoutScheme = withoutScheme.slice(0, queryIdx);
  }
  const encodedAddress = withoutScheme.trim();
  try {
    return {
      address: decodeURIComponent(encodedAddress),
      hasMailtoPrefix: true,
      isMalformedPercent: false,
    };
  } catch {
    return {
      address: encodedAddress,
      hasMailtoPrefix: true,
      isMalformedPercent: true,
    };
  }
}

/**
 * Strips a leading `mailto:` prefix (case-insensitive) and any trailing `?query`
 * (only when a `mailto:` scheme is present), percent-decoding `mailto:` addresses
 * once without mutating raw email inputs or throwing on malformed `%` sequences.
 */
export function stripMailtoPrefix(raw: string): string {
  const parsed = parseMailtoInput(raw);
  return parsed.address;
}

/**
 * Strips a single leading `+` from an RFC 5233 email subaddress tag.
 */
export function normalizeSubaddress(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith("+") ? trimmed.slice(1) : trimmed;
}

/**
 * Parses an existing email social link (`url` + optional `subaddress`) into
 * separate decoded base email (dots preserved) and subaddress inputs for Edit initialization.
 */
export function parseEmailSocialValue(
  rawUrl: string | undefined,
  explicitSubaddress?: string
): { email: string; subaddress: string } {
  const parsed = parseMailtoInput(rawUrl ?? "");
  if (parsed.isMalformedPercent) {
    return { email: "", subaddress: "" };
  }
  const stripped = parsed.address;
  const atIdx = stripped.indexOf("@");
  let baseEmail = stripped;
  let embeddedTag = "";

  if (atIdx !== -1) {
    const local = stripped.slice(0, atIdx);
    const domain = stripped.slice(atIdx + 1);
    const plusIdx = local.indexOf("+");
    if (plusIdx !== -1) {
      baseEmail = `${local.slice(0, plusIdx)}@${domain}`;
      embeddedTag = local.slice(plusIdx + 1);
    } else {
      baseEmail = `${local}@${domain}`;
    }
  }

  const trimmedExplicit =
    typeof explicitSubaddress === "string" ? explicitSubaddress.trim() : "";
  const subaddress = trimmedExplicit
    ? normalizeSubaddress(trimmedExplicit)
    : embeddedTag;

  return { email: baseEmail, subaddress };
}

/**
 * Builds and validates a canonical RFC 6068 `mailto:<local>[+<subaddress>]@<domain>` URI
 * matching `about-core`'s `normalizeEmailSocialUrl` rules. Distinguishes raw email input
 * from existing `mailto:` URIs so reserved characters are percent-encoded exactly once.
 */
export function buildCanonicalMailtoUrl(
  rawEmail: string,
  rawSubaddress = ""
): {
  isValid: boolean;
  mailto?: string;
  baseEmail?: string;
  subaddress?: string;
  error?: string;
  invalidField?: "email" | "subaddress";
} {
  const parsedInput = parseMailtoInput(rawEmail);
  if (parsedInput.isMalformedPercent) {
    return {
      isValid: false,
      error: "Email URI contains an invalid percent-encoding sequence.",
      invalidField: "email",
    };
  }

  const stripped = parsedInput.address;
  if (!stripped) {
    return { isValid: false, error: "Email address is required.", invalidField: "email" };
  }
  if (CONTROL_OR_WHITESPACE_RE.test(stripped)) {
    return {
      isValid: false,
      error: "Email address cannot contain spaces or control characters.",
      invalidField: "email",
    };
  }

  const atIdx = stripped.indexOf("@");
  if (atIdx <= 0 || atIdx !== stripped.lastIndexOf("@")) {
    return {
      isValid: false,
      error: "Enter a valid email address.",
      invalidField: "email",
    };
  }

  const rawLocal = stripped.slice(0, atIdx);
  const domain = stripped.slice(atIdx + 1);
  if (!domain || !domain.includes(".") || domain.startsWith(".") || domain.endsWith(".")) {
    return {
      isValid: false,
      error: "Enter a valid email address.",
      invalidField: "email",
    };
  }

  const plusIdx = rawLocal.indexOf("+");
  const baseLocal = plusIdx !== -1 ? rawLocal.slice(0, plusIdx) : rawLocal;
  const embeddedTag = plusIdx !== -1 ? rawLocal.slice(plusIdx + 1) : "";

  if (!baseLocal || !SIMPLE_EMAIL_RE.test(`${baseLocal}@${domain}`)) {
    return {
      isValid: false,
      error: "Enter a valid email address.",
      invalidField: "email",
    };
  }

  const explicitSub = normalizeSubaddress(rawSubaddress);
  const finalSub = explicitSub || embeddedTag;

  if (finalSub) {
    if (finalSub.length > SOCIAL_SUBADDRESS_MAX_LENGTH) {
      return {
        isValid: false,
        error: `Subaddress must be at most ${SOCIAL_SUBADDRESS_MAX_LENGTH} characters.`,
        invalidField: "subaddress",
      };
    }
    if (!SUBADDRESS_RE.test(finalSub)) {
      return {
        isValid: false,
        error:
          "Subaddress may only contain letters, numbers, '.', '_', or '-' (no spaces, '@', or extra '+').",
        invalidField: "subaddress",
      };
    }
  }

  const baseEmail = `${baseLocal}@${domain}`;
  const encodedBaseLocal = encodeURIComponent(baseLocal);
  const mailto = finalSub
    ? `mailto:${encodedBaseLocal}+${encodeURIComponent(finalSub)}@${domain}`
    : `mailto:${encodedBaseLocal}@${domain}`;

  if (mailto.length > SOCIAL_URL_MAX_LENGTH) {
    return {
      isValid: false,
      error: `Email URI must be at most ${SOCIAL_URL_MAX_LENGTH} characters.`,
      invalidField: "email",
    };
  }

  return {
    isValid: true,
    mailto,
    baseEmail,
    subaddress: finalSub,
  };
}

/**
 * Formats a live `mailto:` preview string without blocking partial input while typing.
 */
export function formatMailtoPreview(rawEmail: string, rawSubaddress = ""): string {
  const result = buildCanonicalMailtoUrl(rawEmail, rawSubaddress);
  if (result.isValid && result.mailto) {
    return result.mailto;
  }
  const parsed = parseMailtoInput(rawEmail);
  if (parsed.isMalformedPercent) return "";
  const cleaned = parsed.address;
  if (!cleaned) return "";
  const atIdx = cleaned.indexOf("@");
  const tag = normalizeSubaddress(rawSubaddress);
  if (atIdx > 0) {
    const local = cleaned.slice(0, atIdx).split("+")[0];
    const domain = cleaned.slice(atIdx + 1);
    const encodedLocal = encodeURIComponent(local);
    return tag
      ? `mailto:${encodedLocal}+${encodeURIComponent(tag)}@${domain}`
      : `mailto:${encodedLocal}@${domain}`;
  }
  const encodedPartial = encodeURIComponent(cleaned);
  return tag
    ? `mailto:${encodedPartial}+${encodeURIComponent(tag)}`
    : `mailto:${encodedPartial}`;
}

/**
 * Strict validator for non-`email` social link URLs (`http://` or `https://` only).
 */
export function isValidHttpUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > SOCIAL_URL_MAX_LENGTH) return false;
  if (CONTROL_OR_WHITESPACE_RE.test(trimmed)) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * Validates social URLs for list `<a href>` rendering:
 * - Strict `http://` or `https://`
 * - Valid `mailto:` address
 */
export function isValidSocialUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > SOCIAL_URL_MAX_LENGTH) return false;
  if (CONTROL_OR_WHITESPACE_RE.test(trimmed)) return false;

  if (/^https?:\/\//i.test(trimmed)) {
    return isValidHttpUrl(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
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

  const orderRaw = values.order.trim();
  const parsedOrder = orderRaw === "" ? 0 : Number(orderRaw);
  if (!Number.isInteger(parsedOrder)) {
    return {
      isValid: false,
      error: "Order must be a whole integer.",
      invalidField: "order",
    };
  }

  if (isEmailPlatform(platform)) {
    const emailSource =
      values.email !== undefined ? values.email : values.url;
    const mailtoResult = buildCanonicalMailtoUrl(
      emailSource,
      values.subaddress ?? ""
    );
    if (!mailtoResult.isValid || !mailtoResult.mailto) {
      return {
        isValid: false,
        error: mailtoResult.error ?? "Enter a valid email address.",
        invalidField: mailtoResult.invalidField ?? "email",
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
        url: mailtoResult.mailto,
        subaddress: mailtoResult.subaddress ?? "",
        order: parsedOrder,
        visible: Boolean(values.visible),
      },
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
  if (!isValidHttpUrl(url)) {
    return {
      isValid: false,
      error: "URL must start with http:// or https://.",
      invalidField: "url",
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
