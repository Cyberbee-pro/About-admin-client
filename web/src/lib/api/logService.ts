import { apiClient } from "./client";
import { ILogEntry, ILogsResponse, LogLevel } from "./types";
import { ServiceAuthOption } from "./projectService";

export interface LogFilterParams {
  date?: string; // YYYY-MM-DD (UTC exact day; takes precedence over month/year)
  month?: string; // YYYY-MM (UTC month; takes precedence over year)
  year?: string; // YYYY (UTC full year)
  level?: LogLevel;
  page?: number;
  limit?: number;
}

export interface NormalizedLogEntry extends ILogEntry {
  visits: number;
}

/**
 * Normalizes backend LogEntry fields safely (e.g. defaulting omitted `visits` to 1).
 */
export function normalizeLogEntry(entry: ILogEntry): NormalizedLogEntry {
  return {
    ...entry,
    visits:
      typeof entry.visits === "number" && Number.isFinite(entry.visits) && entry.visits >= 1
        ? Math.floor(entry.visits)
        : 1,
  };
}

/**
 * Serializes `GET /api/v1/admin/logs` query parameters adhering strictly to backend precedence:
 * `date` > `month` > `year`, clamps `limit` to 1..500, and enforces `page >= 1`.
 */
export function serializeLogQueryParams(params?: LogFilterParams): Record<string, string | number | undefined> {
  if (!params) return {};

  const trimmedDate = params.date?.trim() || undefined;
  const trimmedMonth = !trimmedDate ? params.month?.trim() || undefined : undefined;
  const trimmedYear = !trimmedDate && !trimmedMonth ? params.year?.trim() || undefined : undefined;

  let clampedLimit: number | undefined;
  if (params.limit !== undefined && Number.isFinite(params.limit)) {
    clampedLimit = Math.max(1, Math.min(500, Math.floor(params.limit)));
  }

  let safePage: number | undefined;
  if (params.page !== undefined && Number.isFinite(params.page)) {
    safePage = Math.max(1, Math.floor(params.page));
  }

  return {
    date: trimmedDate,
    month: trimmedMonth,
    year: trimmedYear,
    level: params.level,
    page: safePage,
    limit: clampedLimit,
  };
}

/**
 * Queries persisted request logs from `GET /api/v1/admin/logs`.
 * Requires admin authentication (handled via Next.js proxy on client or Bearer header on server).
 */
export async function getLogs(
  params?: LogFilterParams,
  options?: ServiceAuthOption
): Promise<ILogsResponse> {
  const res = await apiClient<ILogsResponse>("/api/v1/admin/logs", {
    method: "GET",
    params: serializeLogQueryParams(params),
    auth: options?.adminToken || true,
  });

  return {
    ...res,
    data: Array.isArray(res.data) ? res.data.map(normalizeLogEntry) : [],
  };
}
