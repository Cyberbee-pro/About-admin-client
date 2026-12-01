"use client";

import React from "react";
import { SocialLink } from "@/lib/api/types";

export interface SocialLinksInputProps {
  links: SocialLink[];
  onChange: (links: SocialLink[]) => void;
  disabled?: boolean;
}

export function SocialLinksInput({
  links,
  onChange,
  disabled = false,
}: SocialLinksInputProps) {
  const handleAdd = () => {
    onChange([...links, { platform: "", url: "" }]);
  };

  const handleFieldChange = (
    index: number,
    field: "platform" | "url",
    value: string
  ) => {
    onChange(
      links.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  };

  const handleRemove = (index: number) => {
    onChange(links.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2" data-testid="social-links-input">
      {links.map((item, idx) => (
        <div key={idx} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={item.platform}
            onChange={(e) => handleFieldChange(idx, "platform", e.target.value)}
            disabled={disabled}
            placeholder="platform (e.g. docs)"
            aria-label={`Social platform ${idx + 1}`}
            className="w-32 bg-black/70 border border-white/35 px-2 py-1 text-xs text-white focus:outline-none focus:border-eva-teal"
          />
          <input
            type="url"
            value={item.url}
            onChange={(e) => handleFieldChange(idx, "url", e.target.value)}
            disabled={disabled}
            placeholder="https://..."
            aria-label={`Social URL ${idx + 1}`}
            className="flex-1 min-w-[160px] bg-black/70 border border-white/35 px-2 py-1 text-xs text-white focus:outline-none focus:border-eva-teal"
          />
          <button
            type="button"
            onClick={() => handleRemove(idx)}
            disabled={disabled}
            aria-label={`Remove social link ${idx + 1}`}
            className="px-2 py-1 bg-eva-red/85 hover:bg-eva-red text-white text-[11px] uppercase cursor-pointer disabled:opacity-50"
          >
            ×
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={handleAdd}
        disabled={disabled}
        className="text-white/90 hover:text-eva-teal text-xs underline underline-offset-4 cursor-pointer block disabled:opacity-50"
      >
        + Add Social Link
      </button>
    </div>
  );
}

export default SocialLinksInput;
