// The fortune page: one stable sign a day. Ready tasks are woven into “宜” and the lucky task
// only when the user opts in with the "Link to today's tasks" setting (off by default).
import "./style.css";
import { readConfig } from "./config.ts";
import {
  type FortuneResult,
  type FortuneTask,
  buildFortune,
  localClockKey,
  localDateKey,
} from "./fortune.ts";
import { type Lang, type Text, copyHeader, dateHeading, langOf, say, tierLabel } from "./text.ts";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const title = $("#title");
const date = $("#date");
const tierName = $("#tier-name");
const luckLabel = $("#luck-label");
const score = $("#score");
const bar = $("#bar");
const barFill = $("#bar-fill");
const hexLabel = $("#hex-label");
const hexagram = $("#hexagram");
const yiHeading = $("#yi-heading");
const jiHeading = $("#ji-heading");
const yiList = $("#yi-list");
const jiList = $("#ji-list");
const luckyColorLabel = $("#lucky-color-label");
const luckyColor = $("#lucky-color");
const luckyNumberLabel = $("#lucky-number-label");
const luckyNumber = $("#lucky-number");
const luckyObjectLabel = $("#lucky-object-label");
const luckyObject = $("#lucky-object");
const taskHeading = $("#task-heading");
const taskSlot = $("#task-slot");
const verse = $("#verse");
const funNote = $("#fun-note");
const copyButton = $("#copy");
const copyStatus = $("#copy-status");
const copyText = $<HTMLTextAreaElement>("#copy-text");
const copyHint = $("#copy-hint");

let renderSeq = 0;
let midnightTimer: number | undefined;
let copyResetTimer: number | undefined;

/** The text that goes into the read-only box and the system clipboard: the format in the spec. */
function fortuneText(result: FortuneResult, t: Text, lang: Lang): string {
  return [
    copyHeader(result.date, result.tier.name, result.score, lang),
    `${t.copyDo}${result.yi.join(t.listSep)}`,
    `${t.copyAvoid}${result.ji.join(t.listSep)}`,
    `${t.copyLuckyColor}${result.luckyColor} ${t.copyLuckyNumber}${result.luckyNumber} ${t.copyLuckyObject}${result.luckyObject}`,
    `「${result.verse}」`,
  ].join("\n");
}

function flashCopyStatus(t: Text) {
  if (copyResetTimer !== undefined) window.clearTimeout(copyResetTimer);
  copyStatus.textContent = t.copyDone;
  copyResetTimer = window.setTimeout(() => {
    copyResetTimer = undefined;
    copyStatus.textContent = "";
  }, 2200);
}

function selectCopyText() {
  copyText.focus();
  try {
    copyText.setSelectionRange(0, copyText.value.length);
  } catch {
    // Some embedded views don't support selections on a read-only field; focus is still enough to copy by hand.
  }
}

async function copyFortune(t: Text) {
  const text = copyText.value;
  const device = (nt as unknown as { device?: { copy?: (text: string) => Promise<void> } }).device;
  if (device && typeof device.copy === "function") {
    try {
      await device.copy(text);
      flashCopyStatus(t);
      return;
    } catch {
      // The system clipboard isn't usable here; fall back to the textarea without raising an error.
    }
  }
  selectCopyText();
}

async function openLuckyTask(id: string) {
  try {
    await nt.ui.open(id);
  } catch {
    // The task may have gone away between the read and the tap; the page will draw again from fresh data.
    void render();
  }
}

function drawList(list: HTMLElement, items: string[], markFirst = false) {
  const nodes = items.map((item, index) => {
    const li = document.createElement("li");
    li.textContent = item;
    if (markFirst && index === 0) li.className = "from-task";
    return li;
  });
  list.replaceChildren(...nodes);
}

