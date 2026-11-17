import React, { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import * as api from "../../api";
import { CONNECTION_TYPES, useConnectionForm } from "../../hooks/useConnectionForm";
import { Select } from "../Select";
import { useDialog } from "../AppDialog";
import { ConnectionFields } from "./ConnectionFields";

/** Connection tab: profile add, rename and delete, and the connection form. */
export function ConnectionTab({
  onConnected,
  onDisconnected,
  isConnected,
  initialProfile,
  initialAddMode,
}: {
  onConnected: () => void;
  onDisconnected: () => void;
  isConnected: boolean;
  initialProfile?: string;
  initialAddMode?: boolean;
}) {
  const { t } = useTranslation();
  const dialog = useDialog();

  // read once on mount
  const initialProfileRef = useRef(initialProfile);
  const initialAddModeRef = useRef(initialAddMode);

  const [profiles, setProfiles] = useState<string[]>([]);
  // a prompt can outlive the render it opened in; name checks after it read this
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;
  const [activeProfile, setActiveProfile] = useState<string | null>(null);
  // null until listProfiles resolves; never a guessed profile name
  const [selectedProfile, setSelectedProfile] = useState<string | null>(null);

  const form = useConnectionForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    form.reset();
    setError(null);
  }

  // settings load only in the selectedProfile effect below
  useEffect(() => {
    const initProfile = initialProfileRef.current;
    api.listProfiles().then((result) => {
      setProfiles(result.profiles.map((p) => p.name));
      setActiveProfile(result.active);
      setSelectedProfile(initProfile ?? result.active ?? result.startup ?? "default");
    }).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (initialAddModeRef.current) handleAddProfile();
  }, []);

  useEffect(() => {
    if (!selectedProfile) return;
    let current = true;
    api.getProfileSettings(selectedProfile).then((settings) => {
      // null when the profile is not on disk yet, newly added
      if (current) form.load(settings);
    }).catch((e) => { if (current) setError(String(e)); });
    return () => { current = false; };
  }, [selectedProfile]);

  const [saved, setSaved] = useState(false);

  async function handleSave() {
    if (!selectedProfile) return;
    setLoading(true);
    setError(null);
    try {
      await api.saveProfile(selectedProfile, form.build(selectedProfile));
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.saveAndConnect(form.build(selectedProfile));
      setActiveProfile(selectedProfile);
      onConnected();
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleAddProfile() {
    const name = await dialog.prompt(t("dialog.profileName"));
    if (!name?.trim()) return;
    const trimmed = name.trim();
    if (profilesRef.current.includes(trimmed)) {
      setError(t("dialog.profileExists"));
      return;
    }
    setProfiles((prev) => [...prev, trimmed]);
    setSelectedProfile(trimmed);
    resetForm();
  }

  async function handleRenameProfile() {
    if (!selectedProfile) return;
    const newName = await dialog.prompt(t("dialog.newName"), selectedProfile);
    if (!newName?.trim() || newName.trim() === selectedProfile) return;
    const trimmed = newName.trim();
    if (profilesRef.current.includes(trimmed)) {
      setError(t("dialog.profileNameExists"));
      return;
    }
    try {
      await api.renameProfile(selectedProfile, trimmed);
      setProfiles((prev) => prev.map((p) => p === selectedProfile ? trimmed : p));
      if (activeProfile === selectedProfile) setActiveProfile(trimmed);
      setSelectedProfile(trimmed);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleDeleteProfile() {
    if (!selectedProfile || profiles.length <= 1) return;
    if (!(await dialog.confirm(t("dialog.deleteProfile", { name: selectedProfile })))) return;
    try {
      await api.deleteProfile(selectedProfile);
      const remaining = profilesRef.current.filter((p) => p !== selectedProfile);
      setProfiles(remaining);
      const next = remaining[0] ?? "default";
      setSelectedProfile(next);
      if (activeProfile === selectedProfile) {
        setActiveProfile(null);
        onDisconnected();
      }
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <form onSubmit={handleConnect} className="flex flex-col gap-3">
      {profiles.length > 0 && (
        <div
          className="flex items-center gap-2 pb-3"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <span className="text-xs shrink-0" style={{ color: "var(--text-secondary)" }}>{t("settings.connection.profile")}</span>
          <Select
            value={selectedProfile ?? ""}
            onChange={setSelectedProfile}
            options={profiles.map((p) => ({
              value: p,
              label: p + (p === activeProfile ? ` (${t("settings.connection.active")})` : ""),
            }))}
            className="flex-1 text-xs"
          />
          <button
            type="button"
            onClick={handleAddProfile}
            className="px-2 py-1 rounded text-xs font-medium"
            style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
            title={t("settings.connection.addProfile")}
          >+</button>
          <button
            type="button"
            onClick={handleRenameProfile}
            className="px-2 py-1 rounded text-xs"
            style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
            title={t("settings.connection.renameProfile")}
          >{t("common.rename")}</button>
          {profiles.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteProfile}
              className="px-2 py-1 rounded text-xs font-medium"
              style={{ background: "var(--bg-tertiary)", color: "var(--danger)" }}
              title={t("settings.connection.deleteProfile")}
            >&times;</button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-xs" style={{ color: "var(--text-secondary)" }}>{t("settings.connection.connType")}</label>
        <Select
          value={form.connType}
          onChange={form.setConnType}
          options={[
            ...(!form.connType ? [{ value: "", label: t("settings.connection.selectType") }] : []),
            ...CONNECTION_TYPES.map((type) => ({ value: type, label: t(`settings.connection.${type}`) })),
          ]}
          className="text-sm"
        />
      </div>

      <ConnectionFields form={form} />

      {error && (
        <div className="text-xs" style={{ color: "var(--danger)" }}>{error}</div>
      )}

      {form.connType && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleSave}
            className="px-4 py-1.5 rounded text-xs font-medium disabled:opacity-40"
            style={{ background: "var(--bg-tertiary)", color: saved ? "var(--success, #4ade80)" : "var(--text-primary)" }}
          >
            {saved ? t("common.saved") : t("common.save")}
          </button>
          {isConnected && selectedProfile === activeProfile ? (
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                try {
                  await api.disconnect();
                  onDisconnected();
                  setActiveProfile(null);
                } catch (err) {
                  setError(String(err));
                } finally {
                  setLoading(false);
                }
              }}
              className="px-4 py-1.5 rounded text-xs font-medium disabled:opacity-40"
              style={{ background: "var(--bg-tertiary)", color: "var(--danger)" }}
            >
              {t("settings.connection.disconnect")}
            </button>
          ) : (
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded text-xs font-medium disabled:opacity-40"
              style={{ background: "var(--accent-dim)", color: "white" }}
            >
              {loading ? t("settings.connection.connecting") : t("settings.connection.connect")}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
