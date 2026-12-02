"use client";

import React from "react";
import { ProjectCardProps } from "../contracts";
import {
  formatProjectDateRange,
  getProjectStatusMeta,
  hasProject3DModel,
  isValidCredentialUrl,
} from "../utils";

const BADGE_CLASSES: Record<
  ReturnType<typeof getProjectStatusMeta>["badgeVariant"],
  string
> = {
  active: "bg-eva-lime text-black font-bold",
  progress: "bg-eva-orange text-black font-bold",
  hold: "bg-eva-red text-white font-bold",
  planning: "bg-[#2b3b55] text-white border border-white/35 font-bold",
  invisible: "bg-black text-white border border-dashed border-white/80 font-bold",
};

export function ProjectCard({ project, onEdit, onDelete }: ProjectCardProps) {
  const statusMeta = getProjectStatusMeta(project.status);
  const isInvisible = project.status === "invisible";
  const has3D = hasProject3DModel(project);
  const hasGithub = isValidCredentialUrl(project.githubLink);
  const hasDeployed = isValidCredentialUrl(project.deployedLink);

  const subtitleParts = [project.category, ...(project.tags || [])].filter(Boolean);
  const dateRange = formatProjectDateRange(project.startDate, project.endDate, {
    ongoingLabel: "ongoing",
  });

  return (
    <article
      data-ascii="surface"
      data-testid={`project-card-${project.slug}`}
      className={`relative p-4 text-white flex flex-col justify-between transition-colors min-h-[168px] ${
        isInvisible
          ? "bg-eva-purple/60 hover:bg-eva-purple/75 border border-dashed border-white/75 opacity-80"
          : "bg-eva-purple hover:bg-[#8550e6] border border-transparent"
      }`}
    >
      {/* Top Content Row: Thumbnail + Metadata + EDIT/DEL */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Project Cover Thumbnail */}
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-black/55 border border-white/25 shrink-0 overflow-hidden flex items-center justify-center">
            {project.image ? (
              <img
                src={project.image}
                alt={project.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-mono text-[10px] text-white/50 uppercase">
                NO IMG
              </span>
            )}
          </div>

          {/* Title, category · tags, Status/Featured/3D badges */}
          <div className="min-w-0 flex-1">
            <h3 className="font-exo2 text-base sm:text-lg font-semibold leading-tight text-white truncate">
              {project.title}
            </h3>

            {subtitleParts.length > 0 && (
              <p className="font-mono text-[11px] text-white/80 truncate mt-0.5">
                {subtitleParts.join(" · ")}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span
                className={`px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider leading-none ${
                  BADGE_CLASSES[statusMeta.badgeVariant]
                }`}
              >
                {statusMeta.label}
              </span>

              {project.featured && (
                <span className="px-1.5 py-0.5 bg-black/65 border border-eva-teal/60 text-eva-teal font-mono text-[10px] leading-none">
                  ★ featured
                </span>
              )}

              {has3D && (
                <span className="px-1.5 py-0.5 bg-eva-lime text-black font-mono text-[10px] font-bold uppercase leading-none">
                  3D
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0 z-10">
          <button
            type="button"
            onClick={() => onEdit(project)}
            aria-label={`Edit ${project.title}`}
            data-ascii="fade"
            className="bg-[#1740A2] hover:bg-[#1f4dc2] text-white font-mono text-[11px] px-2.5 py-0.5 uppercase transition-colors cursor-pointer"
          >
            EDIT
          </button>
          <button
            type="button"
            onClick={() => onDelete(project)}
            aria-label={`Delete ${project.title}`}
            data-ascii="fade"
            className="bg-eva-red/90 hover:bg-eva-red text-white font-mono text-[11px] px-2 py-0.5 uppercase transition-colors cursor-pointer"
          >
            DEL
          </button>
        </div>
      </div>

      {/* Bottom Hairline Footer: UTC Date Range + GH / Deployed Links */}
      <div className="mt-3 pt-2 border-t border-white/30 flex items-center justify-between gap-2 font-mono text-xs text-white/90">
        <span data-testid="project-card-date-range">{dateRange}</span>

        <div className="flex items-center gap-2 shrink-0">
          {hasGithub && project.githubLink && (
            <a
              href={project.githubLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${project.title} GitHub repository`}
              data-ascii="skip"
              className="px-1.5 py-0.5 bg-black/45 border border-white/30 hover:border-white text-[10px] uppercase tracking-wider text-white transition-colors"
            >
              GH
            </a>
          )}

          {hasDeployed && project.deployedLink && (
            <a
              href={project.deployedLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${project.title} deployed site`}
              data-ascii="skip"
              className="p-1 bg-black/45 border border-white/30 hover:border-white text-white transition-colors"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default ProjectCard;
