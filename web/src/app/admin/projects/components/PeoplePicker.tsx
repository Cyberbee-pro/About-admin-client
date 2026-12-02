"use client";

import React, { useMemo, useState } from "react";
import { Person, ProjectContributorInput } from "@/lib/api/types";
import { createPerson } from "@/lib/api/peopleService";
import { PeoplePickerProps } from "../contracts";
import {
  formatUploadErrorMessage,
  isValidCredentialUrl,
  MAX_CONTRIBUTOR_ROLE_LENGTH,
  validateProjectImageFile,
} from "../utils";

export interface InlineCreatePersonFormProps {
  onCreated: (person: Person) => void;
  onCancel: () => void;
  disabled?: boolean;
}

/**
 * Shared inline person creator for both Contributors (`PeoplePicker`) and Host (`HostForkControls`).
 * Uploads avatars directly to `POST /api/v1/people` (never attached to project/version FormData).
 */
export function InlineCreatePersonForm({
  onCreated,
  onCancel,
  disabled = false,
}: InlineCreatePersonFormProps) {
  const [name, setName] = useState("");
  const [picMode, setPicMode] = useState<"file" | "url">("file");
  const [picFile, setPicFile] = useState<File | null>(null);
  const [picUrl, setPicUrl] = useState("");
  const [profileLink, setProfileLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmitPerson = async () => {
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Person name is required.");
      return;
    }

    if (picMode === "file") {
      if (!picFile) {
        setError("Select a profile picture file or switch to URL mode.");
        return;
      }
      const fileErr = validateProjectImageFile(picFile);
      if (fileErr) {
        setError(fileErr);
        return;
      }
    } else {
      const trimmedUrl = picUrl.trim();
      if (!trimmedUrl) {
        setError("Profile picture URL is required.");
        return;
      }
      if (!isValidCredentialUrl(trimmedUrl)) {
        setError("Profile picture URL must start with http:// or https://.");
        return;
      }
    }

    const trimmedLink = profileLink.trim();
    if (trimmedLink && !isValidCredentialUrl(trimmedLink)) {
      setError("Profile link must start with http:// or https://.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await createPerson(
        {
          name: trimmedName,
          profilePicUrl: picMode === "url" ? picUrl.trim() : undefined,
          profileLink: trimmedLink || undefined,
        },
        picMode === "file" && picFile ? { profilePicUrl: picFile } : undefined
      );
      if (res.data) {
        onCreated(res.data);
      }
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : "Failed to create person.";
      setError(formatUploadErrorMessage(rawMsg));
    } finally {
      setIsSaving(false);
    }
  };

  const isBusy = disabled || isSaving;

  return (
    <div
      data-testid="inline-create-person-form"
      className="mt-2 p-3 bg-black/80 border border-eva-teal/60 space-y-2.5 text-xs font-mono"
    >
      <div className="flex items-center justify-between">
        <span className="text-eva-teal uppercase tracking-wider font-bold">
          + Create New Person
        </span>
        <button
          type="button"
          onClick={onCancel}
          disabled={isBusy}
          className="text-white/60 hover:text-white uppercase text-[11px] cursor-pointer disabled:opacity-50"
        >
          [Close]
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="px-2 py-1 bg-eva-red/20 border border-eva-red text-eva-red text-[11px]"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] text-white/60 uppercase mb-1">
            Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isBusy}
            placeholder="Full name"
            className="w-full bg-black border border-white/30 px-2 py-1 text-white focus:outline-none focus:border-eva-teal disabled:opacity-50"
          />
        </div>

        <div>
          <label className="block text-[10px] text-white/60 uppercase mb-1">
            Profile Link (Optional)
          </label>
          <input
            type="url"
            value={profileLink}
            onChange={(e) => setProfileLink(e.target.value)}
            disabled={isBusy}
            placeholder="https://github.com/..."
            className="w-full bg-black border border-white/30 px-2 py-1 text-white focus:outline-none focus:border-eva-teal disabled:opacity-50"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/60 uppercase">Picture *:</span>
          <button
            type="button"
            onClick={() => setPicMode("file")}
            disabled={isBusy}
            className={`px-2 py-0.5 text-[10px] uppercase border cursor-pointer ${
              picMode === "file"
                ? "border-eva-teal text-eva-teal bg-eva-teal/15"
                : "border-white/30 text-white/60"
            }`}
          >
            File Upload
          </button>
          <button
            type="button"
            onClick={() => setPicMode("url")}
            disabled={isBusy}
            className={`px-2 py-0.5 text-[10px] uppercase border cursor-pointer ${
              picMode === "url"
                ? "border-eva-teal text-eva-teal bg-eva-teal/15"
                : "border-white/30 text-white/60"
            }`}
          >
            Image URL
          </button>
        </div>

        {picMode === "file" ? (
          <input
            key="pic-file"
            type="file"
            accept="image/*"
            disabled={isBusy}
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setPicFile(file);
            }}
            className="block w-full text-[11px] text-white/80 file:mr-2 file:py-1 file:px-2 file:border file:border-white/30 file:bg-black file:text-white file:text-[10px] file:uppercase file:cursor-pointer"
          />
        ) : (
          <input
            key="pic-url"
            type="url"
            value={picUrl}
            onChange={(e) => setPicUrl(e.target.value)}
            disabled={isBusy}
            placeholder="https://..."
            className="w-full bg-black border border-white/30 px-2 py-1 text-white focus:outline-none focus:border-eva-teal disabled:opacity-50"
          />
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={isBusy}
          className="px-2.5 py-1 border border-white/30 text-white/70 hover:text-white text-[11px] uppercase cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void handleSubmitPerson()}
          disabled={isBusy}
          className="px-3 py-1 bg-eva-teal text-black font-bold text-[11px] uppercase hover:opacity-90 cursor-pointer disabled:opacity-50"
        >
          {isSaving ? "Saving..." : "Save Person"}
        </button>
      </div>
    </div>
  );
}

