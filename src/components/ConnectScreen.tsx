import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { listen } from "@tauri-apps/api/event";
import * as api from "../api";
import type { LaunchStatus, ProfileInfo } from "../api";
import { CONNECTION_TYPES, useConnectionForm, type ConnectionForm } from "../hooks/useConnectionForm";
import { useDialog } from "./AppDialog";
import { ConnectWait } from "./ConnectWait";
import { ChevronIcon, ConnectionTypeIcon } from "./icons";
import { ConnectionFields } from "./settings/ConnectionFields";
import { ConnectFrame, DialogShell, Input } from "./ui";

/** Steps of the connect screen. */
type Step = "connecting" | "profiles" | "type" | "form";

/** Props for the connect screen, full-window while disconnected or a dialog over the main view. */
interface ConnectScreenProps {
  onConnected: () => void;
  /** Profile currently connected, null on the full-window screen. */
  activeProfile?: string | null;
  onDisconnected?: () => void;
  /** Set when shown as a dialog: an editor that closes when done, with no saved list. */
  onClose?: () => void;
  /** Where the dialog opens: the type picker, or a profile's form with its connect's error. */
  start?: { add: true } | { edit: string; error?: string };
}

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

/** Connect screen: the launch attempt, saved profiles, a type picker and its form. */
export function ConnectScreen({ onConnected, activeProfile = null, onDisconnected, onClose, start }: ConnectScreenProps) {
  const { t } = useTranslation();
  const dialog = useDialog();
  const form = useConnectionForm();
  const [step, setStep] = useState<Step | null>(null);
  const [launch, setLaunch] = useState<LaunchStatus | null>(null);
  const [profiles, setProfiles] = useState<ProfileInfo[]>([]);
  const [name, setName] = useState("");
  // the saved profile the form edits, null for a new one
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now() / 1000);

  const formName = name.trim() || defaultName(form);
  const nameTaken = formName !== editing && profiles.some((p) => p.name === formName);

  async function loadProfiles(): Promise<ProfileInfo[]> {
    const saved = (await api.listProfiles().catch(() => null))?.profiles ?? [];
    setProfiles(saved);
    return saved;
  }

  useEffect(() => {
    Promise.all([api.getLaunchStatus().catch(() => null), loadProfiles()]).then(([status, saved]) => {
      setLaunch(status);
      if (start && "edit" in start) handleEdit(start.edit, start.error);
      else if (start) handleAdd();
      else setStep(status?.connecting && !status.error ? "connecting" : saved.length ? "profiles" : "type");
    });
    const unlisten = listen<LaunchStatus>("launch-status", (event) => setLaunch(event.payload));
    return () => { unlisten.then((f) => f()); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  async function run(action: () => Promise<void>, after: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
      after();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  /** Connect through an action, the wait card naming the profile until it answers. */
  function connect(profile: string, action: () => Promise<boolean>) {
    setPending(profile);
    let connected = false;
    run(async () => { connected = await action(); }, () => { if (connected) onConnected(); })
      .finally(() => setPending(null));
  }

  async function handleCancel() {
    await api.cancelLaunchConnect().catch(() => {});
    setLaunch(null);
  }

  async function handleEdit(profile: string, initialError?: string) {
    setError(initialError ?? null);
    try {
      form.load(await api.getProfileSettings(profile));
      setName(profile);
      setEditing(profile);
      setStep("form");
    } catch (e) {
      setError(String(e));
      setStep(onClose ? null : "profiles");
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

  /** Rename the edited profile to the form's name when it changed. */
  async function applyRename() {
    if (editing && formName !== editing) {
      await api.renameProfile(editing, formName);
      setEditing(formName);
    }
  }

  function handleSave() {
    if (nameTaken) return setError(t("dialog.profileExists"));
    run(async () => {
      await applyRename();
      await api.saveProfile(formName, form.build(formName));
    }, async () => {
      if (onClose) return onClose();
      await loadProfiles();
      setStep("profiles");
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (nameTaken) return setError(t("dialog.profileExists"));
    connect(formName, async () => {
      await applyRename();
      return api.saveAndConnect(form.build(formName));
    });
  }

  async function handleDelete() {
    if (!editing || !(await dialog.confirm(t("dialog.deleteProfile", { name: editing })))) return;
    run(() => api.deleteProfile(editing), async () => {
      if (editing === activeProfile) return onDisconnected?.();
      if (onClose) return onClose();
      const saved = await loadProfiles();
      setStep(saved.length ? "profiles" : "type");
    });
  }

  if (pending || step === "connecting") {
    return (
      <ConnectWait
        text={t("connect.connecting", { profile: pending ?? launch?.profile })}
        onCancel={pending ? api.cancelConnect : handleCancel}
        steps
      />
    );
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

  const body = (
    <>
      {(error || launch?.error) && (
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
            {profiles.map((p) => {
              const active = p.name === activeProfile;
              return (
                <div
                  key={p.name}
                  className="flex items-center gap-3 px-3 py-2.5 rounded"
                  style={{ background: "var(--bg-secondary)", border: `1px solid ${active ? "var(--accent)" : "var(--border)"}` }}
                >
                  <span style={{ color: "var(--accent)" }}>
                    <ConnectionTypeIcon type={p.conn_type.toLowerCase()} />
                  </span>
                  <div className="flex-1 min-w-0 flex flex-col">
                    <span className="text-sm truncate" style={{ color: "var(--text-primary)" }}>{p.name}</span>
                    <span className="text-xs" style={{ color: active ? "var(--accent)" : "var(--text-secondary)" }}>
                      {active ? t("connect.connected") : t(`settings.connection.${p.conn_type.toLowerCase()}`)}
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
                  {active ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => api.disconnect(), () => onDisconnected?.())}
                      className="px-2.5 py-1 rounded text-xs disabled:opacity-40"
                      style={{ background: "var(--bg-tertiary)", color: "var(--danger)" }}
                    >
                      {t("settings.connection.disconnect")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => connect(p.name, () => api.switchProfile(p.name))}
                      className="px-2.5 py-1 rounded text-xs font-medium disabled:opacity-40"
                      style={{ background: "var(--accent-dim)", color: "white" }}
                    >
                      {t("settings.connection.connect")}
                    </button>
                  )}
                </div>
              );
            })}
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
          {profiles.length > 0 && !onClose && <div>{backButton}</div>}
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
          <Input label={t("connect.name")} value={name} onChange={setName} placeholder={t("connect.namePlaceholder")} />
          <ConnectionFields form={form} />
          <div className="flex items-center gap-2 pt-1">
            {!(onClose && editing) && backButton}
            {editing && (
              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
                className="px-3 py-1.5 rounded text-xs disabled:opacity-40"
                style={{ background: "var(--bg-tertiary)", color: "var(--danger)" }}
              >
                {t("common.delete")}
              </button>
            )}
            <div className="flex-1" />
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="px-4 py-1.5 rounded text-xs disabled:opacity-40"
              style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
            >
              {t("common.save")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded text-xs font-medium disabled:opacity-40"
              style={{ background: "var(--accent-dim)", color: "white" }}
            >
              {t("settings.connection.connect")}
            </button>
          </div>
        </form>
      )}
    </>
  );

  if (onClose) {
    return (
      <DialogShell
        onClose={onClose}
        title={t("connect.dialogTitle")}
        bodyClassName="p-5 flex flex-col gap-4 overflow-auto"
        panelStyle={{ width: "min(520px, calc(100vw - 48px))" }}
      >
        {body}
      </DialogShell>
    );
  }

  return <ConnectFrame>{body}</ConnectFrame>;
}
