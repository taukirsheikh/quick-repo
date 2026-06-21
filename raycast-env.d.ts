/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** Path to scan for Git Repos - Comma-separated list of root directories. Use ~ for home. */
  "scanPath": string,
  /** Max scan depth - How many directory levels deep to scan for .git repos. */
  "maxDepth": "1" | "2" | "3" | "4" | "5" | "6" | "8" | "10",
  /** Scan options - If unchecked, scan stops descending once it finds a .git directory (treats the repo as a leaf). */
  "includeSubmodules": boolean,
  /** Search by - Which fields the Raycast fuzzy search matches against. */
  "searchBy": "name" | "path" | "both",
  /** Open with (required), shortcut: ↵ - Default IDE — bound to Enter. */
  "primaryIde"?: import("@raycast/api").Application,
  /** Second IDE, shortcut: ⌘↵ - Optional second IDE. */
  "secondaryIde"?: import("@raycast/api").Application,
  /** Third IDE, shortcut: ⌘⇧↵ - Optional third IDE. */
  "tertiaryIde"?: import("@raycast/api").Application,
  /** Fourth IDE, shortcut: ⌥↵ - Optional fourth IDE. */
  "quaternaryIde"?: import("@raycast/api").Application,
  /** Terminal app, shortcut: ⌘⇧T - Terminal app used by the Open in Terminal action. */
  "terminalApp"?: import("@raycast/api").Application
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `search` command */
  export type Search = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `search` command */
  export type Search = {}
}

