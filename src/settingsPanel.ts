import * as crypto from "crypto";
import * as vscode from "vscode";
import {
  type SoundCategory,
  CATEGORY_DEFAULTS,
  rebuildEnabledPool,
  playSound,
} from "./sounds";
import {
  isSoundEnabled,
  setSoundEnabled,
  setCategoryEnabled,
} from "./state";
import { getSettingsHtml } from "./settingsHtml";

interface CategoryPayload {
  name: string;
  displayName: string;
  sounds: { id: string; displayName: string; enabled: boolean }[];
  allEnabled: boolean;
}

export class SettingsViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewId = "memeSounds.settings";

  private view?: vscode.WebviewView;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly categories: SoundCategory[],
  ) {}

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = getSettingsHtml(getNonce());

    webviewView.webview.onDidReceiveMessage((msg) =>
      this.handleMessage(msg),
    );

    webviewView.onDidChangeVisibility(() => {
      if (webviewView.visible) this.sendState("init");
    });
  }

  private buildPayload(): CategoryPayload[] {
    const gs = this.context.globalState;
    return this.categories.map((cat) => {
      const sounds = cat.sounds.map((s) => ({
        id: s.id,
        displayName: s.displayName,
        enabled: isSoundEnabled(gs, s.id, CATEGORY_DEFAULTS),
      }));
      return {
        name: cat.name,
        displayName: cat.displayName,
        sounds,
        allEnabled: sounds.length > 0 && sounds.every((s) => s.enabled),
      };
    });
  }

  private sendState(command: "init" | "stateUpdated"): void {
    this.view?.webview.postMessage({
      command,
      categories: this.buildPayload(),
    });
  }

  private async handleMessage(msg: {
    command: string;
    soundId?: string;
    category?: string;
    enabled?: boolean;
  }): Promise<void> {
    const gs = this.context.globalState;

    switch (msg.command) {
      case "ready":
        this.sendState("init");
        break;

      case "toggleSound":
        if (msg.soundId !== undefined && msg.enabled !== undefined) {
          await setSoundEnabled(gs, msg.soundId, msg.enabled);
          rebuildEnabledPool(this.categories, gs);
          this.sendState("stateUpdated");
        }
        break;

      case "toggleCategory":
        if (msg.category !== undefined && msg.enabled !== undefined) {
          const cat = this.categories.find((c) => c.name === msg.category);
          if (cat) {
            const ids = cat.sounds.map((s) => s.id);
            await setCategoryEnabled(gs, ids, msg.enabled);
            rebuildEnabledPool(this.categories, gs);
            this.sendState("stateUpdated");
          }
        }
        break;

      case "previewSound": {
        if (!msg.soundId) break;
        const sound = this.categories
          .flatMap((c) => c.sounds)
          .find((s) => s.id === msg.soundId);
        if (sound) playSound(sound.filePath);
        break;
      }
    }
  }
}

function getNonce(): string {
  return crypto.randomBytes(16).toString("hex");
}
