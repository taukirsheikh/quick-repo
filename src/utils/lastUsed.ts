import { execFile } from "child_process";
import { promisify } from "util";

const execFileP = promisify(execFile);

// Query macOS Launch Services for kMDItemLastUsedDate — set by ANY app that opens an item
// via the standard `open` / NSWorkspace flow (Finder, IDEs, Raycast itself).
// One `mdls` invocation can take many paths, so the whole batch is a single subprocess.
//
// mdls output format (per path, with multiple paths it prefixes each block with the path):
//   /Applications/dev/portpro -------------
//   kMDItemLastUsedDate            = 2025-11-04 09:12:43 +0000
//   /Applications/dev/sme -------------
//   kMDItemLastUsedDate            = (null)
export async function getLastUsedDates(paths: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (paths.length === 0) return out;

  // `mdls -name k -name k path1 path2` works, but argv has limits — chunk to be safe.
  const CHUNK = 200;
  for (let i = 0; i < paths.length; i += CHUNK) {
    const slice = paths.slice(i, i + CHUNK);
    try {
      const { stdout } = await execFileP("mdls", ["-name", "kMDItemLastUsedDate", ...slice], {
        maxBuffer: 8 * 1024 * 1024,
      });
      parseInto(stdout, slice, out);
    } catch {
      // mdls missing or Spotlight disabled — skip silently; caller falls back to mtime.
    }
  }
  return out;
}

function parseInto(stdout: string, paths: string[], out: Map<string, number>): void {
  // mdls multi-path output blocks each path with a "<path> -------------" header line.
  // Pre-split by the header pattern, but as a fallback assume one-line-per-path order.
  const lines = stdout.split("\n");
  let pathIdx = 0;
  for (const line of lines) {
    // Header line for the next path
    const header = paths[pathIdx] && line.startsWith(paths[pathIdx]);
    if (header) {
      // nothing to do; the value line follows
      continue;
    }
    const m = line.match(/kMDItemLastUsedDate\s*=\s*(.+)/);
    if (!m) continue;
    const val = m[1].trim();
    if (val === "(null)") {
      pathIdx++;
      continue;
    }
    const t = Date.parse(val);
    if (Number.isFinite(t)) out.set(paths[pathIdx], t);
    pathIdx++;
  }
}
