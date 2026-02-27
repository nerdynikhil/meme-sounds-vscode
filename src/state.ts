import type * as vscode from "vscode";
import type { CategoryName } from "./sounds";

const STATE_KEY = "memeSounds.enabledSounds";

const DISABLED_BY_DEFAULT = new Set([
  "random/spiderman.mp3",
  "random/dextermeme.mp3",
  "random/sadmeow.mp3",
]);

export function getEnabledMap(
  globalState: vscode.Memento,
): Record<string, boolean> {
  return globalState.get<Record<string, boolean>>(STATE_KEY) ?? {};
}

function setEnabledMap(
  globalState: vscode.Memento,
  map: Record<string, boolean>,
): Thenable<void> {
  return globalState.update(STATE_KEY, map);
}

export function isSoundEnabled(
  globalState: vscode.Memento,
  soundId: string,
  categoryDefaults: Record<CategoryName, boolean>,
): boolean {
  const map = getEnabledMap(globalState);
  if (soundId in map) return map[soundId];

  // Per-sound override
  if (DISABLED_BY_DEFAULT.has(soundId)) return false;

  // Fall back to category default
  const category = soundId.split("/")[0] as CategoryName;
  return categoryDefaults[category] ?? true;
}

export function setSoundEnabled(
  globalState: vscode.Memento,
  soundId: string,
  enabled: boolean,
): Thenable<void> {
  const map = getEnabledMap(globalState);
  map[soundId] = enabled;
  return setEnabledMap(globalState, map);
}

export function setCategoryEnabled(
  globalState: vscode.Memento,
  soundIds: string[],
  enabled: boolean,
): Thenable<void> {
  const map = getEnabledMap(globalState);
  for (const id of soundIds) {
    map[id] = enabled;
  }
  return setEnabledMap(globalState, map);
}
