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

export class SettingsPanel {
  public static currentPanel: SettingsPanel | undefined;
  private static readonly viewType = "memeSoundsSettings";

  private readonly panel: vscode.WebviewPanel;
  private readonly context: vscode.ExtensionContext;
  private readonly categories: SoundCategory[];
  private disposables: vscode.Disposable[] = [];

  private constructor(
    panel: vscode.WebviewPanel,
    context: vscode.ExtensionContext,
    categories: SoundCategory[],
  ) {
    this.panel = panel;
    this.context = context;
    this.categories = categories;

    this.panel.webview.html = getSettingsHtml(getNonce());

    this.panel.webview.onDidReceiveMessage(
      (msg) => this.handleMessage(msg),
      undefined,
      this.disposables,
    );

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
  }

  public static createOrShow(
    context: vscode.ExtensionContext,
    categories: SoundCategory[],
  ): void {
    if (SettingsPanel.currentPanel) {
      SettingsPanel.currentPanel.panel.reveal(vscode.ViewColumn.One);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      SettingsPanel.viewType,
      "Meme Sounds",
      vscode.ViewColumn.One,
      { enableScripts: true },
    );

    SettingsPanel.currentPanel = new SettingsPanel(panel, context, categories);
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
    this.panel.webview.postMessage({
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

  private dispose(): void {
    SettingsPanel.currentPanel = undefined;
    this.panel.dispose();
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}

function getNonce(): string {
  return crypto.randomBytes(16).toString("hex");
}
