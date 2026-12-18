// Daily Fortune engine.
//
// Everything here is pure and read-only: no storage, no writes, no timers, no Math.random.
// The core of a day's fortune (tier, score, hexagram, lucky things) is seeded by the local date
// alone; the style only changes the verse and the 宜 / 忌 pools. With `linkTasks` off, no task
// is read at all: same date + style => the same slip on any device and at any time. Legacy
// callers that pass tasks without the flag still get the original ready-task picks.
import {
  HEXAGRAMS,
  JI,
  LUCKY_COLORS,
  LUCKY_OBJECTS,
  SIGN_TIERS,
  VERSES,
  YI,
} from "./data/fortune.ts";
import type { FortuneStyle } from "./data/fortune.ts";

export type { FortuneStyle } from "./data/fortune.ts";

/**
 * The part of a NextTodo task the fortune reads. The newer API (1.2) adds a derived `status`;
 * 1.0.822 data may have none, so the rest is derived from what that data carries.
 * `due.repeat` marks a repeating task, and `completions` appears once it has been done at least
 * once; both matter for a repeating predecessor (see `holdsUp`).
 */
export type FortuneTask = {
  id: string;
  number: number;
  title: string;
  done_at: number | null;
  dropped: boolean;
  start: string | null;
  start_time?: string | null;
  paused?: boolean;
  status?: string;
  /** Only `date` and `repeat` are read: repeating tasks are the ones with a `repeat`. */
  due?: { date?: string | null; repeat?: unknown } | null;
  /** Present once a repeating task has been done at least once. */
  completions?: { count?: number; last?: string } | null;
};

/** A prerequisite edge: `after` can be started only once `before` has ended. */
export type FortuneDependency = { before: string; after: string };

export type FortuneResult = {
  date: string;
  style: FortuneStyle;
  tier: { name: string; min: number; max: number };
  score: number;
  hexagram: { gua: string; trend: string };
  yi: string[];
  ji: string[];
  luckyColor: string;
  luckyNumber: number;
  luckyObject: string;
  verse: string;
  luckyTask: { id: string; title: string } | null;
};

const pad2 = (value: number): string => String(value).padStart(2, "0");

/** The local calendar day as `YYYY-MM-DD`, built from local getters (never `toISOString`). */
export const localDateKey = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