export function PeoplePicker({
  people,
  selectedContributors,
  onChange,
  onPersonCreated,
  disabled = false,
}: PeoplePickerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [showCreatePerson, setShowCreatePerson] = useState(false);
  const [pickedPersonId, setPickedPersonId] = useState("");
  const [roleInput, setRoleInput] = useState("");
  const [pickerError, setPickerError] = useState<string | null>(null);

  const peopleById = useMemo(() => {
    const map = new Map<string, Person>();
    for (const person of people) {
      map.set(person._id, person);
    }
    return map;
  }, [people]);

  const selectedIds = useMemo(
    () => new Set(selectedContributors.map((c) => c.contributor)),
    [selectedContributors]
  );

  const availableOptions = useMemo(
    () => people.filter((person) => !selectedIds.has(person._id)),
    [people, selectedIds]
  );

  const handleAddContributor = () => {
    setPickerError(null);
    if (!pickedPersonId) {
      setPickerError("Select a person first.");
      return;
    }
    if (selectedIds.has(pickedPersonId)) {
      setPickerError("This person is already added.");
      return;
    }
    const trimmedRole = roleInput.trim();
    if (trimmedRole.length > MAX_CONTRIBUTOR_ROLE_LENGTH) {
      setPickerError(`Role cannot exceed ${MAX_CONTRIBUTOR_ROLE_LENGTH} characters.`);
      return;
    }

    const nextEntry: ProjectContributorInput = trimmedRole
      ? { contributor: pickedPersonId, role: trimmedRole }
      : { contributor: pickedPersonId };

    onChange([...selectedContributors, nextEntry]);
    setPickedPersonId("");
    setRoleInput("");
    setIsAdding(false);
  };

  const handleRemoveContributor = (contributorId: string) => {
    if (disabled) return;
    onChange(selectedContributors.filter((c) => c.contributor !== contributorId));
  };

  const handleRoleEdit = (contributorId: string, nextRole: string) => {
    if (disabled) return;
    const bounded = nextRole.slice(0, MAX_CONTRIBUTOR_ROLE_LENGTH);
    onChange(
      selectedContributors.map((entry) =>
        entry.contributor === contributorId
          ? { contributor: entry.contributor, role: bounded || undefined }
          : entry
      )
    );
  };

  return (
    <div className="space-y-2" data-testid="people-picker">
      {/* Added contributor chips / rows */}
      {selectedContributors.length > 0 && (
        <div
          className="flex flex-wrap gap-2"
          role="list"
          aria-label="Selected contributors"
        >
          {selectedContributors.map((entry) => {
            const person = peopleById.get(entry.contributor);
            const displayName = person?.name || entry.contributor;
            return (
              <div
                key={entry.contributor}
                role="listitem"
                className="inline-flex items-center gap-1.5 bg-black/70 border border-white/35 px-2 py-1 text-xs font-mono text-white"
              >
                {person?.profilePicUrl && (
                  <img
                    src={person.profilePicUrl}
                    alt={displayName}
                    className="w-4 h-4 object-cover border border-white/30 shrink-0"
                  />
                )}
                <span className="font-semibold">{displayName}</span>
                <input
                  type="text"
                  value={entry.role ?? ""}
                  onChange={(e) => handleRoleEdit(entry.contributor, e.target.value)}
                  maxLength={MAX_CONTRIBUTOR_ROLE_LENGTH}
                  disabled={disabled}
                  aria-label={`Role for ${displayName}`}
                  placeholder="role"
                  className="w-24 bg-transparent border-b border-white/25 px-1 text-[11px] text-eva-teal focus:outline-none focus:border-eva-teal"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveContributor(entry.contributor)}
                  disabled={disabled}
                  aria-label={`Remove contributor ${displayName}`}
                  className="text-white/60 hover:text-eva-red font-bold px-0.5 cursor-pointer disabled:opacity-40"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* + Add Contributor trigger or expanded picker */}
      {!isAdding ? (
        <button
          type="button"
          onClick={() => {
            setPickerError(null);
            setIsAdding(true);
          }}
          disabled={disabled}
          className="text-white/85 hover:text-eva-teal font-mono text-xs underline underline-offset-4 cursor-pointer disabled:opacity-50"
        >
          + Add Contributor
        </button>
      ) : (
        <div className="p-2.5 bg-black/70 border border-white/30 space-y-2 text-xs font-mono">
          {pickerError && (
            <div className="text-eva-red text-[11px]">{pickerError}</div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={pickedPersonId}
              onChange={(e) => setPickedPersonId(e.target.value)}
              disabled={disabled}
              aria-label="Choose person"
              className="bg-black border border-white/40 text-white px-2 py-1 text-xs focus:outline-none focus:border-eva-teal min-w-[160px]"
            >
              <option value="">
                {availableOptions.length === 0
                  ? "-- No available people --"
                  : "[Select person]"}
              </option>
              {availableOptions.map((person) => (
                <option key={person._id} value={person._id}>
                  {person.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={roleInput}
              onChange={(e) =>
                setRoleInput(e.target.value.slice(0, MAX_CONTRIBUTOR_ROLE_LENGTH))
              }
              maxLength={MAX_CONTRIBUTOR_ROLE_LENGTH}
              disabled={disabled}
              placeholder={`role (max ${MAX_CONTRIBUTOR_ROLE_LENGTH})`}
              aria-label="Contributor role"
              className="bg-black border border-white/40 text-white px-2 py-1 text-xs focus:outline-none focus:border-eva-teal w-40"
            />

            <button
              type="button"
              onClick={handleAddContributor}
              disabled={disabled || availableOptions.length === 0}
              className="px-2.5 py-1 bg-[#1740A2] hover:bg-[#1f4dc2] text-white text-[11px] uppercase cursor-pointer disabled:opacity-40"
            >
              Add
            </button>

            <button
              type="button"
              onClick={() => setShowCreatePerson((prev) => !prev)}
              disabled={disabled}
              className="px-2 py-1 border border-eva-teal/60 text-eva-teal hover:bg-eva-teal/15 text-[11px] uppercase cursor-pointer disabled:opacity-40"
            >
              + New Person
            </button>

            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setShowCreatePerson(false);
                setPickerError(null);
              }}
              disabled={disabled}
              className="text-white/60 hover:text-white text-[11px] uppercase ml-auto cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {showCreatePerson && (
            <InlineCreatePersonForm
              disabled={disabled}
              onCancel={() => setShowCreatePerson(false)}
              onCreated={(created) => {
                onPersonCreated(created);
                setPickedPersonId(created._id);
                setShowCreatePerson(false);
                setPickerError(null);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default PeoplePicker;
