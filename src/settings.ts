// The plugin's settings: the fortune style, whether to link today's tasks, and whether the
// «Next» panel shows today's fortune. Changes stay local until Save; only Save writes the config.
import "./settings.css";
import { type FortuneConfig, defaultConfig, readConfig, writeConfig } from "./config.ts";
import type { FortuneStyle } from "./fortune.ts";
import { type Text, say } from "./text.ts";

type NtSelect = HTMLElement & { value: string };
type NtSwitch = HTMLElement & { checked: boolean };

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const styleHeading = $("#style-heading");
const styleSelect = $<NtSelect>("#style");
const styleHint = $("#style-hint");
const linkLabel = $("#link-label");
const linkSub = $("#link-sub");
const linkSwitch = $<NtSwitch>("#link");
const panelHeading = $("#panel-heading");
const showLabel = $("#show-label");
const showSub = $("#show-sub");
const showSwitch = $<NtSwitch>("#show");
const save = $("#save");
const funNote = $("#fun-note");

let config: FortuneConfig = defaultConfig();
let optionsLang = "";
let loaded = false;

function drawOptions(t: Text) {
  if (optionsLang === nt.context.language) return;
  optionsLang = nt.context.language;
  styleSelect.replaceChildren(
    new Option(t.settingsGentle, "gentle"),
    new Option(t.settingsSharp, "sharp"),
  );
}

function render() {
  const t = say();
  document.documentElement.lang = nt.context.language;
  styleHeading.textContent = t.settingsStyle;
  styleSelect.setAttribute("aria-label", t.settingsStyle);
  drawOptions(t);
  if (styleSelect.value !== config.style) styleSelect.value = config.style;
  styleHint.textContent = config.style === "sharp" ? t.settingsSharpHint : t.settingsGentleHint;
  linkLabel.textContent = t.settingsLink;
  linkSub.textContent = t.settingsLinkSub;
  linkSwitch.setAttribute("aria-label", t.settingsLink);
  linkSwitch.checked = config.linkTasks;
  panelHeading.textContent = t.settingsPanel;
  showLabel.textContent = t.settingsShow;
  showSub.textContent = t.settingsShowSub;
  showSwitch.setAttribute("aria-label", t.settingsShow);
  showSwitch.checked = config.showPanel;
  save.textContent = t.save;
  funNote.textContent = t.funNote;
}

async function load() {
  config = await readConfig();
  loaded = true;
  render();
}

styleSelect.addEventListener("change", () => {
  const style: FortuneStyle = styleSelect.value === "sharp" ? "sharp" : "gentle";
  config = { ...config, style };
  render();
});

showSwitch.addEventListener("change", () => {
  config = { ...config, showPanel: showSwitch.checked };
});

linkSwitch.addEventListener("change", () => {
  config = { ...config, linkTasks: linkSwitch.checked };
});

save.addEventListener("click", () => void saveSettings());

async function saveSettings() {
  const t = say();
  const style: FortuneStyle = styleSelect.value === "sharp" ? "sharp" : "gentle";
  const next: FortuneConfig = {
    style,
    showPanel: showSwitch.checked,
    linkTasks: linkSwitch.checked,
  };
  try {
    await writeConfig(next);
    config = next;
    void nt.ui.toast(t.saved);
  } catch {
    // Keep the controls as the user left them so they can try again.
    void nt.ui.toast(t.saveFailed);
  }
}

render();
void load();
nt.on("context", () => {
  if (loaded) render();
});
