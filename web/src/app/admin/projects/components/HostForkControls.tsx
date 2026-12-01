"use client";

import React, { useId, useMemo, useState } from "react";
import { Person } from "@/lib/api/types";
import { HostForkControlsProps } from "../contracts";
import { InlineCreatePersonForm } from "./PeoplePicker";
import { isValidCredentialUrl, MAX_FORKED_FROM_LENGTH } from "../utils";

/**
 * Renders the Host & Fork controls matching the Projects wireframe:
 * - `creator / Host : [+Add ppl data] [Original]`
 * - Multi-person host selector when `host === "people"` (with inline Create Person)
 * - `forked from [url]` input directly beneath
 */
export function HostForkControls({
  host,
  hostedBy,
  forkedFrom,
  people,
  onHostChange,
  onHostedByChange,
  onForkedFromChange,
  onPersonCreated,
  disabled = false,
}: HostForkControlsProps) {
  const forkedInputId = useId();
  const [showCreatePerson, setShowCreatePerson] = useState(false);

  const peopleById = useMemo(() => {
    const map = new Map<string, Person>();
    for (const person of people) {
      map.set(person._id, person);
    }
    return map;
  }, [people]);

  const unselectedHosts = useMemo(
    () => people.filter((person) => !hostedBy.includes(person._id)),
    [people, hostedBy]
  );

  const handleSelectHostMode = (nextHost: "self" | "people") => {
    if (disabled || host === nextHost) return;
    onHostChange(nextHost);
    if (nextHost === "self") {
      // Backend rejects hostedBy when host === "self" (HTTP 400)
      onHostedByChange([]);
      setShowCreatePerson(false);
    }
  };

  const handleAddHostPerson = (personId: string) => {
    if (!personId || hostedBy.includes(personId) || disabled) return;
    onHostedByChange([...hostedBy, personId]);
  };

  const handleRemoveHostPerson = (personId: string) => {
    if (disabled) return;
    onHostedByChange(hostedBy.filter((id) => id !== personId));
  };

  const trimmedForked = forkedFrom.trim();
  const isForkedUrlInvalid =
    Boolean(trimmedForked) &&
    (trimmedForked.length > MAX_FORKED_FROM_LENGTH || !isValidCredentialUrl(trimmedForked));

  return (
    <div className="space-y-2.5" data-testid="host-fork-controls">
      {/* Row 1: creator / Host : [+Add ppl data] [Original] */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
        <span className="text-white/90">creator / Host :</span>

        <button
          type="button"
          onClick={() => handleSelectHostMode("people")}
          disabled={disabled}
          aria-pressed={host === "people"}
          className={`px-2 py-0.5 border text-xs transition-colors cursor-pointer disabled:opacity-50 ${
            host === "people"
              ? "bg-eva-teal text-black border-eva-teal font-bold"
              : "bg-black/70 text-white border-white/40 hover:border-eva-teal"
          }`}
        >
          +Add ppl data
        </button>

        <button
          type="button"
          onClick={() => handleSelectHostMode("self")}
          disabled={disabled}
          aria-pressed={host === "self"}
          className={`px-2 py-0.5 border text-xs transition-colors cursor-pointer disabled:opacity-50 ${
            host === "self"
              ? "bg-white text-black border-white font-bold"
              : "bg-black/70 text-white/80 border-white/40 hover:border-white"
          }`}
        >
          Original
        </button>
      </div>

      {/* Host people picker when host === "people" */}
      {host === "people" && (
        <div
          className="p-2.5 bg-black/70 border border-white/30 space-y-2 text-xs font-mono"
          data-testid="hosted-by-picker"
        >
          <div className="flex flex-wrap items-center gap-2">
            <select
              value=""
              onChange={(e) => handleAddHostPerson(e.target.value)}
              disabled={disabled || unselectedHosts.length === 0}
              aria-label="Select host person"
              className="bg-black border border-white/40 text-white px-2 py-1 text-xs focus:outline-none focus:border-eva-teal min-w-[170px] disabled:opacity-50"
            >
              <option value="" disabled>
                {unselectedHosts.length === 0
                  ? people.length === 0
                    ? "-- Create a person first --"
                    : "-- All people added --"
                  : "[Select host person]"}
              </option>
              {unselectedHosts.map((person) => (
                <option key={person._id} value={person._id}>
                  {person.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowCreatePerson((prev) => !prev)}
              disabled={disabled}
              className="px-2 py-1 border border-eva-teal/60 text-eva-teal hover:bg-eva-teal/15 text-[11px] uppercase cursor-pointer disabled:opacity-40"
            >
              + New Person
            </button>
          </div>

          {hostedBy.length === 0 ? (
            <p className="text-eva-orange text-[11px]">
              Select at least one host person (or switch back to Original).
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5" role="list" aria-label="Selected hosts">
              {hostedBy.map((id) => {
                const person = peopleById.get(id);
                const label = person?.name || id;
                return (
                  <span
                    key={id}
                    role="listitem"
                    className="inline-flex items-center gap-1 bg-black border border-eva-teal/50 px-2 py-0.5 text-white"
                  >
                    {person?.profilePicUrl && (
                      <img
                        src={person.profilePicUrl}
                        alt={label}
                        className="w-3.5 h-3.5 object-cover border border-white/30 shrink-0"
                      />
                    )}
                    <span>{label}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveHostPerson(id)}
                      disabled={disabled}
                      aria-label={`Remove host ${label}`}
                      className="text-white/60 hover:text-eva-red font-bold px-0.5 cursor-pointer disabled:opacity-40"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {showCreatePerson && (
            <InlineCreatePersonForm
              disabled={disabled}
              onCancel={() => setShowCreatePerson(false)}
              onCreated={(created) => {
                onPersonCreated(created);
                if (!hostedBy.includes(created._id)) {
                  onHostedByChange([...hostedBy, created._id]);
                }
                setShowCreatePerson(false);
              }}
            />
          )}
        </div>
      )}

      {/* Row 2: forked from [url] */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-xs font-mono">
          <label htmlFor={forkedInputId} className="text-white/85 shrink-0">
            forked from:
          </label>
          <input
            id={forkedInputId}
            type="url"
            value={forkedFrom}
            onChange={(e) => onForkedFromChange(e.target.value)}
            disabled={disabled}
            placeholder="https://... (leave blank if original)"
            aria-invalid={isForkedUrlInvalid}
            className={`w-full bg-transparent border-b px-1 py-0.5 text-white text-xs font-mono focus:outline-none transition-colors ${
              isForkedUrlInvalid
                ? "border-eva-red text-eva-red"
                : "border-white/40 focus:border-eva-teal"
            }`}
          />
        </div>
        {isForkedUrlInvalid && (
          <span className="text-[11px] font-mono text-eva-red">
            Forked From URL must start with http:// or https:// (max {MAX_FORKED_FROM_LENGTH} chars).
          </span>
        )}
      </div>
    </div>
  );
}

export default HostForkControls;