/** The local wall clock as `HH:MM`, zero-padded. */
export const localClockKey = (date: Date = new Date()): string =>
  `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

/** Shortens a title to `max` code points (default 14) plus `…`; shorter titles are unchanged. */
export const truncateTitle = (title: string, max = 14): string => {
  const chars = Array.from(title);
  if (chars.length <= max) return title;
  return `${chars.slice(0, max).join("")}…`;
};

const hasEnded = (task: FortuneTask): boolean => task.done_at !== null || task.dropped;

/** Ready can start once its start day has come and, on that day, its start time has come. */
const hasStarted = (task: FortuneTask, today: string, clock: string): boolean => {
  if (task.start === null || task.start === undefined) return true;
  // `YYYY-MM-DD` strings sort in date order.
  if (task.start !== today) return task.start < today;
  if (task.start_time === null || task.start_time === undefined) return true;
  return task.start_time <= clock;
};

/**
 * Whether an unfinished predecessor still holds up the tasks after it, mirroring NextTodo's
 * `holdsUp()` / `again()` (v1.0.822 `apps/web/src/domain/board.ts`):
 *
 * - A task that has ended (done or dropped) never holds anything up.
 * - A non-repeating task holds up until it ends.
 * - A repeating task that has never been done (`completions` absent) holds up until it is done
 *   once, even if its next due date is still ahead: "a repeating prerequisite counts as done
 *   once this occurrence is done".
 * - A repeating task that has been done before stops holding up its successors, and holds them
 *   up again only when its next occurrence begins: at its start (with `start_time`), or, without
 *   a start, at the beginning of its due day (`due.date <= today`). So a daily task done today
 *   and due tomorrow does not block anything today, while one due today does. A missing due
 *   date on a start-less repeating task keeps it blocking, as the date comparison does there.
 */
const holdsUp = (task: FortuneTask, today: string, clock: string): boolean => {
  if (hasEnded(task)) return false;
  if (!task.due?.repeat || !task.completions) return true;
  if (task.start !== null && task.start !== undefined) return hasStarted(task, today, clock);
  const dueDate = task.due.date;
  return typeof dueDate !== "string" || dueDate <= today;
};

/**
 * The tasks that can be worked on right now ("ready"), sorted by number then id so the
 * result never depends on the order of `tasks`.
 *
 * - When a task carries a string `status` (newer API data), that derived status is trusted:
 *   ready iff `status === "ready"`, and ended tasks are still left out. Dependencies and
 *   repeating fields are not consulted on that path.
 * - When `status` is absent (1.0.822 data), it is derived: the task is open (`done_at === null`
 *   and not `dropped`), its start has been reached, and every predecessor (a `before` of an
 *   edge whose `after` is this task) has ended or has stopped holding it up (see `holdsUp`; a
 *   repeating predecessor due tomorrow does not block). A predecessor that is not in `tasks`
 *   does not block. `paused` only exists in the newer, status-carrying data, so it is not
 *   consulted on this path.
 *
 * Pure: `tasks` and `dependencies` are only read.
 */
export const readyTasks = (
  tasks: readonly FortuneTask[],
  dependencies: readonly FortuneDependency[],
  today: string,
  clock: string,
): FortuneTask[] => {
  const byId = new Map(tasks.map((task) => [task.id, task] as const));

  const isReady = (task: FortuneTask): boolean => {
    if (hasEnded(task)) return false;
    if (typeof task.status === "string") return task.status === "ready";
    if (!hasStarted(task, today, clock)) return false;
    for (const dependency of dependencies) {
      if (dependency.after !== task.id) continue;
      const before = byId.get(dependency.before);
      if (before && holdsUp(before, today, clock)) return false;
    }
    return true;
  };

  return tasks
    .filter(isReady)
    .sort((a, b) => a.number - b.number || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
};

// ---------------------------------------------------------------------------
// Deterministic seeding
// ---------------------------------------------------------------------------

/** FNV-1a, 32-bit, over UTF-16 code units; plain arithmetic so every engine agrees. */
const hash = (seed: string): number => {
  let value = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    value ^= seed.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
};

/** Every choice gets its own seed string, so one choice never correlates with another. */
const seedFor = (date: string, key: string): string => `fortune:${date}:${key}`;

/** One item from a pool, by hash. Pools are never empty. */
const pickOne = <T>(pool: readonly T[], seed: string): T => pool[hash(seed) % pool.length];

/** `count` distinct items from a pool, in a deterministic order independent of array growth. */
const pickSome = (pool: readonly string[], count: number, seed: string): string[] => {
  const remaining = [...pool];
  const picked: string[] = [];
  for (let i = 0; i < count && remaining.length > 0; i++) {
    const index = hash(`${seed}:${i}`) % remaining.length;
    picked.push(remaining[index]);
    remaining.splice(index, 1);
  }
  return picked;
};

/** A weighted tier pick; the roll is taken from the date alone, so style never affects it. */
const pickTierIndex = (date: string): number => {
  const total = SIGN_TIERS.reduce((sum, tier) => sum + tier.weight, 0);
  let roll = hash(seedFor(date, "tier")) % total;
  for (let i = 0; i < SIGN_TIERS.length; i++) {
    roll -= SIGN_TIERS[i].weight;
    if (roll < 0) return i;
  }
  return SIGN_TIERS.length - 1;
};

// ---------------------------------------------------------------------------
// The fortune
// ---------------------------------------------------------------------------

/**
 * Builds one day's fortune. `clock` defaults to the current local `HH:MM` and is only used
 * to decide whether a task that starts today has started; `date` is "today" for ready checks.
 * `tasks` and `dependencies` are read, never changed.
 *
 * `linkTasks` decides whether ready tasks feed 「宜」 and 「幸运任务」. Pass `false` for the
 * stable, task-free fortune (the plugin's default). Callers that hand in tasks without this
 * flag keep the original linked behavior for backwards compatibility; the pages always pass
 * the flag explicitly from the saved config.
 */
export const buildFortune = (options: {
  date: string;
  style: FortuneStyle;
  tasks?: readonly FortuneTask[];
  dependencies?: readonly FortuneDependency[];
  clock?: string;
  linkTasks?: boolean;
}): FortuneResult => {
  const { date, style } = options;
  // Only callers that supply tasks but no flag are treated as legacy linked callers. The app
  // always passes `linkTasks` from config, so its default (false) really doesn't read tasks.
  const linkTasks = options.linkTasks ?? (options.tasks !== undefined);
  const tasks = linkTasks ? options.tasks ?? [] : [];
  const dependencies = linkTasks ? options.dependencies ?? [] : [];
  const clock = options.clock ?? localClockKey();

  // --- Core: seeded by the local date only. Switching style never changes any of these. ---
  const tier = SIGN_TIERS[pickTierIndex(date)];
  const score = tier.min + (hash(seedFor(date, "score")) % (tier.max - tier.min + 1));
  const hexagram = pickOne(HEXAGRAMS, seedFor(date, "hexagram"));
  const luckyColor = pickOne(LUCKY_COLORS, seedFor(date, "color"));
  const luckyNumber = hash(seedFor(date, "number")) % 100;
  const luckyObject = pickOne(LUCKY_OBJECTS, seedFor(date, "object"));

  // Which ready task goes into 宜 and which becomes the lucky task: also date-seeded, so it
  // does not change with style or clock. When there are at least two ready tasks they differ;
  // with exactly one, both are that task. With linking off, neither readyTasks nor any task
  // field is consulted at all — the whole slip comes from the date (and style) only.
  let yiTask: FortuneTask | null = null;
  let luckyTask: FortuneTask | null = null;
  if (linkTasks) {
    const ready = readyTasks(tasks, dependencies, date, clock);
    if (ready.length > 0) {
      const yiIndex = hash(seedFor(date, "ready:yi")) % ready.length;
      yiTask = ready[yiIndex];
      if (ready.length === 1) {
        luckyTask = ready[0];
      } else {
        const others = ready.filter((_, index) => index !== yiIndex);
        luckyTask = pickOne(others, seedFor(date, "ready:lucky"));
      }
    }
  }

  // How many 宜 / 忌 items: date-seeded too, so both styles show the same count.
  const yiCount = 2 + (hash(seedFor(date, "yi:count")) % 2); // 2–3
  const jiCount = 1 + (hash(seedFor(date, "ji:count")) % 2); // 1–2

  // --- Per-style picks: only the verse and the 宜 / 忌 pools depend on the style. ---
  const verse = pickOne(VERSES[style], seedFor(date, "verse"));

  const yi: string[] = [];
  if (yiTask) yi.push(`推进《${truncateTitle(yiTask.title)}》`);
  // A real-task phrase can never equal a pool item today, but keep 宜 free of duplicates anyway.
  const yiPool = YI[style].filter((item) => !yi.includes(item));
  yi.push(...pickSome(yiPool, yiCount - yi.length, seedFor(date, "yi")));
  const ji = pickSome(JI[style], jiCount, seedFor(date, "ji"));

  return {
    date,
    style,
    tier: { name: tier.name, min: tier.min, max: tier.max },
    score,
    hexagram: { gua: hexagram.gua, trend: hexagram.trend },
    yi,
    ji,
    luckyColor,
    luckyNumber,
    luckyObject,
    verse,
    // The lucky task keeps its full title: the page shows it in a wrapping link (and in the
    // aria-label / open call), while only the 宜 phrase is shortened to 14 code points + `…`.
    luckyTask: luckyTask ? { id: luckyTask.id, title: luckyTask.title } : null,
  };
};
