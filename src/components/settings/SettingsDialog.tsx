import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ServerCapabilities } from "../../types";
import { SidebarTab, DialogShell } from "../ui";
import type { ThemeId } from "../../theme";
import { AboutTab } from "./AboutTab";
import { DebugTab } from "./DebugTab";
import { GeneralTab } from "./GeneralTab";
import { RatioTab } from "./RatioTab";
import { RemoteTab } from "./RemoteTab";
import { SchedulerTab } from "./SchedulerTab";

/** Tabs of the settings dialog. */
type Tab = "general" | "remote" | "ratio" | "scheduler" | "debug" | "about";

/** Props for the settings dialog: each preference and its setter. */
interface SettingsDialogProps {
  onClose: () => void;
  isConnected?: boolean;
  closeToTray: boolean;
  onCloseToTrayChange: (v: boolean) => void;
  pollInterval: number;
  onPollIntervalChange: (ms: number) => void;
  confirmRemove: boolean;
  onConfirmRemoveChange: (v: boolean) => void;
  checkUpdates: boolean;
  onCheckUpdatesChange: (v: boolean) => void;
  startMinimized: boolean;
  onStartMinimizedChange: (v: boolean) => void;
  autostart: boolean;
  onAutostartChange: (v: boolean) => void;
  notifyComplete: boolean;
  onNotifyCompleteChange: (v: boolean) => void;
  notifyRatio: boolean;
  onNotifyRatioChange: (v: boolean) => void;
  ratioTarget: number;
  onRatioTargetChange: (v: number) => void;
  showSpeedInTitle: boolean;
  onShowSpeedInTitleChange: (v: boolean) => void;
  showSearchBar: boolean;
  onShowSearchBarChange: (v: boolean) => void;
  showSidebar: boolean;
  onShowSidebarChange: (v: boolean) => void;
  defaultTrackers: string;
  onDefaultTrackersChange: (v: string) => void;
  diskProvider: string;
  onDiskProviderChange: (v: string) => void;
  diskQuotaGB: number;
  onDiskQuotaGBChange: (v: number) => void;
  theme: ThemeId;
  onThemeChange: (v: ThemeId) => void;
  capabilities?: ServerCapabilities | null;
}

/** Settings dialog: app and server tabs. */
export function SettingsDialog({
  onClose,
  isConnected: connected,
  closeToTray,
  onCloseToTrayChange,
  pollInterval,
  onPollIntervalChange,
  confirmRemove,
  onConfirmRemoveChange,
  checkUpdates,
  onCheckUpdatesChange,
  startMinimized,
  onStartMinimizedChange,
  autostart,
  onAutostartChange,
  notifyComplete,
  onNotifyCompleteChange,
  notifyRatio,
  onNotifyRatioChange,
  ratioTarget,
  onRatioTargetChange,
  showSpeedInTitle,
  onShowSpeedInTitleChange,
  showSearchBar,
  onShowSearchBarChange,
  showSidebar,
  onShowSidebarChange,
  defaultTrackers,
  onDefaultTrackersChange,
  diskProvider,
  onDiskProviderChange,
  diskQuotaGB,
  onDiskQuotaGBChange,
  theme,
  onThemeChange,
  capabilities,
}: SettingsDialogProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("general");

  return (
    <DialogShell
      onClose={onClose}
      title={t("settings.title")}
      bodyClassName="flex"
      // one size for every tab; resizing per tab moves the sidebar out from under the cursor
      size="panel"
    >
        <div
          className="flex flex-col gap-1 p-3 shrink-0 w-[130px]"
          style={{ borderRight: "1px solid var(--border)" }}
        >
          <SidebarTab label={t("settings.general")} active={tab === "general"} onClick={() => setTab("general")} />
          <SidebarTab label={t("settings.remote")} active={tab === "remote"} onClick={() => setTab("remote")} />
          <SidebarTab label={t("settings.ratio")} active={tab === "ratio"} onClick={() => setTab("ratio")} />
          <SidebarTab label={t("settings.scheduler")} active={tab === "scheduler"} onClick={() => setTab("scheduler")} />
          <SidebarTab label={t("settings.debug")} active={tab === "debug"} onClick={() => setTab("debug")} />
          <SidebarTab label={t("settings.about")} active={tab === "about"} onClick={() => setTab("about")} />
        </div>

        <div className="flex-1 p-4 overflow-auto min-h-0">
          {tab === "general" && (
            <GeneralTab
              closeToTray={closeToTray}
              onCloseToTrayChange={onCloseToTrayChange}
              startMinimized={startMinimized}
              onStartMinimizedChange={onStartMinimizedChange}
              autostart={autostart}
              onAutostartChange={onAutostartChange}
              pollInterval={pollInterval}
              onPollIntervalChange={onPollIntervalChange}
              confirmRemove={confirmRemove}
              onConfirmRemoveChange={onConfirmRemoveChange}
              checkUpdates={checkUpdates}
              onCheckUpdatesChange={onCheckUpdatesChange}
              notifyComplete={notifyComplete}
              onNotifyCompleteChange={onNotifyCompleteChange}
              notifyRatio={notifyRatio}
              onNotifyRatioChange={onNotifyRatioChange}
              ratioTarget={ratioTarget}
              onRatioTargetChange={onRatioTargetChange}
              showSpeedInTitle={showSpeedInTitle}
              onShowSpeedInTitleChange={onShowSpeedInTitleChange}
              showSearchBar={showSearchBar}
              onShowSearchBarChange={onShowSearchBarChange}
              showSidebar={showSidebar}
              onShowSidebarChange={onShowSidebarChange}
              defaultTrackers={defaultTrackers}
              onDefaultTrackersChange={onDefaultTrackersChange}
              diskProvider={diskProvider}
              onDiskProviderChange={onDiskProviderChange}
              diskQuotaGB={diskQuotaGB}
              onDiskQuotaGBChange={onDiskQuotaGBChange}
              theme={theme}
              onThemeChange={onThemeChange}
            />
          )}
          {tab === "remote" && (
            <RemoteTab isConnected={connected ?? false} />
          )}
          {tab === "ratio" && (
            <RatioTab isConnected={connected ?? false} capabilities={capabilities ?? null} />
          )}
          {tab === "scheduler" && (
            <SchedulerTab />
          )}
          {tab === "debug" && (
            <DebugTab capabilities={capabilities ?? null} />
          )}
          {tab === "about" && (
            <AboutTab isConnected={connected ?? false} />
          )}
        </div>
    </DialogShell>
  );
}
