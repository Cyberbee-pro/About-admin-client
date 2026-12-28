"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ResumeAssetSummary, SiteSocialLink } from "@/lib/api/types";
import {
  createSocialLink,
  deleteAdminResume,
  deleteSocialLink,
  getAdminSocials,
  getConnect,
  updateSocialLink,
  uploadAdminResume,
} from "@/lib/api/connectService";
import { useLatestRequest } from "@/lib/hooks/useLatestRequest";
import DeleteConfirmModal from "@/app/admin/skills-achievements/components/DeleteConfirmModal";
import SocialLinksPanel, {
  SocialLinkSubmitPayload,
} from "./components/SocialLinksPanel";
import ResumeUploadCard from "./components/ResumeUploadCard";
import { classifyConnectError, resolveSocialId } from "./utils";

const PatternWaves = dynamic(() => import("@/components/designs/PatternWaves"), {
  ssr: false,
});

type PendingDeleteTarget =
  | { kind: "social"; item: SiteSocialLink }
  | { kind: "resume" };

export default function ConnectAdminPage() {
  const router = useRouter();

  // Independent latest-request-wins guards per resource
  const { execute: executeSocials } = useLatestRequest();
  const { execute: executeResume } = useLatestRequest();

  const [socials, setSocials] = useState<SiteSocialLink[]>([]);
  const [socialsLoading, setSocialsLoading] = useState(true);
  const [socialsError, setSocialsError] = useState<string | null>(null);
  const [isSubmittingSocial, setIsSubmittingSocial] = useState(false);
  const [busySocialId, setBusySocialId] = useState<string | null>(null);
  const [editingSocial, setEditingSocial] = useState<SiteSocialLink | null>(null);

  const [resume, setResume] = useState<ResumeAssetSummary | null>(null);
  const [resumeLoading, setResumeLoading] = useState(true);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [isUploadingResume, setIsUploadingResume] = useState(false);
  const [isRemovingResume, setIsRemovingResume] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PendingDeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [statusNotice, setStatusNotice] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  // Resolve WebGL PatternWaves colors strictly from globals.css CSS custom properties
  const [waveColors, setWaveColors] = useState<{ fg: string; bg: string } | null>(null);
  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);
    const fg = styles.getPropertyValue("--foreground").trim();
    const bg = styles.getPropertyValue("--ascii-surface").trim();
    if (fg && bg) {
      queueMicrotask(() => setWaveColors({ fg, bg }));
    }
  }, []);

  const handleUnauthorized = useCallback(() => {
    router.replace("/login?returnTo=/admin/connect");
  }, [router]);

  const loadSocials = useCallback(async () => {
    setSocialsLoading(true);
    await executeSocials(() => getAdminSocials(), {
      onSuccess: (res) => {
        setSocials(res.data ?? []);
        setSocialsError(null);
      },
      onError: (err) => {
        const info = classifyConnectError(err, "Failed to fetch social links.");
        setSocialsError(info.message);
        if (info.isUnauthorized) handleUnauthorized();
      },
      onSettled: (isLatest) => {
        if (isLatest) setSocialsLoading(false);
      },
    });
  }, [executeSocials, handleUnauthorized]);

  const loadResume = useCallback(async () => {
    setResumeLoading(true);
    await executeResume(() => getConnect(), {
      onSuccess: (res) => {
        const nextResume = res.resume ?? res.data?.resume ?? null;
        setResume(nextResume);
        setResumeError(null);
      },
      onError: (err) => {
        const info = classifyConnectError(err, "Failed to load resume status.");
        setResumeError(info.message);
        if (info.isUnauthorized) handleUnauthorized();
      },
      onSettled: (isLatest) => {
        if (isLatest) setResumeLoading(false);
      },
    });
  }, [executeResume, handleUnauthorized]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      void loadSocials();
      void loadResume();
    });
    return () => {
      active = false;
    };
  }, [loadSocials, loadResume]);

  const handleSubmitSocial = async (
    payload: SocialLinkSubmitPayload,
    editId: string | null
  ) => {
    setIsSubmittingSocial(true);
    setStatusNotice(null);
    try {
      if (editId) {
        await updateSocialLink(editId, payload);
        setStatusNotice({
          type: "success",
          message: `Social link "${payload.label}" updated.`,
        });
        setEditingSocial(null);
      } else {
        await createSocialLink(payload);
        setStatusNotice({
          type: "success",
          message: `Social link "${payload.label}" added.`,
        });
      }
      await loadSocials();
    } catch (err) {
      const info = classifyConnectError(err, "Failed to save social link.");
      setStatusNotice({ type: "error", message: info.message });
      if (info.isUnauthorized) handleUnauthorized();
      throw new Error(info.message);
    } finally {
      setIsSubmittingSocial(false);
    }
  };

  const handleToggleSocialVisible = async (social: SiteSocialLink) => {
    const id = resolveSocialId(social);
    setBusySocialId(id);
    setStatusNotice(null);
    try {
      await updateSocialLink(id, { visible: !social.visible });
      setStatusNotice({
        type: "success",
        message: `Social link "${social.label}" ${!social.visible ? "shown" : "hidden"}.`,
      });
      await loadSocials();
    } catch (err) {
      const info = classifyConnectError(err, "Failed to update visibility.");
      setStatusNotice({ type: "error", message: info.message });
      if (info.isUnauthorized) handleUnauthorized();
    } finally {
      setBusySocialId(null);
    }
  };

  const handleUploadResume = async (file: File) => {
    setIsUploadingResume(true);
    setStatusNotice(null);
    try {
      await uploadAdminResume(file);
      setStatusNotice({
        type: "success",
        message: `Resume "${file.name}" uploaded successfully.`,
      });
      await loadResume();
    } catch (err) {
      const info = classifyConnectError(err, "Failed to upload resume PDF.");
      setStatusNotice({ type: "error", message: info.message });
      if (info.isUnauthorized) handleUnauthorized();
      throw new Error(info.message);
    } finally {
      setIsUploadingResume(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setStatusNotice(null);

    try {
      if (deleteTarget.kind === "social") {
        const id = resolveSocialId(deleteTarget.item);
        await deleteSocialLink(id);
        if (editingSocial && resolveSocialId(editingSocial) === id) {
          setEditingSocial(null);
        }
        setStatusNotice({
          type: "success",
          message: `Social link "${deleteTarget.item.label}" deleted.`,
        });
        setDeleteTarget(null);
        await loadSocials();
      } else {
        setIsRemovingResume(true);
        await deleteAdminResume();
        setStatusNotice({
          type: "success",
          message: "Resume PDF removed.",
        });
        setDeleteTarget(null);
        await loadResume();
      }
    } catch (err) {
      const info = classifyConnectError(err, "Failed to delete record.");
      setStatusNotice({ type: "error", message: info.message });
      if (info.isUnauthorized) handleUnauthorized();
    } finally {
      setIsDeleting(false);
      setIsRemovingResume(false);
    }
  };

  const socialFormKey = editingSocial ? resolveSocialId(editingSocial) : "new";

  return (
    <div className="relative min-h-full flex flex-col justify-between overflow-x-hidden bg-black text-white">
      {/* Dynamic WebGL Pattern Waves Background matching Certificates */}
      <div
        className="absolute inset-0 z-0 opacity-80 pointer-events-none overflow-hidden"
        aria-hidden="true"
        data-testid="connect-pattern-waves"
      >
        {waveColors && (
          <PatternWaves
            preset="terminal"
            color={waveColors.fg}
            backgroundColor={waveColors.bg}
            fade="edges"
            fadeSize={0.4}
            interactive={true}
            speed={0.35}
            contrast={1.4}
            depth={0.8}
            className="w-full h-full"
          />
        )}
      </div>

      {/* Sticky Notification Banner */}
      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          data-ascii="skip"
          className={`sticky top-16 z-30 mx-6 mt-4 px-4 py-2 border font-mono text-xs flex items-center justify-between shadow-lg backdrop-blur-md ${
            statusNotice.type === "error"
              ? "bg-eva-mantle/95 border-eva-red text-eva-red"
              : "bg-eva-mantle/95 border-eva-lime text-eva-lime"
          }`}
        >
          <span>{statusNotice.message}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-white/70 hover:text-white uppercase font-bold ml-4 cursor-pointer"
          >
            [CLOSE]
          </button>
        </div>
      )}

      {/* Main Content Area matching Dashboard > Certificates two-column layout */}
      <div className="relative z-10 p-6 md:p-8 space-y-10 max-w-[1600px] w-full mx-auto flex-1 pb-20 sm:pb-24">
        <section
          aria-label="Social Links and Resume Section"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-7 w-full">
            <SocialLinksPanel
              key={socialFormKey}
              socials={socials}
              loading={socialsLoading}
              error={socialsError}
              isSubmitting={isSubmittingSocial}
              busySocialId={busySocialId}
              editingSocial={editingSocial}
              onStartEdit={(item) => setEditingSocial(item)}
              onCancelEdit={() => setEditingSocial(null)}
              onSubmit={handleSubmitSocial}
              onToggleVisible={handleToggleSocialVisible}
              onRequestDelete={(item) => setDeleteTarget({ kind: "social", item })}
              onRetry={() => void loadSocials()}
            />
          </div>

          <div className="lg:col-span-5 flex flex-col items-start lg:items-end w-full">
            <ResumeUploadCard
              resume={resume}
              loading={resumeLoading}
              error={resumeError}
              isUploading={isUploadingResume}
              isRemoving={isRemovingResume}
              onUploadFile={handleUploadResume}
              onRequestRemove={() => setDeleteTarget({ kind: "resume" })}
              onRetry={() => void loadResume()}
            />
          </div>
        </section>
      </div>

      {/* Hazard Strip Footer pinned at bottom */}
      <div className="sticky bottom-0 z-20 w-full h-8 sm:h-10 overflow-hidden shrink-0 bg-black">
        <div
          className="w-full h-full"
          style={{
            backgroundImage: "url('/eva dash/haz_strip.svg')",
            backgroundRepeat: "repeat-x",
            backgroundSize: "contain",
          }}
        />
      </div>

      {deleteTarget && (
        <DeleteConfirmModal
          isOpen={true}
          itemType={deleteTarget.kind === "social" ? "social link" : "resume"}
          itemName={
            deleteTarget.kind === "social"
              ? deleteTarget.item.label
              : resume?.fileName || "resume.pdf"
          }
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
