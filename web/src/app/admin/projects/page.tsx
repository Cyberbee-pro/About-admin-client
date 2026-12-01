"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Person, Project, Skill } from "@/lib/api/types";
import { useLatestRequest } from "@/lib/hooks/useLatestRequest";
import { deleteProject, getAdminProjects } from "@/lib/api/projectService";
import { getSkills } from "@/lib/api/skillService";
import { getPeople } from "@/lib/api/peopleService";
import DeleteConfirmModal from "../skills-achievements/components/DeleteConfirmModal";
import AddProjectForm from "./components/AddProjectForm";
import EditProjectDrawer from "./components/EditProjectDrawer";
import PastProjectsGrid from "./components/PastProjectsGrid";
import { extractUniqueCategories } from "./utils";

const PatternWaves = dynamic(() => import("@/components/designs/PatternWaves"), {
  ssr: false,
});

export default function ProjectsAdminPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
  const [availablePeople, setAvailablePeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { execute: executeLatestProjects } = useLatestRequest();
  const { execute: executeLatestSkills } = useLatestRequest();
  const { execute: executeLatestPeople } = useLatestRequest();

  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [statusNotice, setStatusNotice] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const loadProjects = useCallback(async () => {
    await executeLatestProjects(
      () => getAdminProjects(),
      {
        onSuccess: (res) => {
          if (res && res.data) {
            setProjects(res.data);
            setError(null);
          }
        },
        onError: (err) => {
          console.error("Failed to load projects:", err);
          setError(
            err instanceof Error ? err.message : "Failed to fetch projects"
          );
        },
        onSettled: (isLatest) => {
          if (isLatest) {
            setLoading(false);
          }
        },
      }
    );
  }, [executeLatestProjects]);

  const loadSkills = useCallback(async () => {
    await executeLatestSkills(
      () => getSkills(),
      {
        onSuccess: (res) => {
          if (res && res.data) {
            setAvailableSkills(res.data);
          }
        },
        onError: (err) => {
          console.error("Failed to load skills:", err);
        },
      }
    );
  }, [executeLatestSkills]);

  const loadPeople = useCallback(async () => {
    await executeLatestPeople(
      () => getPeople(),
      {
        onSuccess: (res) => {
          if (res && res.data) {
            setAvailablePeople(res.data);
          }
        },
        onError: (err) => {
          console.error("Failed to load people:", err);
        },
      }
    );
  }, [executeLatestPeople]);

  useEffect(() => {
    void loadProjects();
    void loadSkills();
    void loadPeople();
  }, [loadProjects, loadSkills, loadPeople]);

  const existingCategories = useMemo(
    () => extractUniqueCategories(projects),
    [projects]
  );

  const handlePersonCreated = useCallback((person: Person) => {
    setAvailablePeople((prev) => {
      if (prev.some((p) => p._id === person._id)) return prev;
      return [...prev, person].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
      );
    });
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setStatusNotice(null);

    try {
      await deleteProject(deleteTarget._id);
      if (editingProject?._id === deleteTarget._id) {
        setEditingProject(null);
      }
      setDeleteTarget(null);
      await loadProjects();
      setStatusNotice({
        type: "success",
        message: "Project deleted successfully.",
      });
    } catch (err) {
      setStatusNotice({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to delete project.",
      });
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="relative min-h-full w-full flex flex-col justify-between bg-[#12121b]">
      {/* Dynamic WebGL Pattern Waves Background */}
      <div
        className="absolute inset-0 z-0 opacity-80 pointer-events-none overflow-hidden"
        aria-hidden="true"
        data-testid="projects-pattern-waves"
      >
        <PatternWaves
          preset="terminal"
          color="#ffffff"
          backgroundColor="#12121b"
          fade="edges"
          fadeSize={0.4}
          interactive={true}
          speed={0.35}
          contrast={1.4}
          depth={0.8}
          className="w-full h-full"
        />
      </div>

      {/* Sticky Notification Banner */}
      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          data-ascii="skip"
          className={`sticky top-16 z-30 mx-6 mt-4 px-4 py-2 border font-mono text-xs flex items-center justify-between shadow-lg backdrop-blur-md ${
            statusNotice.type === "error"
              ? "bg-[#1c0000]/95 border-eva-red text-eva-red"
              : "bg-[#0b1f14]/95 border-eva-lime text-eva-lime"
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

      {/* Main Content Area */}
      <div className="relative z-10 p-6 md:p-8 space-y-10 max-w-[1600px] w-full mx-auto flex-1 pb-20 sm:pb-24">
        {/* Section 1: Add Project Form & Media Dropzone */}
        <AddProjectForm
          availableSkills={availableSkills}
          availablePeople={availablePeople}
          existingCategories={existingCategories}
          onPersonCreated={handlePersonCreated}
          onSuccess={loadProjects}
          onErrorNotice={(message) =>
            setStatusNotice({ type: "error", message })
          }
          onSuccessNotice={(message) =>
            setStatusNotice({ type: "success", message })
          }
        />

        {/* Section 2: Past Projects 2-Column Grid */}
        <PastProjectsGrid
          projects={projects}
          loading={loading}
          error={error}
          onRetry={() => {
            setLoading(true);
            void loadProjects();
          }}
          onEdit={(project) => setEditingProject(project)}
          onDelete={(project) => setDeleteTarget(project)}
        />
      </div>

      {/* Edit Project Slide-in Drawer (Base Project + Version Sub-View) */}
      <EditProjectDrawer
        project={editingProject}
        availableSkills={availableSkills}
        availablePeople={availablePeople}
        existingCategories={existingCategories}
        onPersonCreated={handlePersonCreated}
        onClose={() => setEditingProject(null)}
        onProjectUpdated={async (updated) => {
          setEditingProject(updated);
          await loadProjects();
        }}
        onNotice={(notice) => setStatusNotice(notice)}
      />

      {/* Hazard Strip Footer */}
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

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <DeleteConfirmModal
          isOpen={Boolean(deleteTarget)}
          itemType="project"
          itemName={deleteTarget.title}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
