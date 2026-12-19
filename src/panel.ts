// The «Next» panel: one compact line of today's fortune. Pure display — it opens nothing,
// writes nothing and polls nothing; it draws again when the data or context changes and
// when the local day turns over. It reads tasks only when linking is enabled in settings.
import "./panel.css";
import { readConfig } from "./config.ts";
import {
  type FortuneDependency,
  type FortuneResult,
  type FortuneStyle,
  type FortuneTask,
  buildFortune,
  localClockKey,
  localDateKey,
} from "./fortune.ts";
import { type Lang, type Text, langOf, say, tierLabel, tierStyle } from "./text.ts";

const box = document.querySelector<HTMLElement>("#panel")!;
let renderSeq = 0;

/** Decorative SVG for the badge icon, chosen by tier. */
function sigilSvg(kind: "star" | "slip" | "down"): string {
  if (kind === "star")
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 8.4l6.1-.8L12 2Z"/></svg>';
  if (kind === "down")
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v4a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V3Z"/><path d="M8 9v11a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9"/><path d="M10 13h4M10 16h4"/></svg>';
}

function drawFortune(t: Text, lang: Lang, result: FortuneResult) {
  const style = tierStyle(result.tier.name);
  const row = document.createElement("div");
  row.className = `fortune tier-${style.rank}`;
  row.setAttribute("role", "status");

  const sigil = document.createElement("span");
  sigil.className = "sigil";
  sigil.innerHTML = sigilSvg(style.icon);

  const body = document.createElement("span");
  body.className = "body";
  const top = document.createElement("span");
  top.className = "top";
  const day = document.createElement("span");
  day.className = "day";
  day.textContent = t.panelToday;
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = tierLabel(result.tier.name, lang);
  if (style.stars > 0) {
    const stars = document.createElement("span");
    stars.className = "stars";
    stars.textContent = "★".repeat(style.stars);
    badge.append(stars);
  }
  top.append(day, badge);
  const yi = document.createElement("span");
  yi.className = "yi";
  const key = document.createElement("span");
  key.className = "key";
  key.textContent = t.panelDo;
  yi.append(key, document.createTextNode(result.yi[0] ?? ""));
  body.append(top, yi);

  row.append(sigil, body);
  box.replaceChildren(row);
}

function drawHidden(t: Text) {
  const row = document.createElement("div");
  row.className = "fortune hidden";
  const line = document.createElement("span");
  line.className = "line";
  line.textContent = t.panelHidden;
  row.append(line);
  box.replaceChildren(row);
}

async function readTasks(): Promise<{ tasks: FortuneTask[]; dependencies: FortuneDependency[] }> {
  try {
    const data = await nt.data();
    return { tasks: data.tasks, dependencies: data.dependencies };
  } catch {
    // A fortune never depends on the data being readable: with no tasks, «宜» comes from the pool.
    return { tasks: [], dependencies: [] };
  }
}

function fortuneFor(
  date: string,
  clock: string,
  style: FortuneStyle,
  tasks: FortuneTask[],
  dependencies: FortuneDependency[],
  linkTasks: boolean,
): FortuneResult | null {
  try {
    return buildFortune({ date, style, clock, tasks, dependencies, linkTasks });
  } catch {
    try {
      return buildFortune({ date, style, clock, linkTasks });
    } catch {
      return null;
    }
  }
}

async function render() {
  const seq = ++renderSeq;
  const now = new Date();
  const date = localDateKey(now);
  const clock = localClockKey(now);
  const config = await readConfig();
  if (seq !== renderSeq) return;
  const lang = langOf();
  const t = say(lang);
  document.documentElement.lang = nt.context.language;
  if (!config.showPanel) {
    drawHidden(t);
    return;
  }
  // With linking off the panel reads no tasks at all; 「宜」 first item comes from the pool.
  const { tasks, dependencies } = config.linkTasks
    ? await readTasks()
    : { tasks: [] as FortuneTask[], dependencies: [] as FortuneDependency[] };
  if (seq !== renderSeq) return;
  const result = fortuneFor(date, clock, config.style, tasks, dependencies, config.linkTasks);
  if (!result) {
    box.replaceChildren();
    return;
  }
  drawFortune(t, lang, result);
}

/** The panel can stay on screen across midnight; draw again just after the local day turns. */
function scheduleMidnight() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1, 0);
  window.setTimeout(
    () => {
      scheduleMidnight();
      void render();
    },
    Math.max(1000, next.getTime() - now.getTime()),
  );
}

void render();
scheduleMidnight();
nt.on("data", () => void render());
nt.on("context", () => void render());
