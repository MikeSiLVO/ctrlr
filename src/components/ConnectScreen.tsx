import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { listen } from "@tauri-apps/api/event";
import * as api from "../api";
import type { LaunchStatus, ProfileInfo } from "../api";
import { CONNECTION_TYPES, useConnectionForm, type ConnectionForm } from "../hooks/useConnectionForm";
import { ChevronIcon, ConnectionTypeIcon } from "./icons";
import { ConnectionFields } from "./settings/ConnectionFields";
import { Input } from "./ui";

/** Steps of the connect screen. */
type Step = "connecting" | "profiles" | "type" | "form";

/** A name for a new profile from where it connects, for when none is typed. */
function defaultName(form: ConnectionForm): string {
  switch (form.connType) {
    case "ssh": return form.sshHost.trim();
    case "tcp": return `${form.host.trim()}:${form.port.trim()}`;
    case "http":
    case "xmlrpc":
      try { return new URL(form.url).host; } catch { return form.url.trim(); }
    case "unix": return "local";
    default: return "";
  }
}

/** Full-window connect screen: the launch attempt, saved profiles, a type picker and its form. */
export function ConnectScreen({ onConnected }: { onConnected: () => void }) {
  const { t } = useTranslation();
  const form = useConnectionForm();
  const [step, setStep] = useState<Step | null>(null);
  const [launch, setLaunch] = useState<LaunchStatus | null>(null);
  const [profiles, setProfiles] = useState<ProfileInfo[]>([]);
  const [name, setName] = useState("");
  // the saved profile the form edits, null for a new one
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now() / 1000);

  useEffect(() => {
    Promise.all([api.getLaunchStatus().catch(() => null), api.listProfiles().catch(() => null)])
      .then(([status, list]) => {
        const saved = list?.profiles ?? [];
        setLaunch(status);
        setProfiles(saved);
        setStep(status?.connecting && !status.error ? "connecting" : saved.length ? "profiles" : "type");
      });
    const unlisten = listen<LaunchStatus>("launch-status", (event) => setLaunch(event.payload));
    return () => { unlisten.then((f) => f()); };
  }, []);

  // the first attempt failing, or a cancel, leaves the connecting step
  useEffect(() => {
    if (step === "connecting" && (!launch?.connecting || launch.error)) {
      setStep(profiles.length ? "profiles" : "type");
    }
  }, [step, launch, profiles.length]);

  // the launch connect can finish before App starts listening for it
  useEffect(() => {
    if (step !== "connecting") return;
    const id = setInterval(() => {
      api.isConnected().then((c) => { if (c) onConnected(); }).catch(() => {});
    }, 1000);
    return () => clearInterval(id);
  }, [step, onConnected]);

  useEffect(() => {
    if (launch?.retry_at == null) return;
    const id = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(id);
  }, [launch?.retry_at]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onConnected();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    await api.cancelLaunchConnect().catch(() => {});
    setLaunch(null);
  }

  async function handleEdit(profile: string) {
    setError(null);
    try {
      form.load(await api.getProfileSettings(profile));
      setName(profile);
      setEditing(profile);
      setStep("form");
    } catch (e) {
      setError(String(e));
    }
  }

  function handleAdd() {
    form.reset();
    setName("");
    setEditing(null);
    setError(null);
    setStep("type");
  }

  function handlePickType(type: string) {
    form.setConnType(type);
    setStep("form");
  }

  function handleBack() {
    setError(null);
    setStep(step === "form" && !editing ? "type" : "profiles");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const profile = name.trim() || defaultName(form);
    if (!editing && profiles.some((p) => p.name === profile)) {
      setError(t("dialog.profileExists"));
      return;
    }
    run(() => api.saveAndConnect(form.build(profile)));
  }

  const backButton = (
    <button
      type="button"
      onClick={handleBack}
      className="flex items-center gap-1 text-xs"
      style={{ color: "var(--text-secondary)" }}
    >
      <ChevronIcon direction="left" size={10} />
      {t("connect.back")}
    </button>
  );

  return (
    <div className="flex items-center justify-center h-screen p-6" style={{ background: "var(--bg-secondary)" }}>
      <div
        className="w-full max-w-[520px] max-h-full overflow-auto rounded-lg flex flex-col"
        style={{ background: "var(--bg-primary)", border: "1px solid var(--border)" }}
      >
        <div className="px-5 py-4" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>Ctrl+R</div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>{t("connect.title")}</div>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {step === "connecting" && (
            <div className="flex flex-col items-center gap-4 py-6">
              <div
                className="w-6 h-6 rounded-full border-2 animate-spin"
                style={{ borderColor: "var(--border)", borderTopColor: "var(--accent)" }}
              />
              <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                {t("connect.connecting", { profile: launch?.profile })}
              </span>
              <button
                type="button"
                onClick={handleCancel}
                className="px-3 py-1.5 rounded text-xs"
                style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
              >
                {t("common.cancel")}
              </button>
            </div>
          )}

          {step !== "connecting" && (error || launch?.error) && (
            <div className="text-xs flex flex-col gap-1">
              <span style={{ color: "var(--danger)" }}>{error ?? launch?.error}</span>
              {!error && launch?.retry_at != null && (
                <span style={{ color: "var(--text-secondary)" }}>
                  {launch.retry_at > now
                    ? t("settings.connection.retrying", { seconds: Math.ceil(launch.retry_at - now), attempt: launch.attempt + 1 })
                    : t("settings.connection.retryingNow", { attempt: launch.attempt + 1 })}
                </span>
              )}
            </div>
          )}

          {step === "profiles" && (
            <>
              <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>{t("connect.saved")}</span>
              <div className="flex flex-col gap-2">
                {profiles.map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center gap-3 px-3 py-2.5 rounded"
                    style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}
                  >
                    <span style={{ color: "var(--accent)" }}>
                      <ConnectionTypeIcon type={p.conn_type.toLowerCase()} />
                    </span>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <span className="text-sm truncate" style={{ color: "var(--text-primary)" }}>{p.name}</span>
                      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        {t(`settings.connection.${p.conn_type.toLowerCase()}`)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleEdit(p.name)}
                      className="px-2.5 py-1 rounded text-xs disabled:opacity-40"
                      style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
                    >
                      {t("connect.edit")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => api.switchProfile(p.name))}
                      className="px-2.5 py-1 rounded text-xs font-medium disabled:opacity-40"
                      style={{ background: "var(--accent-dim)", color: "white" }}
                    >
                      {t("settings.connection.connect")}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAdd}
                className="py-2.5 rounded text-xs"
                style={{ border: "1px dashed var(--border)", color: "var(--text-secondary)" }}
              >
                + {t("connect.add")}
              </button>
            </>
          )}

          {step === "type" && (
            <>
              <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{t("connect.choose")}</span>
              <div className="flex flex-col gap-2">
                {CONNECTION_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handlePickType(type)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded text-left transition-colors hover:border-[var(--accent)]"
                    style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}
                  >
                    <span
                      className="flex items-center justify-center w-9 h-9 rounded shrink-0"
                      style={{ background: "var(--bg-tertiary)", color: "var(--accent)" }}
                    >
                      <ConnectionTypeIcon type={type} />
                    </span>
                    <span className="flex flex-col min-w-0">
                      <span className="text-sm" style={{ color: "var(--text-primary)" }}>{t(`settings.connection.${type}`)}</span>
                      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>{t(`connect.desc.${type}`)}</span>
                    </span>
                  </button>
                ))}
              </div>
              {profiles.length > 0 && <div>{backButton}</div>}
            </>
          )}

          {step === "form" && (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div className="flex items-center gap-2" style={{ color: "var(--accent)" }}>
                <ConnectionTypeIcon type={form.connType} size={18} />
                <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                  {t(`settings.connection.${form.connType}`)}
                </span>
              </div>
              {!editing && (
                <Input label={t("connect.name")} value={name} onChange={setName} placeholder={t("connect.namePlaceholder")} />
              )}
              <ConnectionFields form={form} />
              <div className="flex items-center justify-between pt-1">
                {backButton}
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded text-xs font-medium disabled:opacity-40"
                  style={{ background: "var(--accent-dim)", color: "white" }}
                >
                  {busy ? t("settings.connection.connecting") : t("settings.connection.connect")}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
