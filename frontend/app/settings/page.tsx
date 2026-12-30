"use client";

import React, { useEffect, useState } from "react";
import {
  Settings,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Cpu,
} from "lucide-react";
import { api } from "@/services/api";
import type { AppSettings, OllamaStatus } from "@/types";
import {
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from "@/components/Feedback";

export default function SettingsPage() {
  const [form, setForm] = useState<AppSettings>({
    ollama_base_url: "http://localhost:11434",
    ollama_model: "qwen2.5:3b",
    ollama_timeout_seconds: 300,
    ollama_temperature: 0.2,
    ollama_num_ctx: 4096,
  });
  const [status, setStatus] = useState<OllamaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const checkStatus = async (baseUrl?: string, model?: string) => {
    setChecking(true);
    try {
      const res = await api.ollamaStatus({ base_url: baseUrl, model });
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to check Ollama status.");
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const cfg = await api.getSettings();
        setForm(cfg);
        const st = await api.ollamaStatus({
          base_url: cfg.ollama_base_url,
          model: cfg.ollama_model,
        });
        setStatus(st);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load settings.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.updateSettings(form);
      setForm(updated);
      setNotice("Settings saved to SQLite.");
      await checkStatus(updated.ollama_base_url, updated.ollama_model);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const formatBytes = (bytes: number | null) => {
    if (!bytes) return "";
    const gb = bytes / 1024 ** 3;
    if (gb >= 1) return `${gb.toFixed(1)} GB`;
    return `${Math.round(bytes / 1024 ** 2)} MB`;
  };

  if (loading) return <LoadingState message="Loading settings..." />;

  const installedNames = status?.installed_models.map((m) => m.name) || [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Settings className="h-6 w-6 text-violet-400" />
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Configure your local Ollama connection, active instruction-following model, timeout, and generation parameters.
        </p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} />}

      {/* Live Ollama Status Card */}
      {status && (
        <div
          className={`rounded-2xl border p-5 space-y-3 ${
            status.connected && status.model_installed
              ? "border-emerald-500/30 bg-emerald-500/8"
              : "border-amber-500/35 bg-amber-500/10"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {status.connected && status.model_installed ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="h-5 w-5 text-amber-400 shrink-0" />
              )}
              <div>
                <p className="text-sm font-semibold text-white">
                  {status.connected ? "Ollama Connected" : "Ollama Unavailable"}
                </p>
                <p className="text-xs text-slate-300">{status.message}</p>
              </div>
            </div>
            <button
              type="button"
              disabled={checking}
              onClick={() => checkStatus(form.ollama_base_url, form.ollama_model)}
              className="vm-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              {checking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Test Connection
            </button>
          </div>

          {status.installed_models.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Installed Local Models
              </p>
              <div className="flex flex-wrap gap-2">
                {status.installed_models.map((m) => {
                  const isActive =
                    m.name.toLowerCase() === form.ollama_model.toLowerCase();
                  return (
                    <button
                      key={m.name}
                      type="button"
                      onClick={() => setForm({ ...form, ollama_model: m.name })}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs border transition-colors ${
                        isActive
                          ? "border-violet-400/70 bg-violet-500/25 text-white"
                          : "border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      <Cpu className="h-3 w-3" />
                      <span>{m.name}</span>
                      {m.size_bytes ? (
                        <span className="text-slate-400">{formatBytes(m.size_bytes)}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Configuration Form */}
      <form onSubmit={handleSave} className="vm-card p-6 space-y-5">
        <div>
          <label
            htmlFor="ollama-url"
            className="block text-sm font-medium text-slate-200 mb-1.5"
          >
            Ollama Base URL
          </label>
          <input
            id="ollama-url"
            type="url"
            value={form.ollama_base_url}
            onChange={(e) => setForm({ ...form, ollama_base_url: e.target.value })}
            placeholder="http://localhost:11434"
            className="vm-input w-full px-3.5 py-2.5 text-sm"
            required
          />
        </div>

        <div>
          <label
            htmlFor="ollama-model"
            className="block text-sm font-medium text-slate-200 mb-1.5"
          >
            Ollama Model Name
          </label>
          <input
            id="ollama-model"
            type="text"
            list="installed-ollama-models"
            value={form.ollama_model}
            onChange={(e) => setForm({ ...form, ollama_model: e.target.value })}
            placeholder="qwen2.5:3b"
            className="vm-input w-full px-3.5 py-2.5 text-sm"
            required
          />
          <datalist id="installed-ollama-models">
            {installedNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <p className="mt-1 text-xs text-slate-500">
            Choose an instruction-following model (avoid embedding-only models like nomic-embed-text).
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="timeout"
              className="block text-sm font-medium text-slate-200 mb-1.5"
            >
              Timeout (seconds)
            </label>
            <input
              id="timeout"
              type="number"
              min={15}
              max={600}
              value={form.ollama_timeout_seconds}
              onChange={(e) =>
                setForm({ ...form, ollama_timeout_seconds: Number(e.target.value) })
              }
              className="vm-input w-full px-3.5 py-2.5 text-sm tabular-nums"
              required
            />
          </div>

          <div>
            <label
              htmlFor="temperature"
              className="block text-sm font-medium text-slate-200 mb-1.5"
            >
              Temperature
            </label>
            <input
              id="temperature"
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={form.ollama_temperature}
              onChange={(e) =>
                setForm({ ...form, ollama_temperature: Number(e.target.value) })
              }
              className="vm-input w-full px-3.5 py-2.5 text-sm tabular-nums"
              required
            />
          </div>

          <div>
            <label
              htmlFor="num-ctx"
              className="block text-sm font-medium text-slate-200 mb-1.5"
            >
              Context Window
            </label>
            <input
              id="num-ctx"
              type="number"
              min={1024}
              max={32768}
              step={1024}
              value={form.ollama_num_ctx}
              onChange={(e) =>
                setForm({ ...form, ollama_num_ctx: Number(e.target.value) })
              }
              className="vm-input w-full px-3.5 py-2.5 text-sm tabular-nums"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="vm-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Settings
            </>
          )}
        </button>
      </form>
    </div>
  );
}
