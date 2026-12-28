"use client";

import React, { useMemo, useState } from "react";
import { AsciiLoader } from "@/components/AsciiLoader";
import { SiteSocialLink } from "@/lib/api/types";
import {
  formatMailtoPreview,
  isEmailPlatform,
  isPresetPlatform,
  isValidSocialUrl,
  normalizeSubaddress,
  parseEmailSocialValue,
  resolveSocialId,
  SOCIAL_LABEL_MAX_LENGTH,
  SOCIAL_PLATFORM_MAX_LENGTH,
  SOCIAL_PLATFORM_OPTIONS,
  SOCIAL_SUBADDRESS_MAX_LENGTH,
  SOCIAL_URL_MAX_LENGTH,
  stripMailtoPrefix,
  validateSocialLinkForm,
} from "../utils";

export interface SocialLinkSubmitPayload {
  label: string;
  platform: string;
  icon: string;
  url: string;
  subaddress?: string;
  order: number;
  visible: boolean;
}

export interface SocialLinksPanelProps {
  socials: SiteSocialLink[];
  loading: boolean;
  error: string | null;
  isSubmitting: boolean;
  busySocialId: string | null;
  editingSocial: SiteSocialLink | null;
  onStartEdit: (social: SiteSocialLink) => void;
  onCancelEdit: () => void;
  onSubmit: (payload: SocialLinkSubmitPayload, editId: string | null) => Promise<void>;
  onToggleVisible: (social: SiteSocialLink) => Promise<void>;
  onRequestDelete: (social: SiteSocialLink) => void;
  onRetry: () => void;
}

