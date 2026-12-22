"use client";

import React from "react";
import { AsciiLoader } from "@/components/AsciiLoader";
import { ContactMessage } from "@/lib/api/types";
import {
  formatConnectDate,
  formatMessageReplyHref,
  resolveMessageId,
} from "../utils";

export interface ContactMessagesSectionProps {
  messages: ContactMessage[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  busyMessageId: string | null;
  onToggleRead: (msg: ContactMessage) => Promise<void>;
  onRequestDelete: (msg: ContactMessage) => void;
  onRetry: () => void;
}

export function ContactMessagesSection({
  messages,
  unreadCount,
  loading,
  error,
  busyMessageId,
  onToggleRead,
  onRequestDelete,
  onRetry,
}: ContactMessagesSectionProps) {
  return (
    <section
      aria-label="Contact Submissions Inbox"
      className="w-full space-y-4"
      data-testid="contact-messages-section"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-exo2 text-white text-2xl sm:text-[28px] font-normal tracking-wide">
          Contact Submissions
        </h2>
        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
          <span className="px-2 py-0.5 border border-eva-surface-border bg-eva-charcoal text-eva-text-muted uppercase">
            {`${messages.length} total`}
          </span>
          <span
            data-testid="messages-unread-summary"
            className={`px-2 py-0.5 border uppercase font-bold ${
              unreadCount > 0
                ? "border-eva-orange bg-eva-orange/15 text-eva-orange"
                : "border-eva-surface-border bg-eva-charcoal text-eva-text-muted"
            }`}
          >
            {`${unreadCount} unread`}
          </span>
        </div>
      </div>

      {loading ? (
        <AsciiLoader
          variant="list"
          lines={4}
          label="SYNCING CONTACT MESSAGES..."
          data-testid="messages-loading-state"
        />
      ) : error ? (
        <div
          role="alert"
          className="w-full p-6 text-center border border-dashed border-eva-red/60 bg-eva-red/10 text-eva-red font-mono text-xs uppercase tracking-wider space-y-2"
        >
          <div className="font-bold">
            SYSTEM ERROR // FAILED TO RETRIEVE CONTACT MESSAGES
          </div>
          <div className="text-white/80 text-[11px] normal-case">{error}</div>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1 border border-eva-red text-white hover:bg-eva-red/30 transition-colors uppercase text-xs cursor-pointer"
          >
            [RETRY CONNECTION]
          </button>
        </div>
      ) : messages.length === 0 ? (
        <div
          data-testid="messages-empty-state"
          className="w-full p-8 text-center border border-dashed border-eva-surface-border bg-eva-charcoal/40 text-eva-text-muted font-mono text-xs uppercase tracking-wider"
        >
          NO CONTACT SUBMISSIONS RECORDED // INBOX EMPTY
        </div>
      ) : (
        <div className="space-y-3" data-testid="messages-list">
          {messages.map((msg) => {
            const id = resolveMessageId(msg);
            const isBusy = busyMessageId === id;

            return (
              <article
                key={id}
                data-testid={`message-card-${id}`}
                data-read={msg.read ? "true" : "false"}
                className={`border p-4 font-mono text-xs sm:text-[13px] space-y-3 transition-colors ${
                  msg.read
                    ? "bg-eva-charcoal/80 border-eva-surface-border text-eva-text"
                    : "bg-eva-mantle border-eva-orange text-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-eva-surface-border pb-2.5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!msg.read && (
                        <span
                          aria-label="Unread message"
                          className="inline-flex items-center gap-1.5 px-1.5 py-0.5 bg-eva-orange text-eva-black text-[10px] font-bold uppercase tracking-wider"
                        >
                          UNREAD
                        </span>
                      )}
                      <span className="font-exo2 text-base font-semibold text-white break-words">
                        {msg.name}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-eva-text-muted">
                      <span className="text-eva-teal break-all">{msg.email}</span>
                      <span className="tabular-nums">
                        {formatConnectDate(msg.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onToggleRead(msg)}
                      aria-label={`${msg.read ? "Mark Unread" : "Mark Read"} message from ${msg.name}`}
                      className={`px-2.5 py-1 border text-[11px] uppercase cursor-pointer transition-colors disabled:opacity-50 ${
                        msg.read
                          ? "border-eva-orange bg-eva-orange/15 text-eva-orange hover:bg-eva-orange hover:text-eva-black"
                          : "border-eva-lime bg-eva-lime/15 text-eva-lime hover:bg-eva-lime hover:text-eva-black"
                      }`}
                    >
                      {isBusy ? "..." : msg.read ? "Mark Unread" : "Mark Read"}
                    </button>
                    <a
                      href={formatMessageReplyHref(msg.email)}
                      className="px-2.5 py-1 border border-eva-teal bg-eva-teal/15 text-eva-teal hover:bg-eva-teal hover:text-eva-black text-[11px] uppercase transition-colors"
                    >
                      Reply ↗
                    </a>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRequestDelete(msg)}
                      aria-label={`Delete message from ${msg.name}`}
                      className="px-2.5 py-1 bg-eva-red/90 hover:bg-eva-red border border-eva-red text-white text-[11px] uppercase cursor-pointer disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <p className="text-white/90 whitespace-pre-wrap break-words leading-relaxed">
                  {msg.message}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default ContactMessagesSection;
