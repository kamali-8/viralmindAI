import type {
  AppSettings,
  CategoryType,
  DashboardStats,
  ExtractResponse,
  HookLabResult,
  ImprovedScriptResult,
  OllamaStatus,
  PlatformOptimizationResult,
  PlatformType,
  SavedAnalysisDetail,
  SavedAnalysisSummary,
} from "@/types";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || ""
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(init?.headers || {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Cannot connect to the VIRALMIND AI backend API. Make sure the app was started with 'npm run dev' from the project root.",
      0,
      "network_error"
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code: string | undefined;
    try {
      const data = await response.json();
      if (data?.detail) message = String(data.detail);
      if (data?.code) code = String(data.code);
    } catch {
      // Fallback to generic message.
    }
    throw new ApiError(message, response.status, code);
  }

  return response.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; database_connected: boolean }>("/api/health"),

  ollamaStatus: (params?: { base_url?: string; model?: string }) => {
    const qs = new URLSearchParams();
    if (params?.base_url) qs.set("base_url", params.base_url);
    if (params?.model) qs.set("model", params.model);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<OllamaStatus>(`/api/ollama/status${suffix}`);
  },

  getSettings: () => request<AppSettings>("/api/settings"),

  updateSettings: (payload: Partial<AppSettings>) =>
    request<AppSettings>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  getDashboardStats: () => request<DashboardStats>("/api/dashboard/stats"),

  extractFile: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ExtractResponse>("/api/extract", {
      method: "POST",
      body: form,
    });
  },

  createAnalysis: (payload: {
    title: string;
    script: string;
    platform: PlatformType;
    category: CategoryType;
    target_audience: string;
    tone: string;
  }) =>
    request<SavedAnalysisDetail>("/api/analyses", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listAnalyses: (search = "", platform = "") => {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (platform.trim()) qs.set("platform", platform.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<SavedAnalysisSummary[]>(`/api/analyses${suffix}`);
  },

  getAnalysis: (id: number) => request<SavedAnalysisDetail>(`/api/analyses/${id}`),

  updateAnalysis: (
    id: number,
    payload: {
      title?: string;
      target_audience?: string;
      tone?: string;
      improved_script_text?: string;
      notes?: string;
    }
  ) =>
    request<SavedAnalysisDetail>(`/api/analyses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteAnalysis: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/analyses/${id}`, {
      method: "DELETE",
    }),

  generateHooks: (id: number) =>
    request<HookLabResult>(`/api/analyses/${id}/hooks`, { method: "POST" }),

  improveScript: (id: number, focusAreas: string[]) =>
    request<ImprovedScriptResult>(`/api/analyses/${id}/improve`, {
      method: "POST",
      body: JSON.stringify({ focus_areas: focusAreas }),
    }),

  optimizePlatform: (
    id: number,
    platform: PlatformType,
    intendedDurationNote = ""
  ) =>
    request<PlatformOptimizationResult>(`/api/analyses/${id}/platform`, {
      method: "POST",
      body: JSON.stringify({
        platform,
        intended_duration_note: intendedDurationNote,
      }),
    }),

  generateTitles: (id: number) =>
    request<{ titles: string[] }>(`/api/analyses/${id}/toolkit/titles`, {
      method: "POST",
    }),

  generateThumbnails: (id: number) =>
    request<{ thumbnail_texts: string[] }>(`/api/analyses/${id}/toolkit/thumbnails`, {
      method: "POST",
    }),

  generateCTAs: (id: number) =>
    request<{ ctas: string[] }>(`/api/analyses/${id}/toolkit/ctas`, {
      method: "POST",
    }),

  generateDescription: (id: number) =>
    request<{ description: string }>(`/api/analyses/${id}/toolkit/description`, {
      method: "POST",
    }),

  generateHashtags: (id: number, platform?: PlatformType) =>
    request<{ hashtags: string[] }>(`/api/analyses/${id}/toolkit/hashtags`, {
      method: "POST",
      body: JSON.stringify({ platform: platform || null }),
    }),

  improvedExportUrl: (id: number) => `${API_BASE_URL}/api/analyses/${id}/export/improved`,
  reportExportUrl: (id: number) => `${API_BASE_URL}/api/analyses/${id}/export/report`,
};
