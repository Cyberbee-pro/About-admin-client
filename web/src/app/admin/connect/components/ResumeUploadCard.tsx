"use client";

import React, { useRef, useState } from "react";
import { AsciiLoader } from "@/components/AsciiLoader";
import CertificateUploadBox from "@/app/admin/certificates/components/CertificateUploadBox";
import { isSafePreviewOrLinkUrl } from "@/app/admin/projects/utils";
import { ResumeAssetSummary } from "@/lib/api/types";
import { formatConnectDate, validateResumePdfFile } from "../utils";

export interface ResumeUploadCardProps {
  resume: ResumeAssetSummary | null;
  loading: boolean;
  error: string | null;
  isUploading: boolean;
  isRemoving: boolean;
  onUploadFile: (file: File) => Promise<void>;
  onRequestRemove: () => void;
  onRetry: () => void;
}

export function ResumeUploadCard({
  resume,
  loading,
  error,
  isUploading,
  isRemoving,
  onUploadFile,
  onRequestRemove,
  onRetry,
}: ResumeUploadCardProps) {
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const hasResume = Boolean(resume?.url && isSafePreviewOrLinkUrl(resume.url));
  const safeResumeUrl = hasResume && resume?.url ? resume.url.trim() : null;
  const isBusy = isUploading || isRemoving;

  const handleSelectedFile = async (file: File) => {
    const err = validateResumePdfFile(file);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    try {
      await onUploadFile(file);
    } catch (uploadErr) {
      setValidationError(
        uploadErr instanceof Error ? uploadErr.message : "Failed to upload resume PDF."
      );
    }
  };

  const handleReplaceInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleSelectedFile(file);
    }
    e.target.value = "";
  };

  return (
    <div
      className="w-full max-w-[320px] sm:max-w-[360px] space-y-3"
      data-testid="resume-upload-card"
    >
      <h2 className="font-exo2 text-xl sm:text-2xl font-normal tracking-wide text-white">
        resume.pdf
      </h2>

      {/* Reused CertificateUploadBox in PDF mode (never passes PDF URLs to <img>) */}
      <CertificateUploadBox
        variant="purple"
        previewMode="pdf"
        accept="application/pdf,.pdf"
        fileValidator={validateResumePdfFile}
        onValidationError={(msg) => setValidationError(msg)}
        onFileSelect={(file) => void handleSelectedFile(file)}
        disabled={isBusy}
        isUploading={isUploading}
        uploadingLabel="UPLOADING RESUME..."
        ariaLabel="Upload resume PDF"
        emptyLabel={
          hasResume
            ? "Drop PDF or click to replace (max 15 MB)"
            : "Drop PDF or click to upload (max 15 MB)"
        }
        externalHref={safeResumeUrl}
        uploadError={validationError}
        statusContent={
          <span className="mt-2 font-mono text-[10px] uppercase tracking-wider text-white/80">
            PDF ONLY // MAX 15 MB
          </span>
        }
      />

      {/* Hidden input used by the explicit Replace button */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleReplaceInputChange}
        disabled={isBusy}
        className="hidden"
        aria-label="Replace resume PDF file input"
      />

      {/* Current Resume Metadata Panel (AsciiLoader wraps status preview only) */}
      <div className="border border-eva-surface-border bg-eva-charcoal/90 p-3 font-mono text-xs space-y-2.5">
        {loading ? (
          <AsciiLoader
            variant="panel"
            lines={2}
            label="CHECKING RESUME..."
            className="min-h-[84px] p-3"
            data-testid="resume-loading-state"
          />
        ) : error ? (
          <div className="space-y-2 text-eva-red">
            <div className="text-[11px] uppercase font-bold">
              ERR // {error}
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="px-2.5 py-1 border border-eva-red text-white hover:bg-eva-red/30 text-[10px] uppercase cursor-pointer"
            >
              [RETRY]
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-eva-text-muted uppercase text-[10px] tracking-wider">
                Status
              </span>
              <span
                data-testid="resume-status-badge"
                className={`px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                  hasResume
                    ? "border-eva-lime bg-eva-lime/15 text-eva-lime"
                    : "border-eva-surface-border bg-eva-black/50 text-eva-text-muted"
                }`}
              >
                {hasResume ? "Uploaded" : "No resume uploaded"}
              </span>
            </div>

            <div className="space-y-1 text-[11px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-eva-text-muted shrink-0">File:</span>
                <span
                  data-testid="resume-file-name"
                  className="text-white truncate text-right"
                >
                  {hasResume ? resume?.fileName || "resume.pdf" : "—"}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-eva-text-muted shrink-0">Updated:</span>
                <span className="text-white/90 tabular-nums text-right">
                  {hasResume ? formatConnectDate(resume?.updatedAt) : "—"}
                </span>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              {safeResumeUrl && (
                <a
                  href={safeResumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="resume-open-pdf-link"
                  className="px-2.5 py-1 bg-eva-teal/15 border border-eva-teal text-eva-teal hover:bg-eva-teal hover:text-eva-black text-[11px] font-bold uppercase transition-colors"
                >
                  Open PDF ↗
                </a>
              )}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => replaceInputRef.current?.click()}
                className="px-2.5 py-1 bg-eva-purple hover:bg-eva-lavender border border-eva-lavender/40 text-white text-[11px] uppercase cursor-pointer disabled:opacity-50"
              >
                {isUploading ? "Uploading..." : "Replace"}
              </button>
              {hasResume && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onRequestRemove}
                  className="px-2.5 py-1 bg-eva-red/90 hover:bg-eva-red border border-eva-red text-white text-[11px] uppercase cursor-pointer disabled:opacity-50"
                >
                  {isRemoving ? "Removing..." : "Remove"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ResumeUploadCard;