function drawLuckyTask(result: FortuneResult, t: Text, linkTasks: boolean) {
  if (!result.luckyTask) {
    const note = document.createElement("p");
    // With linking off this is an encouraging line, not a "no task" empty state and not a button.
    note.className = linkTasks ? "task-empty" : "task-static";
    note.textContent = linkTasks ? t.noTask : t.luckyStatic;
    taskSlot.replaceChildren(note);
    return;
  }
  const task = result.luckyTask;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "task-link";
  button.dataset.taskId = task.id;
  button.setAttribute("aria-label", `${t.openTask}：《${task.title}》`);

  const label = document.createElement("span");
  label.className = "task-title";
  label.textContent = `《${task.title}》`;

  const arrow = document.createElement("span");
  arrow.className = "task-arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "›";

  button.append(label, arrow);
  button.addEventListener("click", () => void openLuckyTask(task.id));
  taskSlot.replaceChildren(button);
}

function applyLabels(t: Text, lang: Lang) {
  document.documentElement.lang = lang;
  title.textContent = t.title;
  luckLabel.textContent = t.scoreAria;
  hexLabel.textContent = t.hexagram;
  yiHeading.textContent = t.yi;
  jiHeading.textContent = t.ji;
  luckyColorLabel.textContent = t.luckyColor;
  luckyNumberLabel.textContent = t.luckyNumber;
  luckyObjectLabel.textContent = t.luckyObject;
  taskHeading.textContent = t.luckyTask;
  funNote.textContent = t.funNote;
  copyButton.textContent = t.copy;
  copyHint.textContent = t.copyHint;
  copyText.setAttribute("aria-label", t.copyAria);
}

function draw(result: FortuneResult, t: Text, lang: Lang, linkTasks: boolean) {
  applyLabels(t, lang);
  date.textContent = dateHeading(result.date, lang);
  tierName.textContent = tierLabel(result.tier.name, lang);

  score.textContent = String(result.score);
  bar.setAttribute("aria-valuenow", String(result.score));
  bar.setAttribute("aria-valuetext", `${result.score} / 100`);
  bar.setAttribute("aria-label", t.scoreAria);
  barFill.style.width = `${Math.max(0, Math.min(100, result.score))}%`;

  hexagram.textContent = `${result.hexagram.gua} → ${result.hexagram.trend}`;

  const hasReady = result.luckyTask !== null;
  drawList(yiList, result.yi, hasReady);
  drawList(jiList, result.ji);

  luckyColor.textContent = result.luckyColor;
  luckyNumber.textContent = String(result.luckyNumber);
  luckyObject.textContent = result.luckyObject;

  drawLuckyTask(result, t, linkTasks);
  verse.textContent = `「${result.verse}」`;
  copyText.value = fortuneText(result, t, lang);
  copyStatus.textContent = "";
}

async function loadTasks(): Promise<{ tasks: FortuneTask[]; dependencies: { before: string; after: string }[] }> {
  try {
    const data = await nt.data();
    return {
      tasks: (data.tasks ?? []) as unknown as FortuneTask[],
      dependencies: (data.dependencies ?? []) as unknown as { before: string; after: string }[],
    };
  } catch {
    // The fortune doesn't depend on data: without it, the sign is still drawn and only the task links fall back.
    return { tasks: [], dependencies: [] };
  }
}

function scheduleMidnight() {
  if (midnightTimer !== undefined) window.clearTimeout(midnightTimer);
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2, 0);
  const delay = Math.max(1000, next.getTime() - now.getTime());
  midnightTimer = window.setTimeout(() => {
    midnightTimer = undefined;
    void render();
  }, delay);
}

async function render() {
  const seq = ++renderSeq;
  const config = await readConfig();
  if (seq !== renderSeq) return;
  // The stable default never touches tasks. Only an explicit opt-in reads them.
  const data = config.linkTasks
    ? await loadTasks()
    : { tasks: [] as FortuneTask[], dependencies: [] as { before: string; after: string }[] };
  if (seq !== renderSeq) return;

  const now = new Date();
  const lang = langOf();
  const t = say(lang);
  const result = buildFortune({
    date: localDateKey(now),
    style: config.style,
    tasks: data.tasks,
    dependencies: data.dependencies,
    clock: localClockKey(now),
    linkTasks: config.linkTasks,
  });
  if (seq !== renderSeq) return;

  draw(result, t, lang, config.linkTasks);
  scheduleMidnight();
}

copyButton.addEventListener("click", () => {
  void copyFortune(say(langOf()));
});

copyText.addEventListener("focus", () => selectCopyText());

nt.on("data", () => void render());
nt.on("context", () => void render());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void render();
});

void render();
