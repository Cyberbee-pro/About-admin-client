"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ModelViewer, ModelViewerMode } from "@/components/model-viewer";
import { Large3DViewerModalProps } from "../contracts";
import { downloadAssetAsBlob, validateProject3DFile } from "../utils";

export function Large3DViewerModal({
  isOpen,
  modelUrl,
  filename,
  fallbackImageUrl,
  initialRotation = [0, 0, 0],
  enableExplodedView = false,
  onClose,
  onReplaceFile,
}: Large3DViewerModalProps) {
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<ModelViewerMode>("free");
  const [explodeAmount, setExplodeAmount] = useState(0.5);
  const [canExplode, setCanExplode] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [replaceError, setReplaceError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !modelUrl) {
    return null;
  }

  const isExplosionEnabled = Boolean(enableExplodedView) && canExplode;
  const effectiveMode: ModelViewerMode =
    mode === "explosion" && isExplosionEnabled ? "explosion" : "free";

  const handleReplaceSelect = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file || !onReplaceFile) return;
    const err = validateProject3DFile(file);
    if (err) {
      setReplaceError(err);
      return;
    }
    setReplaceError(null);
    onReplaceFile(file);
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="large-3d-viewer-heading"
      data-testid="large-3d-viewer-modal"
      className="fixed inset-0 top-16 left-0 lg:left-64 z-50 flex flex-col justify-between bg-[#a80000] text-white shadow-2xl overflow-y-auto"
    >
      <input
        ref={replaceInputRef}
        type="file"
        accept=".glb"
        aria-label="Replace 3D GLB file"
        onChange={(e) => {
          handleReplaceSelect(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col px-6 sm:px-10 pt-6 pb-4 gap-5 min-h-0">
        <div className="flex items-center justify-between gap-4 shrink-0">
          <h2
            id="large-3d-viewer-heading"
            className="font-exo2 text-2xl sm:text-3xl font-normal tracking-wide text-white"
          >
            3d Preview pane [large]
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close large 3D preview"
            className="px-2.5 py-1 bg-black/45 border border-white/35 hover:border-white text-white font-mono text-xs uppercase cursor-pointer"
          >
            [Close]
          </button>
        </div>

        {replaceError && (
          <div
            role="alert"
            className="px-3 py-1.5 bg-black/85 border border-white text-white font-mono text-xs"
          >
            {replaceError}
          </div>
        )}

        {/* 2-Column Interactive Canvas + Mode Controls */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center min-h-[340px]">
          <div className="lg:col-span-9 h-full min-h-[340px] sm:min-h-[440px]">
            <ModelViewer
              modelUrl={modelUrl}
              fallbackImageUrl={fallbackImageUrl}
              mode={effectiveMode}
              explodeAmount={effectiveMode === "explosion" ? explodeAmount : 0}
              initialRotation={initialRotation}
              enableExplodedView={enableExplodedView}
              resetSignal={resetSignal}
              onModeAvailabilityChange={(available) => {
                setCanExplode(available);
                if (!available && mode === "explosion") {
                  setMode("free");
                }
              }}
              className="w-full h-full min-h-[340px] sm:min-h-[440px] border border-black/40"
            />
          </div>

          <div className="lg:col-span-3 flex flex-col items-start lg:items-center justify-center gap-6">
            <select
              value={effectiveMode}
              onChange={(e) => {
                const next = e.target.value as ModelViewerMode;
                if (next === "explosion" && !isExplosionEnabled) return;
                setMode(next);
              }}
              aria-label="Large 3D viewer mode"
              className="bg-[#1740A2] hover:bg-[#1f4dc2] border border-white/30 text-white font-mono text-base sm:text-lg px-5 py-2.5 min-w-[175px] focus:outline-none cursor-pointer"
            >
              <option value="free">free</option>
              <option value="explosion" disabled={!isExplosionEnabled}>
                explosion
              </option>
            </select>

            {effectiveMode === "explosion" && isExplosionEnabled && (
              <div className="w-full max-w-[200px] space-y-2 text-center font-mono">
                <label
                  htmlFor="large-3d-explode-slider"
                  className="block text-sm sm:text-base text-white"
                >
                  explode amt
                </label>
                <input
                  id="large-3d-explode-slider"
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={explodeAmount}
                  onChange={(e) => setExplodeAmount(Number.parseFloat(e.target.value))}
                  className="w-full accent-eva-teal cursor-pointer"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setResetSignal((prev) => prev + 1)}
              className="px-5 py-1.5 bg-[#1740A2] hover:bg-[#1f4dc2] text-white font-mono text-sm cursor-pointer transition-colors"
            >
              Reset view
            </button>
          </div>
        </div>

        {/* Bottom Actions Row matching projects - 3d viewer.png */}
        <div className="flex flex-wrap items-center gap-4 pt-1 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse large 3D preview"
            className="p-2 border border-white/50 hover:border-white bg-black/25 text-white font-mono text-sm cursor-pointer"
          >
            ↙
          </button>

          {onReplaceFile && (
            <button
              type="button"
              onClick={() => replaceInputRef.current?.click()}
              aria-label="Upload replacement 3D model"
              className="p-2 border border-white/50 hover:border-white bg-black/25 text-white font-mono text-sm cursor-pointer"
            >
              ↑
            </button>
          )}

          <button
            type="button"
            onClick={() => void downloadAssetAsBlob(modelUrl, filename || "model.glb")}
            aria-label={`Download ${filename}`}
            className="p-2 border border-white/50 hover:border-white bg-black/25 text-white font-mono text-sm cursor-pointer"
          >
            ↓
          </button>

          <span className="font-exo2 text-xl sm:text-3xl font-normal text-white truncate">
            {filename}
          </span>
        </div>
      </div>

      {/* Bottom Diagonal Hazard Stripe Border */}
      <div className="w-full h-8 sm:h-10 shrink-0 overflow-hidden bg-black">
        <div
          className="w-full h-full"
          style={{
            backgroundImage: "url('/eva dash/haz_strip.svg')",
            backgroundRepeat: "repeat-x",
            backgroundSize: "contain",
          }}
        />
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}

export default Large3DViewerModal;
