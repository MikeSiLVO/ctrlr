import { useState } from "react";
import type { ConnectionSettings } from "../api";

/** Connection types a profile can use, most common first. */
export const CONNECTION_TYPES = ["ssh", "tcp", "xmlrpc", "http", "unix"] as const;

/** Parse a typed port, the default when blank, 0 or not a number, held within 1-65535. */
function parsePort(raw: string, fallback: number): number {
  const n = Math.trunc(Number(raw)) || 0;
  return n ? Math.min(65535, Math.max(1, n)) : fallback;
}

/** Use the connection form's values for every type, built into or loaded from profile settings. */
export function useConnectionForm() {
  // empty connType means choose a type, for a new profile or first install
  const [connType, setConnType] = useState("");
  const [sshHost, setSshHost] = useState("");
  const [sshPort, setSshPort] = useState("22");
  const [sshUser, setSshUser] = useState("");
  const [sshPassword, setSshPassword] = useState("");
  const [remoteSocket, setRemoteSocket] = useState("");
  const [host, setHost] = useState("localhost");
  const [port, setPort] = useState("5000");
  const [url, setUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [socket, setSocket] = useState("");

  /** Reset every field to its default, with no type chosen. */
  function reset() {
    setConnType("");
    setSshHost("");
    setSshPort("22");
    setSshUser("");
    setSshPassword("");
    setRemoteSocket("");
    setHost("localhost");
    setPort("5000");
    setUrl("");
    setUsername("");
    setPassword("");
    setSocket("");
  }

  /** Load a saved profile's settings into the fields, or reset them when there are none. */
  function load(settings: ConnectionSettings | null) {
    if (!settings) { reset(); return; }
    setConnType(settings.conn_type);
    setSshHost(settings.ssh_host ?? "");
    setSshPort(settings.ssh_port ? String(settings.ssh_port) : "22");
    setSshUser(settings.ssh_user ?? "");
    setSshPassword(settings.ssh_password ?? "");
    setRemoteSocket(settings.remote_socket ?? "");
    setHost(settings.host ?? "localhost");
    setPort(settings.port ? String(settings.port) : "5000");
    setUrl(settings.url ?? "");
    setUsername(settings.username ?? "");
    setPassword(settings.password ?? "");
    setSocket(settings.socket ?? "");
  }

  /** Build a profile's settings to save from the fields of the chosen type. */
  function build(profile: string | null): ConnectionSettings {
    const settings: ConnectionSettings = { profile: profile ?? undefined, conn_type: connType };
    if (connType === "ssh") {
      settings.ssh_host = sshHost;
      const parsedSshPort = parsePort(sshPort, 22);
      if (parsedSshPort !== 22) settings.ssh_port = parsedSshPort;
      settings.ssh_user = sshUser || undefined;
      settings.ssh_password = sshPassword || undefined;
      settings.remote_socket = remoteSocket;
    } else if (connType === "tcp") {
      settings.host = host;
      settings.port = parsePort(port, 5000);
    } else if (connType === "http" || connType === "xmlrpc") {
      settings.url = url;
      if (username) settings.username = username;
      if (password) settings.password = password;
    } else if (connType === "unix") {
      settings.socket = socket;
    }
    return settings;
  }

  return {
    connType, setConnType, sshHost, setSshHost, sshPort, setSshPort, sshUser, setSshUser,
    sshPassword, setSshPassword, remoteSocket, setRemoteSocket, host, setHost, port, setPort,
    url, setUrl, username, setUsername, password, setPassword, socket, setSocket,
    reset, load, build,
  };
}

/** The connection form's values and actions, as useConnectionForm returns them. */
export type ConnectionForm = ReturnType<typeof useConnectionForm>;
