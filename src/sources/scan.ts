import { useEffect, useState } from "react";
import { promises as fs } from "fs";
import { join, basename } from "path";
import { Project } from "../types";

// Directories we never descend into — universal noise.
const SKIP = new Set([
  "node_modules",
  ".git",
  ".svn",
  ".hg",
  "Library",
  "Pods",
  ".gradle",
  ".idea",
  ".vscode",
  "dist",
  "build",
  "out",
  "target",
  ".next",
  ".nuxt",
  ".cache",
  ".venv",
  "venv",
  "__pycache__",
  ".pnpm",
  "vendor",
]);

export function useScannedRepos(dirs: string[], maxDepth: number, includeSubmodules: boolean) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      const out: Project[] = [];
      const seen = new Set<string>();
      for (const root of dirs) {
        await walk(root, 0, maxDepth, includeSubmodules, out, seen);
      }
      if (!cancelled) {
        setProjects(out);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dirs.join("|"), maxDepth, includeSubmodules]);

  return { projects, isLoading };
}

async function walk(
  dir: string,
  depth: number,
  maxDepth: number,
  includeSubmodules: boolean,
  out: Project[],
  seen: Set<string>,
): Promise<void> {
  if (depth > maxDepth) return;
  let entries: import("fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  // Surface any *.code-workspace files at this level.
  for (const e of entries) {
    if (!e.isFile()) continue;
    if (!e.name.endsWith(".code-workspace")) continue;
    const full = join(dir, e.name);
    if (seen.has(full)) continue;
    seen.add(full);
    const mtime = await safeMtime(full);
    out.push({ id: full, name: e.name, path: full, kind: "workspace", source: "scan", lastOpenedAt: mtime });
  }

  // Is THIS directory itself a git repo?
  const hasGit = entries.some((e) => e.name === ".git");
  if (hasGit) {
    if (!seen.has(dir)) {
      seen.add(dir);
      // .git/HEAD updates on every commit/checkout; falls back to dir mtime.
      const headMtime = await safeMtime(join(dir, ".git", "HEAD"));
      const mtime = headMtime || (await safeMtime(dir));
      out.push({ id: dir, name: basename(dir), path: dir, kind: "folder", source: "scan", lastOpenedAt: mtime });
    }
    // Stop descending unless the user wants nested submodules surfaced as separate entries.
    if (!includeSubmodules) return;
  }

  if (depth === maxDepth) return;

  for (const child of entries) {
    if (!child.isDirectory() && !child.isSymbolicLink()) continue;
    if (child.name.startsWith(".")) continue;
    if (SKIP.has(child.name)) continue;
    await walk(join(dir, child.name), depth + 1, maxDepth, includeSubmodules, out, seen);
  }
}

async function safeMtime(p: string): Promise<number> {
  try {
    const s = await fs.stat(p);
    return s.mtimeMs;
  } catch {
    return 0;
  }
}
