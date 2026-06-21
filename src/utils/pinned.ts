import { useCachedState } from "@raycast/utils";
import { Project } from "../types";

export function usePinned() {
  const [pinnedIds, setPinnedIds] = useCachedState<string[]>("pinned-ids", []);

  const isPinned = (p: Project) => pinnedIds.includes(p.id);

  const pin = (p: Project) => setPinnedIds((prev) => (prev.includes(p.id) ? prev : [p.id, ...prev]));

  const unpin = (p: Project) => setPinnedIds((prev) => prev.filter((id) => id !== p.id));

  const unpinAll = () => setPinnedIds([]);

  return { pinnedIds, isPinned, pin, unpin, unpinAll };
}
