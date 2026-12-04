"use client";

import React from "react";
import { AsciiReveal } from "ascii-reveal";
import { AsciiLoader } from "@/components/AsciiLoader";
import { PastProjectsGridProps } from "../contracts";
import ProjectCard from "./ProjectCard";

export function PastProjectsGrid({
  projects,
  loading,
  error,
  onRetry,
  onEdit,
  onDelete,
}: PastProjectsGridProps) {
  return (
    <section aria-label="Past Projects Section" className="w-full">
      <h2 className="font-exo2 text-white text-2xl sm:text-[28px] font-normal tracking-wide mb-4">
        Past Projects
      </h2>

      <AsciiReveal loading={loading} revealOnMount={false} speed={0.7}>
        {loading ? (
          <AsciiLoader
            variant="list"
            lines={5}
            label="SYNCING PROJECTS..."
            data-testid="projects-loading-skeleton"
          />
        ) : error ? (
          <div
            data-ascii="surface"
            className="w-full p-6 text-center border border-dashed border-eva-red/60 bg-eva-red/10 text-eva-red font-mono text-xs uppercase tracking-wider"
          >
            <div className="font-bold mb-1">SYSTEM ERROR // FAILED TO RETRIEVE PROJECTS</div>
            <div className="text-white/80 text-[11px] mb-3">{error}</div>
            <button
              type="button"
              onClick={onRetry}
              data-ascii="skip"
              className="px-3 py-1 border border-eva-red text-white hover:bg-eva-red/30 transition-colors uppercase text-xs cursor-pointer"
            >
              [RETRY CONNECTION]
            </button>
          </div>
        ) : projects.length === 0 ? (
          <div
            data-ascii="surface"
            className="w-full p-8 text-center border border-dashed border-white/20 bg-eva-charcoal/30 text-white/50 font-mono text-xs uppercase tracking-wider"
          >
            NO PROJECTS RECORDED // USE FORM ABOVE TO INITIALIZE
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {projects.map((project) => (
              <ProjectCard
                key={project._id}
                project={project}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </AsciiReveal>
    </section>
  );
}

export default PastProjectsGrid;
