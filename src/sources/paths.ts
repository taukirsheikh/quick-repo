import { Application } from "@raycast/api";
import { homedir } from "os";
import { SourceId } from "../types";

const SUPPORT = `${homedir()}/Library/Application Support`;

// Registry of every VS Code-fork IDE we recognise. The user's configured IDE (appPicker)
// is matched against this by bundle ID first, then by display name (case-insensitive).
// Add new IDEs here as they ship VS Code-fork state.vscdb files.
type IDEDescriptor = {
  id: SourceId;
  label: string;
  // Path to the IDE's globalStorage state.vscdb on macOS.
  dbPath: string;
  // Bundle IDs that should resolve to this IDE.
  bundleIds: string[];
  // Display names that should resolve to this IDE (case-insensitive, fallback only).
  names: string[];
};

const REGISTRY: IDEDescriptor[] = [
  {
    id: "cursor",
    label: "Cursor",
    dbPath: `${SUPPORT}/Cursor/User/globalStorage/state.vscdb`,
    bundleIds: ["com.todesktop.230313mzl4w4u92"],
    names: ["Cursor"],
  },
  {
    id: "vscode",
    label: "VS Code",
    dbPath: `${SUPPORT}/Code/User/globalStorage/state.vscdb`,
    bundleIds: ["com.microsoft.VSCode"],
    names: ["Visual Studio Code", "Code"],
  },
  {
    id: "vscode-insiders",
    label: "VS Code Insiders",
    dbPath: `${SUPPORT}/Code - Insiders/User/globalStorage/state.vscdb`,
    bundleIds: ["com.microsoft.VSCodeInsiders"],
    names: ["Visual Studio Code - Insiders"],
  },
  {
    id: "windsurf",
    label: "Windsurf",
    dbPath: `${SUPPORT}/Windsurf/User/globalStorage/state.vscdb`,
    bundleIds: ["com.exafunction.windsurf", "com.codeium.windsurf"],
    names: ["Windsurf"],
  },
  {
    id: "antigravity",
    label: "Antigravity",
    dbPath: `${SUPPORT}/Antigravity/User/globalStorage/state.vscdb`,
    bundleIds: ["com.google.antigravity"],
    names: ["Antigravity"],
  },
  {
    id: "trae",
    label: "Trae",
    dbPath: `${SUPPORT}/Trae/User/globalStorage/state.vscdb`,
    bundleIds: ["com.bytedance.trae"],
    names: ["Trae"],
  },
];

export function resolveIDE(app: Application | undefined): IDEDescriptor | null {
  if (!app) return null;
  const byBundle = app.bundleId && REGISTRY.find((d) => d.bundleIds.includes(app.bundleId!));
  if (byBundle) return byBundle;
  const name = app.name?.toLowerCase();
  const byName = name && REGISTRY.find((d) => d.names.some((n) => n.toLowerCase() === name));
  return byName || null;
}
