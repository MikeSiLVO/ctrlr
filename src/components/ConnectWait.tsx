import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { listen } from "@tauri-apps/api/event";
import type { ConnectStage } from "../api";
import { ConnectFrame, useEscapeClose } from "./ui";

/** Props for the connect card's wait. */
interface ConnectWaitProps {
  text: string;
  onCancel?: () => void;
  /** A connect is running: show its step, starting from reaching the server. */
  steps?: boolean;
}

/** Connect card with a spinner, what it waits on and how long; Cancel shows when it can stop. */
export function ConnectWait({ text, onCancel, steps = false }: ConnectWaitProps) {
  const { t } = useTranslation();
  // the connect reports reaching before this mounts and listens
  const [stage, setStage] = useState<ConnectStage | null>(steps ? "reaching" : null);
  const [seconds, setSeconds] = useState(0);
  // keeps the main view's shortcuts off the old server's selection
  useEscapeClose(() => {}, true, false);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    if (!steps) return () => clearInterval(id);
    const unlisten = listen<ConnectStage>("connect-stage", (event) => setStage(event.payload));
    return () => {
      clearInterval(id);
      unlisten.then((f) => f());
    };
  }, [steps]);

  // a server answers in well under a second, past a few the port is likely blocked
  const noAnswer = stage === "reaching" && seconds >= 5;
  const detail = [
    stage && t(noAnswer ? "connect.noAnswer" : `connect.stage.${stage}`),
    seconds >= 3 && t("connect.elapsed", { seconds }),
  ].filter(Boolean).join(" · ");

  return (
    <ConnectFrame>
      <div className="flex flex-col items-center gap-4 py-6">
        <div
          className="w-6 h-6 rounded-full border-2 animate-spin"
          style={{ borderColor: "var(--border)", borderTopColor: "var(--accent)" }}
        />
        <div className="flex flex-col items-center gap-1">
          <span className="text-sm" style={{ color: "var(--text-primary)" }}>{text}</span>
          <span
            className="text-xs min-h-4"
            style={{ color: noAnswer ? "var(--warning)" : "var(--text-secondary)" }}
          >
            {detail}
          </span>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded text-xs"
            style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
          >
            {t("common.cancel")}
          </button>
        )}
      </div>
    </ConnectFrame>
  );
}
