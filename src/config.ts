// The plugin's own settings: fortune style and whether the «Next» panel shows it.
// Kept under one storage key so every page reads the same shape, and old or broken
// values fall back to the defaults instead of throwing.
import type { FortuneStyle } from "./fortune.ts";

export const FORTUNE_CONFIG_KEY = "fortuneConfig";

export type FortuneConfig = {
  style: FortuneStyle;
  showPanel: boolean;
};

export const defaultConfig = (): FortuneConfig => ({ style: "gentle", showPanel: true });

/** Anything stored (null, a missing key, an old shape, wrong types) becomes a valid config. */
export const normalizeConfig = (raw: unknown): FortuneConfig => {
  const fallback = defaultConfig();
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const value = raw as Record<string, unknown>;
  const style: FortuneStyle = value.style === "sharp" ? "sharp" : "gentle";
  const showPanel = typeof value.showPanel === "boolean" ? value.showPanel : fallback.showPanel;
  return { style, showPanel };
};

/** The saved config, or the defaults when nothing is stored or storage can't be read. */
export async function readConfig(): Promise<FortuneConfig> {
  try {
    return normalizeConfig(await nt.storage.get(FORTUNE_CONFIG_KEY));
  } catch {
    return defaultConfig();
  }
}

/** Writes the two fields; a value is never null, and errors are left to the caller to report. */
export async function writeConfig(config: FortuneConfig): Promise<void> {
  await nt.storage.set(FORTUNE_CONFIG_KEY, { style: config.style, showPanel: config.showPanel });
}
