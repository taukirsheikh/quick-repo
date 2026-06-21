# Quick Repo

A Raycast extension that finds **every project you've recently opened in your IDE** plus **every git repo on disk** — and opens any of them in the editor of your choice.

Built for developers who juggle multiple editors (Cursor, VS Code, Windsurf, Antigravity, Trae…) and want one keyboard shortcut to find a project no matter which tool last touched it.

![hero](assets/extension-icon.png)

## What it does

- **Reads recents from your configured IDEs.** Whichever editors you pick in the "Open with" slots, Search Repo pulls their recently-opened folders, workspaces, files and remote SSH entries — directly from each IDE's `state.vscdb` (the SQLite database every VS Code fork uses).
- **Scans your dev folders for git repos.** A configurable list of root directories is walked up to a configurable depth; anything containing `.git` is surfaced. `.code-workspace` files are picked up too.
- **Sorts by *real* recency.** Order is driven by macOS Spotlight's `kMDItemLastUsedDate` (Launch Services updates this whenever any app opens an item) — IDE-independent, so a project you opened today in Windsurf ranks ahead of one you opened a month ago in Cursor.
- **Opens in any of up to 4 IDEs.** Each appPicker slot becomes an action: Enter for primary, ⌘↵ / ⌘⇧↵ / ⌥↵ for the others. Plus Open in Terminal, Show in Finder, Copy Path, Pin/Unpin.

## Supported IDEs

Recents are read for these IDEs (matched by macOS bundle ID, with display-name fallback):

| IDE | Bundle ID | State DB |
| --- | --- | --- |
| Cursor | `com.todesktop.230313mzl4w4u92` | `~/Library/Application Support/Cursor/User/globalStorage/state.vscdb` |
| VS Code | `com.microsoft.VSCode` | `~/Library/Application Support/Code/User/globalStorage/state.vscdb` |
| VS Code Insiders | `com.microsoft.VSCodeInsiders` | `~/Library/Application Support/Code - Insiders/User/globalStorage/state.vscdb` |
| Windsurf | `com.exafunction.windsurf` | `~/Library/Application Support/Windsurf/User/globalStorage/state.vscdb` |
| Antigravity | `com.google.antigravity` | `~/Library/Application Support/Antigravity/User/globalStorage/state.vscdb` |
| Trae | `com.bytedance.trae` | `~/Library/Application Support/Trae/User/globalStorage/state.vscdb` |

Picking an IDE *outside* this list still works — you just won't get its recents. Opening still goes through macOS Launch Services, so any app can be used as a target.

To add a new VS Code fork: drop one entry into [`src/sources/paths.ts`](src/sources/paths.ts).

## Install (local development)

```bash
git clone https://github.com/taukirsheikh/search-repo.git
cd search-repo
npm install
npm run dev
```

`npm run dev` registers the extension into Raycast in development mode and watches for changes.

## Configuration

All preferences are exposed through Raycast's command settings UI.

| Preference | Type | Default | Purpose |
| --- | --- | --- | --- |
| Path to scan for Git Repos | textfield | `/Applications/dev,~/dev,~/code` | Comma-separated root directories. `~` is expanded. |
| Max scan depth | dropdown | `3` | Directory levels descended before giving up. The scan stops at any `.git` it finds. |
| Include submodules | checkbox | off | If on, scan continues *past* a `.git` directory to surface nested repos. |
| Search by | dropdown | Name | What the search bar matches against: Name / Path / Name & Path. |
| Open with (required) | appPicker | Cursor | Primary IDE — bound to **Enter**. |
| Second IDE | appPicker | – | Bound to **⌘↵**. |
| Third IDE | appPicker | – | Bound to **⌘⇧↵**. |
| Fourth IDE | appPicker | – | Bound to **⌥↵**. |
| Terminal app | appPicker | Terminal | Used by Open in Terminal (**⌘⇧T**). |

## Actions

| Action | Shortcut |
| --- | --- |
| Open in *N*th IDE | ↵ / ⌘↵ / ⌘⇧↵ / ⌥↵ |
| Show in Finder | ⌘⇧F |
| Open With… (native macOS picker) | ⌘⇧O |
| Open in Terminal | ⌘⇧T |
| Copy Path | ⌘⇧. |
| Copy Name | ⌘. |
| Pin / Unpin | ⌘⇧P |
| Unpin All | ⌃⇧X |

## How recency works

1. Every project from the configured IDE recents plus every scanned repo is collected and deduped by absolute path.
2. macOS Spotlight is queried in one shot: `mdls -name kMDItemLastUsedDate <path1> <path2> …`.
3. Whatever Spotlight returns is the project's `lastOpenedAt`.
4. Fallbacks for items Spotlight has no record of:
   - **Scanned repos** → `mtime` of `.git/HEAD` (updates on every commit/checkout), then directory mtime.
   - **`.code-workspace` files** → file mtime.
   - **IDE recents** → preserved MRU order from the source IDE (used only as a tiebreaker behind any real timestamp).

This is why opening a project in *any* editor that uses Launch Services (basically every macOS app) bumps it to the top — no per-IDE special-casing needed.

## Architecture

```
src/
  search.tsx              # main view command — collects sources, enriches with Spotlight, renders
  types.ts                # Project, IDESlot, Preferences, FilterValue
  preferences.ts          # parse prefs + IDE slots + scan dirs + max depth
  sources/
    paths.ts              # registry of known VS Code-fork IDEs → state.vscdb + bundle IDs
    vscodeLike.ts         # shared useSQL reader for every VS Code fork
    scan.ts               # recursive filesystem walk for .git repos and .code-workspace files
  utils/
    openInIDE.ts          # open project path / remote URI in a given macOS Application
    lastUsed.ts           # batch mdls(kMDItemLastUsedDate) → Map<path, epoch>
    pinned.ts             # pinned-ids state via @raycast/utils useCachedState
```

Notable design decisions:

- **One source of truth for IDE-ness.** The same appPicker value drives both "where to read recents from" and "what to open with". No separate source-enable checkboxes.
- **No Raycast frecency.** The extension renders with `filtering={false}` and a manual fuzzy matcher (`fuzzyMatch` in `search.tsx`). Raycast's built-in filter+frecency would otherwise re-rank items by your click history and silently override the recency sort.
- **Hooks stay stable.** `useVscodeLikeRecents` is called four times — once per slot — even when the slot is empty. The hook short-circuits internally for missing DBs.

## Adding an IDE

1. Find the macOS bundle ID:
   ```bash
   /usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" /Applications/<App>.app/Contents/Info.plist
   ```
2. Find its `state.vscdb`:
   ```bash
   find ~/Library/Application\ Support -name state.vscdb 2>/dev/null
   ```
3. Add an entry to the `REGISTRY` array in [`src/sources/paths.ts`](src/sources/paths.ts).

## Limitations

- **macOS only.** Spotlight metadata, `state.vscdb` paths, and the `mdls` CLI are all macOS-specific. Windows/Linux support would need different data sources and is out of scope.
- **Recents source assumes VS Code-fork schema.** JetBrains, Sublime, Zed, Xcode, Nova etc. don't expose a compatible SQLite — Search Repo still opens *into* them via the appPicker, but won't read their recents.
- **Spotlight must be enabled.** If you've disabled Spotlight indexing on a volume, items there will fall back to mtime ordering.

## Contributing

PRs welcome — particularly:

- Additional IDE registry entries.
- Smarter MRU detection for non-VS Code-fork editors (e.g. JetBrains `recentProjects.xml`).
- Optional Linux / Windows backends behind the same `Project` type.

## License

[MIT](LICENSE)
