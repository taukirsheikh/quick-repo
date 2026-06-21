import { getPreferenceValues } from "@raycast/api";
import { homedir } from "os";
import { IDESlot, Preferences } from "./types";

const prefs = getPreferenceValues<Preferences>();

export const preferences = prefs;

export function expandHome(p: string): string {
  if (p.startsWith("~/")) return `${homedir()}${p.slice(1)}`;
  if (p === "~") return homedir();
  return p;
}

export function getScanDirs(): string[] {
  return (prefs.scanPath || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map(expandHome);
}

export function getMaxDepth(): number {
  const n = parseInt(prefs.maxDepth || "3", 10);
  return Number.isFinite(n) && n > 0 ? n : 3;
}

export function getIDESlots(): IDESlot[] {
  const slots: IDESlot[] = [];
  if (prefs.primaryIde) slots.push({ app: prefs.primaryIde });
  if (prefs.secondaryIde) slots.push({ app: prefs.secondaryIde, shortcut: { modifiers: ["cmd"], key: "enter" } });
  if (prefs.tertiaryIde)
    slots.push({ app: prefs.tertiaryIde, shortcut: { modifiers: ["cmd", "shift"], key: "enter" } });
  if (prefs.quaternaryIde) slots.push({ app: prefs.quaternaryIde, shortcut: { modifiers: ["opt"], key: "enter" } });
  return slots;
}

export const terminalApp = prefs.terminalApp;
