"use client";

import dynamic from "next/dynamic";
import React from "react";
import { AsciiLoader } from "@/components/AsciiLoader";
import { ModelViewerProps } from "./types";

const DynamicModelViewerCanvas = dynamic<ModelViewerProps>(
  () => import("./ModelViewerCanvas").then((mod) => mod.ModelViewerCanvas),
  {
    ssr: false,
    loading: () => (
      <AsciiLoader
        variant="viewport"
        lines={2}
        widths={["140px", "96px"]}
        label="Initializing 3D Viewport..."
        className="bg-[#404040]"
      />
    ),
  }
);

export function ModelViewer(props: ModelViewerProps) {
  return <DynamicModelViewerCanvas {...props} />;
}

export default ModelViewer;
