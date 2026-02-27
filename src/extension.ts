import * as vscode from "vscode";
import * as path from "path";
import {
  discoverSounds,
  rebuildEnabledPool,
  playRandomSound,
} from "./sounds";
import { SettingsViewProvider } from "./settingsPanel";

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

export function activate(context: vscode.ExtensionContext): void {
  const soundsDir = path.join(context.extensionPath, "sounds");
  const categories = discoverSounds(soundsDir);
  const totalSounds = categories.reduce((n, c) => n + c.sounds.length, 0);

  if (totalSounds === 0) {
    console.warn("[Meme Sounds] no .mp3 files found in sounds/");
    return;
  }

  console.log(
    `[Meme Sounds] loaded ${totalSounds} sound(s) across ${categories.length} categories`,
  );

  rebuildEnabledPool(categories, context.globalState);
  context.globalState.setKeysForSync(["memeSounds.enabledSounds"]);

  const provider = new SettingsViewProvider(context, categories);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      SettingsViewProvider.viewId,
      provider,
    ),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("memeSounds.openSettings", () => {
      vscode.commands.executeCommand("memeSounds.settings.focus");
    }),
  );

  context.subscriptions.push(
    vscode.tasks.onDidEndTaskProcess((e) => {
      if (isFailedExitCode(e.exitCode)) playRandomSound();
    }),
  );

  context.subscriptions.push(
    vscode.window.onDidEndTerminalShellExecution((e) => {
      if (!isFailedExitCode(e.exitCode)) return;
      if (isAgentTerminal(e.terminal.name)) return;
      if (isIgnoredCommand(e.execution.commandLine.value)) return;

      playRandomSound();
    }),
  );
}

export function deactivate(): void {}
