"use client";

import React from "react";
import { Project, ProjectVersion } from "@/lib/api/types";
import { formatProjectDateRange } from "../utils";

export interface VersionRowsListProps {
  project: Project;
  includeBaseRow?: boolean;
  excludeVersionId?: string | null;
  onSelectBase?: () => void;
  onSelectVersion: (version: ProjectVersion) => void;
  onDeleteVersion: (version: ProjectVersion) => void;
  onAddNewVersion?: () => void;
  disabled?: boolean;
}

export function VersionRowsList({
  project,
  includeBaseRow = false,
  excludeVersionId = null,
  onSelectBase,
  onSelectVersion,
  onDeleteVersion,
  onAddNewVersion,
  disabled = false,
}: VersionRowsListProps) {
  const visibleVersions = (project.versions || []).filter(
    (v) => !excludeVersionId || v._id !== excludeVersionId
  );

  const baseDateRange = formatProjectDateRange(project.startDate, project.endDate, {
    emptyLabel: "—",
    ongoingLabel: "ongoing",
    separator: " ~ ",
  });

  return (
    <div className="space-y-2.5" data-testid="drawer-versions-list">
      {includeBaseRow && onSelectBase && (
        <div
          data-testid="version-row-base"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-black/35 border border-white/25 font-mono text-sm"
        >
          <span className="font-semibold text-white">Ver Base</span>
          <span className="text-xs text-white/85">{baseDateRange}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSelectBase}
              disabled={disabled}
              className="px-3 py-1 bg-[#1740A2] hover:bg-[#1f4dc2] text-white text-xs uppercase cursor-pointer disabled:opacity-50"
            >
              Edit
            </button>
          </div>
        </div>
      )}

      {visibleVersions.map((ver, idx) => {
        const range = formatProjectDateRange(ver.startDate, ver.endDate, {
          emptyLabel: "—",
          ongoingLabel: "—",
          separator: " ~ ",
        });

        return (
          <div
            key={ver._id || `${ver.versionTag}-${idx}`}
            data-testid={`version-row-${ver.versionTag}`}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-black/35 border border-white/25 font-mono text-sm"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-white truncate">
                {`Ver ${ver.versionTag}`}
              </span>
              {ver.isLatest && (
                <span className="px-1.5 py-0.5 bg-eva-lime text-black font-bold text-[10px] uppercase leading-none">
                  latest
                </span>
              )}
            </div>

            <span className="text-xs text-white/85">{range}</span>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectVersion(ver)}
                disabled={disabled}
                aria-label={`Edit version ${ver.versionTag}`}
                className="px-3 py-1 bg-[#1740A2] hover:bg-[#1f4dc2] text-white text-xs uppercase cursor-pointer disabled:opacity-50"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDeleteVersion(ver)}
                disabled={disabled || !ver._id}
                aria-label={`Delete version ${ver.versionTag}`}
                className="px-3 py-1 bg-eva-red/90 hover:bg-eva-red text-white text-xs uppercase cursor-pointer disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        );
      })}

      {!includeBaseRow && visibleVersions.length === 0 && (
        <div className="px-4 py-3 border border-dashed border-white/30 bg-black/25 text-white/70 font-mono text-xs">
          No versions recorded yet for this project.
        </div>
      )}

      {onAddNewVersion && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onAddNewVersion}
            disabled={disabled}
            className="px-3.5 py-1.5 border border-eva-teal/70 text-eva-teal hover:bg-eva-teal/15 font-mono text-xs uppercase cursor-pointer disabled:opacity-50"
          >
            + Add Version
          </button>
        </div>
      )}
    </div>
  );
}

export default VersionRowsList;
