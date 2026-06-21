import { Action, ActionPanel, Icon, List, open, showToast, Toast } from "@raycast/api";
import { useEffect, useMemo, useState } from "react";
import { getLastUsedDates } from "./utils/lastUsed";
import tildify from "tildify";
import { dirname } from "path";
import { FilterValue, Project } from "./types";
import { getIDESlots, getMaxDepth, getScanDirs, preferences, terminalApp } from "./preferences";
import { resolveIDE } from "./sources/paths";
import { useVscodeLikeRecents } from "./sources/vscodeLike";
import { useScannedRepos } from "./sources/scan";
import { openInIDE } from "./utils/openInIDE";
import { usePinned } from "./utils/pinned";

const SOURCE_LABEL: Record<string, string> = {
  cursor: "Cursor",
  vscode: "VS Code",
  "vscode-insiders": "VS Code Insiders",
  windsurf: "Windsurf",
  antigravity: "Antigravity",
  trae: "Trae",
  scan: "Scanned",
};

function fuzzyMatch(text: string, query: string): boolean {
  if (!query) return true;
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  let ti = 0;
  for (const c of q) {
    const idx = t.indexOf(c, ti);
    if (idx === -1) return false;
    ti = idx + 1;
  }
  return true;
}

export default function SearchCommand() {
  const [filter, setFilter] = useState<FilterValue>("all");
  const [searchText, setSearchText] = useState("");

  // Recents come ONLY from the IDEs the user configured in preferences (the appPicker
  // slots). Each slot is mapped to its state.vscdb via the registry; unknown apps simply
  // contribute no recents. Four fixed hook calls keep hook order stable across renders.
  const slots = [
    preferences.primaryIde,
    preferences.secondaryIde,
    preferences.tertiaryIde,
    preferences.quaternaryIde,
  ];
  const ideResults = slots.map((app) => {
    const desc = resolveIDE(app);
    // The id passed when desc is null is never read — enabled=false short-circuits the hook
    // before the source field is used.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useVscodeLikeRecents(desc?.dbPath ?? "", desc?.id ?? "cursor", Boolean(desc));
  });

  const scanDirs = useMemo(() => getScanDirs(), []);
  const maxDepth = useMemo(() => getMaxDepth(), []);
  const scan = useScannedRepos(scanDirs, maxDepth, preferences.includeSubmodules);

  const ides = useMemo(() => getIDESlots(), []);
  const { pinnedIds, pin, unpin, unpinAll } = usePinned();

  const isLoading = scan.isLoading || ideResults.some((r) => r.isLoading);

  // Spotlight enrichment: IDE-independent kMDItemLastUsedDate per local path.
  // Keyed by id (path) since paths are stable.
  const [spotlight, setSpotlight] = useState<Map<string, number>>(new Map());

  // Dedupe across sources. NOTE: `useMemo`'s dep array elements can still change reference
  // even when the underlying SQL data is identical (Raycast may re-create result objects
  // across renders), so we treat `deduped` as cheap to recompute and instead key downstream
  // effects on a *primitive* content hash (`dedupedKey`) — that's what actually prevents
  // the Spotlight effect from re-firing each render.
  const idePaths = ideResults.flatMap((r) => r.projects);
  const all = [...idePaths, ...scan.projects];
  const byId = new Map<string, Project>();
  for (const p of all) {
    if (!byId.has(p.id)) byId.set(p.id, p);
  }
  const deduped = [...byId.values()];
  const dedupedKey = deduped.map((p) => p.id).join("|");

  // Batch-query Spotlight when the set of paths actually changes.
  useEffect(() => {
    let cancelled = false;
    const localPaths = deduped.filter((p) => p.kind !== "remote").map((p) => p.path);
    if (localPaths.length === 0) {
      setSpotlight((prev) => (prev.size === 0 ? prev : new Map()));
      return;
    }
    getLastUsedDates(localPaths).then((m) => {
      if (!cancelled) setSpotlight(m);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dedupedKey]);

  // Final merged + sorted list: Spotlight when present, otherwise whatever the source set
  // (scan source already populated lastOpenedAt with .git/HEAD mtime; vscode-like sources
  // populated a negative MRU ordinal that ranks behind any Spotlight epoch).
  const merged = useMemo(() => {
    const enriched = deduped.map((p) => {
      const s = spotlight.get(p.path);
      return s ? { ...p, lastOpenedAt: s } : p;
    });
    return enriched.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dedupedKey, spotlight]);

  const filtered = useMemo(() => {
    const byKind = filter === "all" ? merged : merged.filter((p) => p.kind === filter);
    if (!searchText) return byKind;
    const mode = preferences.searchBy || "name";
    return byKind.filter((p) => {
      if (mode === "name") return fuzzyMatch(p.name, searchText);
      if (mode === "path") return fuzzyMatch(p.path, searchText);
      return fuzzyMatch(p.name, searchText) || fuzzyMatch(p.path, searchText);
    });
  }, [merged, filter, searchText]);

  const pinned = useMemo(
    () => pinnedIds.map((id) => filtered.find((p) => p.id === id)).filter((p): p is Project => Boolean(p)),
    [pinnedIds, filtered],
  );
  const unpinned = useMemo(() => filtered.filter((p) => !pinnedIds.includes(p.id)), [filtered, pinnedIds]);

  return (
    <List
      isLoading={isLoading}
      filtering={false}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder="Search projects, repos, workspaces…"
      searchBarAccessory={
        <List.Dropdown tooltip="Filter by type" defaultValue="all" onChange={(v) => setFilter(v as FilterValue)}>
          <List.Dropdown.Item title="All" value="all" />
          <List.Dropdown.Item title="Folders / Repos" value="folder" />
          <List.Dropdown.Item title="Workspaces" value="workspace" />
          <List.Dropdown.Item title="Files" value="file" />
          <List.Dropdown.Item title="Remote" value="remote" />
        </List.Dropdown>
      }
    >
      {pinned.length > 0 && (
        <List.Section title="Pinned">
          {pinned.map((p) => (
            <ProjectItem
              key={`pin-${p.id}`}
              project={p}
              ides={ides}
              pinned
              onPin={pin}
              onUnpin={unpin}
              onUnpinAll={unpinAll}
            />
          ))}
        </List.Section>
      )}
      <List.Section title="Recent" subtitle={`${unpinned.length}`}>
        {unpinned.map((p) => (
          <ProjectItem
            key={p.id}
            project={p}
            ides={ides}
            pinned={false}
            onPin={pin}
            onUnpin={unpin}
            onUnpinAll={unpinAll}
          />
        ))}
      </List.Section>
    </List>
  );
}

function ProjectItem(props: {
  project: Project;
  ides: ReturnType<typeof getIDESlots>;
  pinned: boolean;
  onPin: (p: Project) => void;
  onUnpin: (p: Project) => void;
  onUnpinAll: () => void;
}) {
  const { project, ides } = props;
  const isRemote = project.kind === "remote";
  const pretty = isRemote ? project.path : tildify(project.path);
  const subtitle = isRemote ? project.remoteLabel || "remote" : tildify(dirname(project.path));
  const icon = isRemote ? Icon.Globe : { fileIcon: project.path };

  return (
    <List.Item
      title={project.name}
      subtitle={subtitle}
      icon={icon}
      accessories={[
        { tag: { value: SOURCE_LABEL[project.source] ?? project.source } },
        { tag: { value: project.kind } },
      ]}
      actions={
        <ActionPanel>
          <ActionPanel.Section>
            {ides.map((slot) => (
              <Action
                key={slot.app.bundleId || slot.app.path || slot.app.name}
                title={`Open in ${slot.app.name}`}
                icon={{ fileIcon: slot.app.path }}
                shortcut={slot.shortcut}
                onAction={() => openInIDE(project, slot.app)}
              />
            ))}
            {!isRemote && <Action.ShowInFinder path={project.path} />}
            {!isRemote && <Action.OpenWith path={project.path} shortcut={{ modifiers: ["cmd", "shift"], key: "o" }} />}
            {!isRemote && terminalApp && (
              <Action
                title={`Open in ${terminalApp.name}`}
                icon={{ fileIcon: terminalApp.path }}
                shortcut={{ modifiers: ["cmd", "shift"], key: "t" }}
                onAction={() =>
                  open(project.path, terminalApp).catch((err) =>
                    showToast({
                      style: Toast.Style.Failure,
                      title: `Failed to open in ${terminalApp?.name}`,
                      message: err instanceof Error ? err.message : String(err),
                    }),
                  )
                }
              />
            )}
          </ActionPanel.Section>
          <ActionPanel.Section>
            <Action.CopyToClipboard
              title="Copy Path"
              content={pretty}
              shortcut={{ modifiers: ["cmd", "shift"], key: "." }}
            />
            <Action.CopyToClipboard
              title="Copy Name"
              content={project.name}
              shortcut={{ modifiers: ["cmd"], key: "." }}
            />
          </ActionPanel.Section>
          <ActionPanel.Section>
            {props.pinned ? (
              <Action
                title="Unpin"
                icon={Icon.PinDisabled}
                shortcut={{ modifiers: ["cmd", "shift"], key: "p" }}
                onAction={() => props.onUnpin(project)}
              />
            ) : (
              <Action
                title="Pin"
                icon={Icon.Pin}
                shortcut={{ modifiers: ["cmd", "shift"], key: "p" }}
                onAction={() => props.onPin(project)}
              />
            )}
            <Action
              title="Unpin All"
              icon={Icon.PinDisabled}
              style={Action.Style.Destructive}
              shortcut={{ modifiers: ["ctrl", "shift"], key: "x" }}
              onAction={props.onUnpinAll}
            />
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}
