import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import * as cp from "child_process";

const IGNORED_EXIT_CODES = new Set([0, 130]);

const AGENT_TERMINAL_KEYWORDS = [
  "agent",
  "copilot",
  "claude",
  "task",
  "extension",
];

const IGNORED_COMMAND_PREFIXES = [
  "npm i",
  "npm install",
  "yarn install",
  "yarn add",
  "pnpm install",
  "pnpm add",
  "pip install",
  "brew",
];

let soundFiles: string[] = [];
let shuffledQueue: string[] = [];

function loadSoundFiles(soundsDir: string): string[] {
  try {
    return fs
      .readdirSync(soundsDir)
      .filter((file) => file.endsWith(".mp3"))
      .map((file) => path.join(soundsDir, file));
  } catch {
    return [];
  }
}

function getNextSound(): string | undefined {
  if (soundFiles.length === 0) return undefined;

  if (shuffledQueue.length === 0) {
    shuffledQueue = [...soundFiles];
    // Fisher-Yates shuffle
    for (let i = shuffledQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledQueue[i], shuffledQueue[j]] = [shuffledQueue[j], shuffledQueue[i]];
    }
  }

  return shuffledQueue.pop();
}

function playSound(filePath: string): void {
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

function isFailedExitCode(exitCode: number | undefined): boolean {
  return exitCode !== undefined && !IGNORED_EXIT_CODES.has(exitCode);
}

function isAgentTerminal(name: string): boolean {
  const lower = name.toLowerCase();
  return AGENT_TERMINAL_KEYWORDS.some((kw) => lower.includes(kw));
}

function isIgnoredCommand(commandLine: string): boolean {
  const lower = commandLine.toLowerCase().trim();
  return IGNORED_COMMAND_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function playRandomSound(): void {
  const sound = getNextSound();
  if (sound) playSound(sound);
}

export function activate(context: vscode.ExtensionContext): void {
  const soundsDir = path.join(context.extensionPath, "sounds");
  soundFiles = loadSoundFiles(soundsDir);

  if (soundFiles.length === 0) {
    console.warn("[Meme Sounds] no .mp3 files found in sounds/");
    return;
  }

  console.log(`[Meme Sounds] loaded ${soundFiles.length} sound(s)`);

  context.subscriptions.push(
    vscode.tasks.onDidEndTaskProcess((e) => {
      if (isFailedExitCode(e.exitCode)) playRandomSound();
    })
  );

  context.subscriptions.push(
    vscode.window.onDidEndTerminalShellExecution((e) => {
      if (!isFailedExitCode(e.exitCode)) return;
      if (isAgentTerminal(e.terminal.name)) return;
      if (isIgnoredCommand(e.execution.commandLine.value)) return;

      playRandomSound();
    })
  );
}

export function deactivate(): void {}
