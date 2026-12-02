"use client";

import dynamic from "next/dynamic";
import React from "react";
import { ModelViewerProps } from "./types";

const DynamicModelViewerCanvas = dynamic<ModelViewerProps>(
  () => import("./ModelViewerCanvas").then((mod) => mod.ModelViewerCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full min-h-[160px] flex items-center justify-center bg-[#404040] font-mono text-xs text-white/75 uppercase tracking-wider">
        Initializing 3D Viewport...
      </div>
    ),
  }
);

export function ModelViewer(props: ModelViewerProps) {
  return <DynamicModelViewerCanvas {...props} />;
}

export default ModelViewer;
