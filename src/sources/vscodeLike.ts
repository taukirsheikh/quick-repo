import { useSQL } from "@raycast/utils";
import { useMemo } from "react";
import { existsSync } from "fs";
import { fileURLToPath } from "url";
import { basename } from "path";
import { Project, SourceId } from "../types";

// All VS Code forks (Cursor, VS Code, Insiders, Windsurf) persist recents under the same key
// in the same SQLite ItemTable schema: `state.vscdb` → key `history.recentlyOpenedPathsList`.
const RECENT_QUERY =
  "SELECT json_extract(value, '$.entries') as entries FROM ItemTable WHERE key = 'history.recentlyOpenedPathsList'";

type RawFolderEntry = { folderUri: string; remoteAuthority?: string; label?: string };
type RawFileEntry = { fileUri: string };
type RawWorkspaceEntry = { workspace: { configPath: string }; remoteAuthority?: string; label?: string };
type RawEntry = RawFolderEntry | RawFileEntry | RawWorkspaceEntry;

type Row = { entries: string };

// Stable empty array shared by every "disabled" call so downstream useMemo deps stay equal.
const EMPTY: Project[] = [];

export function useVscodeLikeRecents(dbPath: string, source: SourceId, enabled: boolean) {
  // useSQL throws if the DB file is missing — even with execute:false. Path and existence
  // are stable for the session, so a guarded early-return keeps hook order consistent.
  if (!enabled || !existsSync(dbPath)) {
    return { projects: EMPTY, isLoading: false };
  }

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { data, isLoading } = useSQL<Row>(dbPath, RECENT_QUERY);

  // Memoize on `data` — without this, every render rebuilds a new array reference, which
  // cascades into downstream useMemo / useEffect dep changes and Raycast's render-loop
  // guard kills the extension.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const projects = useMemo<Project[]>(() => {
    const raw = data && data[0]?.entries;
    if (!raw) return [];
    let parsed: RawEntry[] = [];
    try {
      parsed = JSON.parse(raw) as RawEntry[];
    } catch {
      return [];
    }
    // VS Code stores recents newest-first. Real recency is enriched in search.tsx via
    // Spotlight; we just keep MRU position as a negative ordinal so it ranks behind any
    // real Spotlight epoch but still orders correctly within a source.
    const out: Project[] = [];
    parsed.forEach((entry, idx) => {
      const p = mapEntry(entry, source);
      if (p) {
        p.lastOpenedAt = -idx;
        out.push(p);
      }
    });
    return out;
  }, [data, source]);

  return { projects, isLoading };
}

function mapEntry(entry: RawEntry, source: SourceId): Project | null {
  // Remote folder
  if ("folderUri" in entry && entry.remoteAuthority) {
    return {
      id: entry.folderUri,
      name: decodeURIComponent(basename(entry.folderUri)),
      path: entry.folderUri,
      kind: "remote",
      source,
      remoteUri: entry.folderUri,
      remoteLabel: entry.label || entry.remoteAuthority,
      lastOpenedAt: 0,
    };
  }
  // Remote workspace
  if ("workspace" in entry && entry.remoteAuthority) {
    return {
      id: entry.workspace.configPath,
      name: decodeURIComponent(basename(entry.workspace.configPath)),
      path: entry.workspace.configPath,
      kind: "remote",
      source,
      remoteUri: entry.workspace.configPath,
      remoteLabel: entry.label || entry.remoteAuthority,
      lastOpenedAt: 0,
    };
  }
  // Local workspace (.code-workspace)
  if ("workspace" in entry) {
    const p = safePath(entry.workspace.configPath);
    if (!p) return null;
    return { id: p, name: basename(p), path: p, kind: "workspace", source, lastOpenedAt: 0 };
  }
  // Local folder
  if ("folderUri" in entry) {
    const p = safePath(entry.folderUri);
    if (!p) return null;
    return { id: p, name: basename(p), path: p, kind: "folder", source, lastOpenedAt: 0 };
  }
  // Local file
  if ("fileUri" in entry) {
    const p = safePath(entry.fileUri);
    if (!p) return null;
    return { id: p, name: basename(p), path: p, kind: "file", source, lastOpenedAt: 0 };
  }
  return null;
}

function safePath(uri: string): string | null {
  try {
    const p = fileURLToPath(uri);
    return existsSync(p) ? p : null;
  } catch {
    return null;
  }
}
