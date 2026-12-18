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
import { type Lang, type Text, langOf, say, tierLabel } from "./text.ts";

const box = document.querySelector<HTMLElement>("#panel")!;
let renderSeq = 0;

function drawFortune(t: Text, lang: Lang, result: FortuneResult) {
  const row = document.createElement("div");
  row.className = "fortune";
  const today = document.createElement("span");
  today.className = "today";
  today.textContent = `${t.panelToday} · ${tierLabel(result.tier.name, lang)}`;
  const action = document.createElement("span");
  action.className = "do";
  action.textContent = `${t.panelDo} ${result.yi[0]}`;
  row.append(today, action);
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