export function SocialLinksPanel({
  socials,
  loading,
  error,
  isSubmitting,
  busySocialId,
  editingSocial,
  onStartEdit,
  onCancelEdit,
  onSubmit,
  onToggleVisible,
  onRequestDelete,
  onRetry,
}: SocialLinksPanelProps) {
  const editingId = editingSocial ? resolveSocialId(editingSocial) : null;

  const initialPresetState = useMemo(() => {
    const rawPlatform = editingSocial?.platform ?? "github";
    if (isPresetPlatform(rawPlatform)) {
      return { choice: rawPlatform.toLowerCase(), custom: "" };
    }
    return { choice: "custom", custom: rawPlatform };
  }, [editingSocial]);

  const initialIsEmail = isEmailPlatform(editingSocial?.platform);
  const initialEmailState = useMemo(
    () =>
      initialIsEmail
        ? parseEmailSocialValue(editingSocial?.url, editingSocial?.subaddress)
        : { email: "", subaddress: "" },
    [initialIsEmail, editingSocial?.url, editingSocial?.subaddress]
  );

  const [label, setLabel] = useState(editingSocial?.label ?? "");
  const [platformChoice, setPlatformChoice] = useState(initialPresetState.choice);
  const [customPlatform, setCustomPlatform] = useState(initialPresetState.custom);
  const [url, setUrl] = useState(initialIsEmail ? "" : editingSocial?.url ?? "");
  const [email, setEmail] = useState(initialEmailState.email);
  const [subaddress, setSubaddress] = useState(initialEmailState.subaddress);
  const [order, setOrder] = useState(
    editingSocial !== null ? String(editingSocial.order ?? 0) : "0"
  );
  const [visible, setVisible] = useState(editingSocial?.visible ?? true);
  const [formError, setFormError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<
    "label" | "platform" | "url" | "email" | "subaddress" | "order" | null
  >(null);

  const effectivePlatform =
    platformChoice === "custom" ? customPlatform : platformChoice;
  const emailMode = isEmailPlatform(effectivePlatform);
  const mailtoPreview = emailMode ? formatMailtoPreview(email, subaddress) : "";

  const isFormDirty = useMemo(() => {
    const baselineLabel = editingSocial?.label ?? "";
    const baselinePlatform = editingSocial?.platform ?? "github";
    const baselineOrder = editingSocial !== null ? String(editingSocial.order ?? 0) : "0";
    const baselineVisible = editingSocial?.visible ?? true;
    const baselineUrl = initialIsEmail ? "" : editingSocial?.url ?? "";
    return (
      label !== baselineLabel ||
      effectivePlatform !== baselinePlatform ||
      order !== baselineOrder ||
      visible !== baselineVisible ||
      (emailMode
        ? email !== initialEmailState.email || subaddress !== initialEmailState.subaddress
        : url !== baselineUrl)
    );
  }, [
    editingSocial,
    initialIsEmail,
    initialEmailState.email,
    initialEmailState.subaddress,
    label,
    effectivePlatform,
    order,
    visible,
    emailMode,
    email,
    subaddress,
    url,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setInvalidField(null);

    const validation = validateSocialLinkForm({
      label,
      platform: effectivePlatform,
      url,
      email,
      subaddress,
      order,
      visible,
    });

    if (!validation.isValid || !validation.normalized) {
      setFormError(validation.error);
      setInvalidField(validation.invalidField);
      return;
    }

    try {
      await onSubmit(validation.normalized, editingId);
      if (!editingId) {
        setLabel("");
        setPlatformChoice("github");
        setCustomPlatform("");
        setUrl("");
        setEmail("");
        setSubaddress("");
        setOrder("0");
        setVisible(true);
      }
      setFormError(null);
      setInvalidField(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save social link."
      );
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Add / Edit Social Link Form (never wrapped in AsciiLoader) */}
      <form
        onSubmit={handleSubmit}
        noValidate
        data-ascii="skip"
        data-testid="social-link-form"
        data-dirty={isFormDirty ? "true" : "false"}
        className="font-exo2 text-white space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl sm:text-[28px] font-normal tracking-wide text-white">
            {editingSocial ? "Edit Social Link. . . ." : "Add Social Link. . . ."}
          </h2>
          {editingSocial && (
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={isSubmitting}
              className="font-mono text-xs uppercase tracking-wider text-eva-text-muted hover:text-white border border-eva-surface-border px-2.5 py-1 cursor-pointer disabled:opacity-50"
            >
              [CANCEL EDIT]
            </button>
          )}
        </div>

        <div className="space-y-3 pt-1 text-sm sm:text-base">
          {/* Label */}
          <div className="flex items-baseline gap-2">
            <label
              htmlFor="connect-social-label"
              className="shrink-0 tracking-wide font-normal"
            >
              Label:
            </label>
            <input
              id="connect-social-label"
              type="text"
              maxLength={SOCIAL_LABEL_MAX_LENGTH}
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                if (invalidField === "label") {
                  setInvalidField(null);
                  setFormError(null);
                }
              }}
              disabled={isSubmitting}
              placeholder="GitHub"
              aria-invalid={invalidField === "label" ? true : undefined}
              aria-describedby={formError ? "connect-social-error" : undefined}
              className="bg-transparent border-b border-white text-white font-mono text-xs sm:text-sm px-1 py-0.5 focus:outline-none focus:border-eva-teal w-full max-w-md transition-colors placeholder:text-white/30"
            />
          </div>

          {/* Platform Dropdown + Custom Input */}
          <div className="flex flex-wrap items-baseline gap-2">
            <label
              htmlFor="connect-social-platform"
              className="shrink-0 tracking-wide font-normal"
            >
              Platform:
            </label>
            <select
              id="connect-social-platform"
              value={platformChoice}
              onChange={(e) => {
                setPlatformChoice(e.target.value);
                if (
                  invalidField === "platform" ||
                  invalidField === "url" ||
                  invalidField === "email" ||
                  invalidField === "subaddress"
                ) {
                  setInvalidField(null);
                  setFormError(null);
                }
              }}
              disabled={isSubmitting}
              className="bg-eva-mantle border border-eva-surface-border text-white font-mono text-xs sm:text-sm px-2 py-1 focus:outline-none focus:border-eva-teal cursor-pointer"
            >
              {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-eva-mantle text-white">
                  {opt}
                </option>
              ))}
              <option value="custom" className="bg-eva-mantle text-white">
                custom...
              </option>
            </select>

            {platformChoice === "custom" && (
              <input
                id="connect-social-platform-custom"
                type="text"
                maxLength={SOCIAL_PLATFORM_MAX_LENGTH}
                value={customPlatform}
                onChange={(e) => {
                  setCustomPlatform(e.target.value);
                  if (invalidField === "platform") {
                    setInvalidField(null);
                    setFormError(null);
                  }
                }}
                disabled={isSubmitting}
                placeholder="custom platform (max 50)"
                aria-label="Custom social platform"
                aria-invalid={invalidField === "platform" ? true : undefined}
                className="bg-transparent border-b border-white text-white font-mono text-xs sm:text-sm px-1 py-0.5 focus:outline-none focus:border-eva-teal w-48 transition-colors placeholder:text-white/30"
              />
            )}
          </div>

          {/* Email + Subaddress (+tag) when platform === "email", otherwise strict HTTP(S) URL */}
          {emailMode ? (
            <div className="space-y-2.5">
              <div className="flex items-baseline gap-2">
                <label
                  htmlFor="connect-social-email"
                  className="shrink-0 tracking-wide font-normal"
                >
                  Email:
                </label>
                <input
                  id="connect-social-email"
                  type="text"
                  inputMode="email"
                  maxLength={SOCIAL_URL_MAX_LENGTH}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (invalidField === "email") {
                      setInvalidField(null);
                      setFormError(null);
                    }
                  }}
                  onBlur={() => {
                    const stripped = stripMailtoPrefix(email);
                    if (stripped !== email) {
                      setEmail(stripped);
                    }
                  }}
                  disabled={isSubmitting}
                  placeholder="name@example.com"
                  aria-invalid={invalidField === "email" ? true : undefined}
                  aria-describedby={formError ? "connect-social-error" : undefined}
                  className="bg-transparent border-b border-white text-white font-mono text-xs sm:text-sm px-1 py-0.5 focus:outline-none focus:border-eva-teal w-full max-w-md transition-colors placeholder:text-white/30"
                />
              </div>

              <div className="flex items-baseline gap-2">
                <label
                  htmlFor="connect-social-subaddress"
                  className="shrink-0 tracking-wide font-normal"
                >
                  Subaddress (+tag):
                </label>
                <input
                  id="connect-social-subaddress"
                  type="text"
                  maxLength={SOCIAL_SUBADDRESS_MAX_LENGTH + 1}
                  value={subaddress}
                  onChange={(e) => {
                    setSubaddress(e.target.value);
                    if (invalidField === "subaddress") {
                      setInvalidField(null);
                      setFormError(null);
                    }
                  }}
                  onBlur={() => {
                    const cleaned = normalizeSubaddress(subaddress);
                    if (cleaned !== subaddress) {
                      setSubaddress(cleaned);
                    }
                  }}
                  disabled={isSubmitting}
                  placeholder="approach"
                  aria-invalid={invalidField === "subaddress" ? true : undefined}
                  aria-describedby={formError ? "connect-social-error" : undefined}
                  className="bg-transparent border-b border-white text-white font-mono text-xs sm:text-sm px-1 py-0.5 focus:outline-none focus:border-eva-teal w-full max-w-xs transition-colors placeholder:text-white/30"
                />
              </div>

              <div
                data-testid="email-mailto-preview"
                className="font-mono text-[11px] text-eva-text-muted break-all"
              >
                {mailtoPreview ? (
                  <>
                    <span>Preview: </span>
                    <span className="text-eva-teal">{mailtoPreview}</span>
                  </>
                ) : (
                  <span>Preview: mailto:name@example.com</span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-baseline gap-2">
              <label
                htmlFor="connect-social-url"
                className="shrink-0 tracking-wide font-normal"
              >
                URL:
              </label>
              <input
                id="connect-social-url"
                type="text"
                maxLength={SOCIAL_URL_MAX_LENGTH}
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (invalidField === "url") {
                    setInvalidField(null);
                    setFormError(null);
                  }
                }}
                disabled={isSubmitting}
                placeholder="https://..."
                aria-invalid={invalidField === "url" ? true : undefined}
                aria-describedby={formError ? "connect-social-error" : undefined}
                className="bg-transparent border-b border-white text-white font-mono text-xs sm:text-sm px-1 py-0.5 focus:outline-none focus:border-eva-teal w-full max-w-md transition-colors placeholder:text-white/30"
              />
            </div>
          )}

          {/* Order + Visible */}
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-baseline gap-2">
              <label
                htmlFor="connect-social-order"
                className="shrink-0 tracking-wide font-normal"
              >
                Order:
              </label>
              <input
                id="connect-social-order"
                type="number"
                step={1}
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value);
                  if (invalidField === "order") {
                    setInvalidField(null);
                    setFormError(null);
                  }
                }}
                disabled={isSubmitting}
                aria-invalid={invalidField === "order" ? true : undefined}
                className="bg-transparent border-b border-white text-white font-mono text-xs sm:text-sm px-1 py-0.5 focus:outline-none focus:border-eva-teal w-20 tabular-nums"
              />
            </div>

            <label
              htmlFor="connect-social-visible"
              className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm text-eva-text cursor-pointer select-none"
            >
              <input
                id="connect-social-visible"
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
                disabled={isSubmitting}
                className="accent-eva-lime w-4 h-4 cursor-pointer"
              />
              <span>{visible ? "VISIBLE ON SITE" : "HIDDEN"}</span>
            </label>
          </div>
        </div>

        <div className="pt-2 flex flex-col items-start gap-2">
          {formError && (
            <div
              id="connect-social-error"
              role="alert"
              className="text-eva-red font-mono text-xs"
            >
              ERR: {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            data-testid="social-link-submit-btn"
            className="bg-eva-purple hover:bg-eva-lavender disabled:opacity-50 text-white font-exo2 text-xs sm:text-sm px-5 py-1.5 tracking-wider uppercase transition-colors cursor-pointer disabled:cursor-not-allowed border border-eva-lavender/40"
          >
            {isSubmitting
              ? "TRANSMITTING..."
              : editingSocial
              ? "SAVE SOCIAL LINK"
              : "ADD SOCIAL LINK"}
          </button>
        </div>
      </form>

      {/* Social Links List (AsciiLoader wraps list only) */}
      <div className="space-y-2.5" aria-label="Configured Social Links">
        <div className="flex items-center justify-between gap-2 font-mono text-xs text-eva-text-muted uppercase tracking-wider border-b border-eva-surface-border pb-1.5">
          <span>Active &amp; Hidden Social Links</span>
          <span className="tabular-nums">{`${socials.length} total`}</span>
        </div>

        {loading ? (
          <AsciiLoader
            variant="list"
            lines={3}
            label="SYNCING SOCIAL LINKS..."
            data-testid="socials-loading-state"
          />
        ) : error ? (
          <div
            role="alert"
            className="p-4 border border-dashed border-eva-red/60 bg-eva-red/10 text-eva-red font-mono text-xs uppercase tracking-wider space-y-2"
          >
            <div className="font-bold">
              SYSTEM ERROR // FAILED TO RETRIEVE SOCIAL LINKS
            </div>
            <div className="text-white/80 text-[11px] normal-case">{error}</div>
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1 border border-eva-red text-white hover:bg-eva-red/30 transition-colors uppercase text-xs cursor-pointer"
            >
              [RETRY]
            </button>
          </div>
        ) : socials.length === 0 ? (
          <div
            data-testid="socials-empty-state"
            className="p-6 text-center border border-dashed border-eva-surface-border bg-eva-charcoal/40 text-eva-text-muted font-mono text-xs uppercase tracking-wider"
          >
            NO SOCIAL LINKS CONFIGURED // USE FORM ABOVE TO ADD
          </div>
        ) : (
          <ul className="space-y-2" data-testid="socials-list">
            {socials.map((item) => {
              const id = resolveSocialId(item);
              const isBusy = busySocialId === id;
              const safeHref = isValidSocialUrl(item.url) ? item.url.trim() : null;

              return (
                <li
                  key={id}
                  data-testid={`social-item-${id}`}
                  className={`border p-3 font-mono text-xs flex flex-wrap items-center justify-between gap-3 transition-colors ${
                    item.visible
                      ? "bg-eva-purple/90 border-eva-lavender/40 text-white"
                      : "bg-eva-charcoal/80 border-eva-surface-border text-eva-text-muted"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-exo2 text-sm font-semibold text-white">
                        {item.label}
                      </span>
                      <span className="px-1.5 py-0.5 bg-eva-black/50 border border-white/25 text-[10px] uppercase tracking-wider text-white">
                        {item.platform}
                      </span>
                      <span className="text-[10px] text-white/80 tabular-nums">
                        {`ORD.${item.order}`}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                          item.visible
                            ? "border-eva-lime bg-eva-black/55 text-eva-lime"
                            : "border-eva-orange bg-eva-black/55 text-eva-orange"
                        }`}
                      >
                        {item.visible ? "VISIBLE" : "HIDDEN"}
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-white/85">
                      {safeHref ? (
                        <a
                          href={safeHref}
                          target={safeHref.startsWith("mailto:") ? undefined : "_blank"}
                          rel={
                            safeHref.startsWith("mailto:")
                              ? undefined
                              : "noopener noreferrer"
                          }
                          className="hover:text-eva-teal underline underline-offset-2"
                        >
                          {item.url}
                        </a>
                      ) : (
                        <span>{item.url}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || isSubmitting}
                      onClick={() => onStartEdit(item)}
                      aria-label={`Edit ${item.label}`}
                      className="bg-eva-charcoal hover:bg-eva-surface border border-white/30 text-white px-2.5 py-1 text-[11px] uppercase cursor-pointer disabled:opacity-50"
                    >
                      EDIT
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || isSubmitting || editingId === id}
                      title={
                        editingId === id
                          ? "Finish or cancel editing before changing visibility"
                          : undefined
                      }
                      onClick={() => void onToggleVisible(item)}
                      aria-label={`${item.visible ? "Hide" : "Show"} ${item.label}`}
                      className={`border px-2.5 py-1 text-[11px] uppercase cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        item.visible
                          ? "bg-eva-orange/90 hover:bg-eva-orange border-eva-amber text-eva-black font-semibold"
                          : "bg-eva-lime/90 hover:bg-eva-lime border-eva-lime-bright text-eva-black font-semibold"
                      }`}
                    >
                      {isBusy ? "..." : item.visible ? "HIDE" : "SHOW"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || isSubmitting}
                      onClick={() => onRequestDelete(item)}
                      aria-label={`Delete ${item.label}`}
                      className="bg-eva-red/90 hover:bg-eva-red border border-eva-red text-white px-2 py-1 text-[11px] uppercase cursor-pointer disabled:opacity-50"
                    >
                      DEL
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default SocialLinksPanel;
