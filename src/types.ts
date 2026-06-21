import { Application } from "@raycast/api";

export type ProjectKind = "folder" | "workspace" | "file" | "remote";

export type Project = {
  id: string;
  name: string;
  path: string;
  kind: ProjectKind;
  source: SourceId;
  remoteUri?: string;
  remoteLabel?: string;
  // Higher = more recently used. Recents synthesize this from MRU index; scanner uses fs mtime.
  lastOpenedAt: number;
};

export type SourceId =
  | "cursor"
  | "vscode"
  | "vscode-insiders"
  | "windsurf"
  | "antigravity"
  | "trae"
  | "scan";

// Resolved IDE slot — what the appPicker returned, plus our shortcut binding.
export type IDESlot = {
  app: Application;
  // Raycast shortcut for this slot; the primary slot is the default Enter action and has no shortcut.
  shortcut?: { modifiers: ("cmd" | "shift" | "opt" | "ctrl")[]; key: "enter" };
};

export type SearchBy = "name" | "path" | "both";

export type Preferences = {
  scanPath: string;
  maxDepth: string;
  includeSubmodules: boolean;
  searchBy: SearchBy;
  primaryIde: Application;
  secondaryIde?: Application;
  tertiaryIde?: Application;
  quaternaryIde?: Application;
  terminalApp?: Application;
};

export const FILTER_VALUES = ["all", "folder", "workspace", "file", "remote"] as const;
export type FilterValue = (typeof FILTER_VALUES)[number];
