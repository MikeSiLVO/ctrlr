import { useTranslation } from "react-i18next";
import type { ConnectionForm } from "../../hooks/useConnectionForm";
import { Input } from "../ui";

/** The connection form's fields for its chosen type, nothing before a type is chosen. */
export function ConnectionFields({ form }: { form: ConnectionForm }) {
  const { t } = useTranslation();

  if (form.connType === "ssh") {
    return (
      <>
        <div className="flex gap-3">
          <div className="flex-1">
            <Input label={t("settings.connection.host")} value={form.sshHost} onChange={form.setSshHost} placeholder="seedbox.example.com" />
          </div>
          <div className="w-20">
            <Input label={t("settings.connection.sshPort")} value={form.sshPort} onChange={form.setSshPort} placeholder="22" />
          </div>
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <Input label={t("settings.connection.username")} value={form.sshUser} onChange={form.setSshUser} placeholder="user" />
          </div>
          <div className="flex-1">
            <Input label={t("settings.connection.password")} value={form.sshPassword} onChange={form.setSshPassword} type="password" />
          </div>
        </div>
        <Input label={t("settings.connection.remoteSocket")} value={form.remoteSocket} onChange={form.setRemoteSocket} placeholder="/home/user/.config/rtorrent/socket" />
      </>
    );
  }

  if (form.connType === "tcp") {
    return (
      <div className="flex gap-3">
        <div className="flex-1">
          <Input label={t("settings.connection.host")} value={form.host} onChange={form.setHost} placeholder="localhost" />
        </div>
        <div className="w-28">
          <Input label={t("settings.connection.port")} value={form.port} onChange={form.setPort} placeholder="5000" />
        </div>
      </div>
    );
  }

  if (form.connType === "xmlrpc" || form.connType === "http") {
    const placeholder = form.connType === "xmlrpc"
      ? "https://server.example.com/xmlrpc"
      : "https://rtorrent.example.com/RPC2";
    return (
      <>
        <Input label={t("settings.connection.url")} value={form.url} onChange={form.setUrl} placeholder={placeholder} />
        <div className="flex gap-3">
          <div className="flex-1">
            <Input label={t("settings.connection.usernameOptional")} value={form.username} onChange={form.setUsername} />
          </div>
          <div className="flex-1">
            <Input label={t("settings.connection.passwordOptional")} value={form.password} onChange={form.setPassword} type="password" />
          </div>
        </div>
      </>
    );
  }

  if (form.connType === "unix") {
    return (
      <Input label={t("settings.connection.socketPath")} value={form.socket} onChange={form.setSocket} placeholder="/home/user/.config/rtorrent/socket" />
    );
  }

  return null;
}
