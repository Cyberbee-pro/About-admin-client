"use client";

import { useContext, useEffect, useState } from "react";
import LiquidButton from "@/components/LiquidButton";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { AsciiReveal } from "ascii-reveal";
import { clearLogsCache } from "@/app/admin/logs/logsService";
import {
  getContactMessages,
  UNREAD_MESSAGES_EVENT_NAME,
  UnreadMessagesEventDetail,
} from "@/lib/api/connectService";

interface NavItem {
  name: string;
  href: string;
}

const NAV_ITEMS: NavItem[] = [
  { name: "Overview", href: "/admin/overview" },
  { name: "config", href: "/admin/config" },
  { name: "skills and achievements", href: "/admin/skills-achievements" },
  { name: "Certificates", href: "/admin/certificates" },
  { name: "experiences", href: "/admin/experiences" },
  { name: "projects", href: "/admin/projects" },
  { name: "GET IN TOUCH", href: "/admin/connect" },
  { name: "logs", href: "/admin/logs" },
];

export interface LogoutDependencies {
  clearCache?: () => void;
  fetchImpl?: typeof fetch;
  replace?: (href: string) => void;
  refresh?: () => void;
}

/**
 * Clears cached client telemetry logs, terminates the server admin session cookie,
 * and returns the browser to the `/login` terminal.
 */
export async function performAdminLogout(deps: LogoutDependencies = {}): Promise<void> {
  const clearCache = deps.clearCache ?? (() => clearLogsCache());
  const fetchFn = deps.fetchImpl ?? fetch;

  clearCache();

  try {
    await fetchFn("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
  } catch (err) {
    console.warn("[AdminSidebar] Logout request failed:", err);
  } finally {
    if (deps.replace) {
      deps.replace("/login");
    }
    deps.refresh?.();
  }
}

export function AdminSidebar() {
  const pathname = usePathname() || "";
  const router = useContext(AppRouterContext);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    let active = true;

    const loadUnreadCount = async () => {
      try {
        const res = await getContactMessages();
        if (active && typeof res.unreadCount === "number") {
          setUnreadCount(Math.max(0, res.unreadCount));
        }
      } catch {
        // Silently ignore auth/network failures in sidebar badge fetch
      }
    };

    void loadUnreadCount();

    const handleUnreadUpdate = (event: Event) => {
      const detail = (event as CustomEvent<UnreadMessagesEventDetail>).detail;
      if (active && typeof detail?.unreadCount === "number") {
        setUnreadCount(Math.max(0, detail.unreadCount));
      }
    };

    window.addEventListener(UNREAD_MESSAGES_EVENT_NAME, handleUnreadUpdate);
    return () => {
      active = false;
      window.removeEventListener(UNREAD_MESSAGES_EVENT_NAME, handleUnreadUpdate);
    };
  }, []);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await performAdminLogout({
      replace: router ? (url) => router.replace(url) : undefined,
      refresh: router ? () => router.refresh() : undefined,
    });
  };

  return (
    <aside
      aria-label="Admin Navigation"
      className="w-64 shrink-0 h-[100vh] h-screen sticky top-0 bg-eva-purple border-r border-eva-purple/40 flex flex-col select-none text-white z-20 overflow-hidden"
      style={{ height: "100vh" }}
    >
      {/* 1. Branding Header: ITZEUL.svg strictly clean with ZERO glow and NO yellow accent */}
      <div className="h-20 px-6 flex items-center gap-3.5 shrink-0">
        <div className="relative w-9 h-9 shrink-0 flex items-center justify-center">
          <AsciiReveal as="span" preset="terminal" duration="fast" speed={0.7} className="inline-flex">
            <Image
              src="/eva dash/ITZEUL.svg"
              alt="ITZEUL Logo"
              width={36}
              height={36}
              className="w-9 h-9 object-contain"
              priority
              data-ascii="media"
            />
          </AsciiReveal>
        </div>
        <span className="font-exo2 text-white font-bold text-2xl tracking-wide">
          Dashboard
        </span>
      </div>

      {/* 2. Navigation Tabs */}
      <nav className="flex-1 py-2 flex flex-col overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/admin/overview" && Boolean(pathname && pathname.startsWith(item.href)));

          return (
            <LiquidButton
              key={item.href}
              href={item.href}
              variant="custom"
              isActive={isActive}
              stayActiveOnClick
              aria-current={isActive ? "page" : undefined}
              butBorder={0}
              liquidColor="bg-eva-lime"
              activeColor="bg-eva-red"
              waveColor="rgba(255, 255, 255, 0.25)"
              activeTextColor="group-hover:text-eva-black group-focus-visible:text-eva-black group-active:text-eva-black"
              className={`w-full !justify-start px-6 py-3.5 text-base font-exo2 tracking-wide transition-colors rounded-none ${
                isActive
                  ? "text-white font-semibold"
                  : "text-white/90 bg-transparent"
              }`}
              contentClassName="w-full !justify-start"
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span>{item.name}</span>
                {item.href === "/admin/connect" && unreadCount > 0 && (
                  <span
                    data-testid="sidebar-connect-unread-badge"
                    aria-label={`${unreadCount} unread messages`}
                    className="inline-flex min-w-5 items-center justify-center bg-eva-orange px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-eva-black tabular-nums"
                  >
                    {unreadCount}
                  </span>
                )}
              </span>
            </LiquidButton>
          );
        })}
      </nav>

      {/* 3. NERV Session Termination Control */}
      <div className="px-4 py-3 shrink-0">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          data-testid="sidebar-logout-btn"
          className="cursor-target w-full px-4 py-2 border border-eva-red/80 bg-black/45 hover:bg-eva-red text-white font-mono text-xs font-bold tracking-[0.22em] uppercase transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoggingOut ? "TERMINATING..." : "LOGOUT"}
        </button>
      </div>

      {/* 4. Footer Motif: Raw eva no back.png with zero badges, corner brackets, or extra padding */}
      <div className="overflow-hidden shrink-0">
        <Image
          src="/eva dash/eva no back.png"
          alt="EVA Unit-01 Motif"
          width={256}
          height={256}
          className="w-full h-auto object-cover block"
        />
      </div>
    </aside>
  );
}

export default AdminSidebar;