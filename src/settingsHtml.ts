export function getSettingsHtml(nonce: string): string {
  return /*html*/ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style nonce="${nonce}">
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      padding: 24px;
    }

    h1 {
      font-size: 20px;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .subtitle {
      color: var(--vscode-descriptionForeground);
      font-size: 13px;
      margin-bottom: 24px;
    }

    .category {
      margin-bottom: 16px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 6px;
      overflow: hidden;
    }

    .category-header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      background: var(--vscode-sideBarSectionHeader-background);
      cursor: pointer;
      user-select: none;
    }

    .category-header:hover {
      opacity: 0.9;
    }

    .category-name {
      font-weight: 600;
      font-size: 13px;
      flex: 1;
    }

    .category-count {
      color: var(--vscode-descriptionForeground);
      font-size: 12px;
    }

    .badge-nsfw {
      background: var(--vscode-editorWarning-foreground, #cca700);
      color: var(--vscode-editor-background);
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 3px;
      font-weight: 700;
      text-transform: uppercase;
    }

    .sound-list {
      overflow: hidden;
    }

    .sound-list.collapsed {
      display: none;
    }

    .sound-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 14px 6px 28px;
      border-top: 1px solid var(--vscode-panel-border);
    }

    .sound-row:hover {
      background: var(--vscode-list-hoverBackground);
    }

    .sound-name {
      flex: 1;
      font-size: 13px;
    }

    input[type="checkbox"] {
      accent-color: var(--vscode-focusBorder);
      width: 15px;
      height: 15px;
      cursor: pointer;
    }

    .preview-btn {
      background: none;
      border: 1px solid var(--vscode-panel-border);
      color: var(--vscode-editor-foreground);
      border-radius: 4px;
      padding: 2px 8px;
      cursor: pointer;
      font-size: 12px;
      opacity: 0.7;
    }

    .preview-btn:hover {
      background: var(--vscode-list-hoverBackground);
      opacity: 1;
    }

    .chevron {
      font-size: 10px;
      transition: transform 0.15s;
    }

    .chevron.collapsed {
      transform: rotate(-90deg);
    }
  </style>
</head>
<body>
  <h1>Meme Sounds</h1>
  <p class="subtitle">Pick which sounds play when your commands fail</p>
  <div id="root"></div>

  <script nonce="${nonce}">
    (function () {
      const vscode = acquireVsCodeApi();
      const root = document.getElementById("root");
      const collapsedState = {};

      window.addEventListener("message", (e) => {
        const msg = e.data;
        if (msg.command === "init" || msg.command === "stateUpdated") {
          render(msg.categories);
        }
      });

      function render(categories) {
        root.innerHTML = "";
        for (const cat of categories) {
          root.appendChild(buildCategory(cat));
        }
      }

      function buildCategory(cat) {
        const wrap = document.createElement("div");
        wrap.className = "category";

        const isCollapsed = collapsedState[cat.name] === true;

        // Header
        const header = document.createElement("div");
        header.className = "category-header";

        const chevron = document.createElement("span");
        chevron.className = "chevron" + (isCollapsed ? " collapsed" : "");
        chevron.textContent = "▼";

        const toggle = document.createElement("input");
        toggle.type = "checkbox";
        toggle.checked = cat.allEnabled;
        toggle.indeterminate = !cat.allEnabled && cat.sounds.some(s => s.enabled);
        toggle.addEventListener("change", (e) => {
          e.stopPropagation();
          vscode.postMessage({
            command: "toggleCategory",
            category: cat.name,
            enabled: toggle.checked,
          });
        });
        toggle.addEventListener("click", (e) => e.stopPropagation());

        const name = document.createElement("span");
        name.className = "category-name";
        name.textContent = cat.displayName;

        const count = document.createElement("span");
        count.className = "category-count";
        const enabledCount = cat.sounds.filter(s => s.enabled).length;
        count.textContent = enabledCount + "/" + cat.sounds.length;

        header.appendChild(chevron);
        header.appendChild(toggle);
        header.appendChild(name);

        if (cat.name === "nsfw") {
          const badge = document.createElement("span");
          badge.className = "badge-nsfw";
          badge.textContent = "18+";
          header.appendChild(badge);
        }

        header.appendChild(count);

        header.addEventListener("click", () => {
          collapsedState[cat.name] = !collapsedState[cat.name];
          list.classList.toggle("collapsed");
          chevron.classList.toggle("collapsed");
        });

        // Sound list
        const list = document.createElement("div");
        list.className = "sound-list" + (isCollapsed ? " collapsed" : "");

        for (const sound of cat.sounds) {
          const row = document.createElement("div");
          row.className = "sound-row";

          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = sound.enabled;
          cb.addEventListener("change", () => {
            vscode.postMessage({
              command: "toggleSound",
              soundId: sound.id,
              enabled: cb.checked,
            });
          });

          const label = document.createElement("span");
          label.className = "sound-name";
          label.textContent = sound.displayName;

          const btn = document.createElement("button");
          btn.className = "preview-btn";
          btn.textContent = "▶";
          btn.title = "Preview";
          btn.addEventListener("click", () => {
            vscode.postMessage({ command: "previewSound", soundId: sound.id });
          });

          row.appendChild(cb);
          row.appendChild(label);
          row.appendChild(btn);
          list.appendChild(row);
        }

        wrap.appendChild(header);
        wrap.appendChild(list);
        return wrap;
      }

      vscode.postMessage({ command: "ready" });
    })();
  </script>
</body>
</html>`;
}
