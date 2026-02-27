import * as fs from "fs";
import * as path from "path";
import * as cp from "child_process";
import type * as vscode from "vscode";
import { isSoundEnabled } from "./state";

export type CategoryName = "random" | "indian" | "nsfw";

export interface SoundEntry {
  id: string;
  displayName: string;
  filePath: string;
  category: CategoryName;
}

export interface SoundCategory {
  name: CategoryName;
  displayName: string;
  sounds: SoundEntry[];
  enabledByDefault: boolean;
}

export const CATEGORY_DEFAULTS: Record<CategoryName, boolean> = {
  random: true,
  indian: false,
  nsfw: false,
};

const CATEGORY_DISPLAY_NAMES: Record<CategoryName, string> = {
  random: "Random",
  indian: "Indian",
  nsfw: "NSFW",
};

const SUBDIRECTORY_CATEGORIES: CategoryName[] = ["indian", "nsfw"];

function readMp3Files(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".mp3"))
      .sort();
  } catch {
    return [];
  }
}

function buildCategory(
  name: CategoryName,
  dir: string,
): SoundCategory {
  const files = readMp3Files(dir);
  return {
    name,
    displayName: CATEGORY_DISPLAY_NAMES[name],
    enabledByDefault: CATEGORY_DEFAULTS[name],
    sounds: files.map((file) => ({
      id: `${name}/${file}`,
      displayName: file.replace(/\.mp3$/i, ""),
      filePath: path.join(dir, file),
      category: name,
    })),
  };
}

export function discoverSounds(soundsDir: string): SoundCategory[] {
  const categories: SoundCategory[] = [];

  // Root-level mp3s = "random"
  categories.push(buildCategory("random", soundsDir));

  // Subdirectory categories
  for (const name of SUBDIRECTORY_CATEGORIES) {
    const subDir = path.join(soundsDir, name);
    if (fs.existsSync(subDir)) {
      categories.push(buildCategory(name, subDir));
    }
  }

  return categories;
}

// --- Shuffle queue ---

let enabledSounds: SoundEntry[] = [];
let shuffledQueue: SoundEntry[] = [];

export function rebuildEnabledPool(
  categories: SoundCategory[],
  globalState: vscode.Memento,
): void {
  enabledSounds = categories
    .flatMap((cat) => cat.sounds)
    .filter((s) => isSoundEnabled(globalState, s.id, CATEGORY_DEFAULTS));
  shuffledQueue = [];
}

export function getNextSound(): SoundEntry | undefined {
  if (enabledSounds.length === 0) return undefined;

  if (shuffledQueue.length === 0) {
    shuffledQueue = [...enabledSounds];
    for (let i = shuffledQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledQueue[i], shuffledQueue[j]] = [
        shuffledQueue[j],
        shuffledQueue[i],
      ];
    }
  }

  return shuffledQueue.pop();
}

// --- Playback ---

export function playSound(filePath: string): void {
  const platform = process.platform;
  let cmd: string;

  if (platform === "darwin") {
    cmd = `afplay "${filePath}"`;
  } else if (platform === "linux") {
    cmd = `mpg123 -q "${filePath}" 2>/dev/null || aplay "${filePath}"`;
  } else if (platform === "win32") {
    const escaped = filePath.replace(/'/g, "''");
    cmd = `powershell -c "$p = New-Object System.Windows.Media.MediaPlayer; $p.Open('${escaped}'); $p.Play(); Start-Sleep 3"`;
  } else {
    return;
  }

  cp.exec(cmd, (err) => {
    if (err) console.error("[Meme Sounds] playback failed:", err.message);
  });
}

export function playRandomSound(): void {
  const sound = getNextSound();
  if (sound) playSound(sound.filePath);
}
