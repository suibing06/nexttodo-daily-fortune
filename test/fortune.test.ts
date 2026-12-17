// Tests for the Daily Fortune content library and engine. Run with `npm test`
// (node --test test/fortune.test.ts); Node strips the types, plain `node:test` does the rest.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  HEXAGRAMS,
  JI,
  LUCKY_COLORS,
  LUCKY_OBJECTS,
  SIGN_TIERS,
  VERSES,
  YI,
} from "../src/data/fortune.ts";
import type { FortuneStyle } from "../src/data/fortune.ts";
import {
  buildFortune,
  localClockKey,
  localDateKey,
  readyTasks,
  truncateTitle,
} from "../src/fortune.ts";
import type { FortuneDependency, FortuneResult, FortuneTask } from "../src/fortune.ts";

const DATE = "2026-12-17";
const CLOCK = "10:00";
const STYLES: readonly FortuneStyle[] = ["gentle", "sharp"];
// 14 consecutive local days starting on the fixed test date.
const DATES = Array.from({ length: 14 }, (_, i) => `2026-12-${String(17 + i).padStart(2, "0")}`);

const chars = (value: string): number => Array.from(value).length;

const dupes = (items: readonly string[]): string[] =>
  items.filter((item, index) => items.indexOf(item) !== index);

/** A task with the boring defaults filled in. */
const makeTask = (
  over: Partial<FortuneTask> & Pick<FortuneTask, "id" | "number" | "title">,
): FortuneTask => ({
  done_at: null,
  dropped: false,
  start: null,
  ...over,
});

const ids = (tasks: readonly FortuneTask[]): string[] => tasks.map((task) => task.id);

const REPEAT_DAILY = { every: 1, unit: "day", from: "due" };

// Real app data on 2026-12-17 (numbers, titles and fields as the app has them): #44 is a daily
// repeating task done today and due tomorrow, so it no longer holds up #45; #39 is due today, so
// it still holds up #42. Both predecessors and both followers repeat and have been done before.
const REAL_TASKS: FortuneTask[] = [
  makeTask({
    id: "t39",
    number: 39,
    title: "做三次科一考试",
    due: { date: "2026-12-17", repeat: REPEAT_DAILY },
    completions: { count: 4, last: "2026-12-16" },
  }),
  makeTask({
    id: "t42",
    number: 42,
    title: "做错题",
    due: { date: "2026-12-17", repeat: REPEAT_DAILY },
    completions: { count: 3, last: "2026-12-16" },
  }),
  makeTask({
    id: "t44",
    number: 44,
    title: "清游戏日常（上午）",
    due: { date: "2026-12-18", repeat: REPEAT_DAILY },
    completions: { count: 4, last: "2026-12-17" },
  }),
  makeTask({
    id: "t45",
    number: 45,
    title: "清游戏日常（下午）",
    due: { date: "2026-12-17", repeat: REPEAT_DAILY },
    completions: { count: 3, last: "2026-12-16" },
  }),
];
const REAL_DEPS: FortuneDependency[] = [
  { before: "t39", after: "t42" },
  { before: "t44", after: "t45" },
];

// ---------------------------------------------------------------------------
// Content library
// ---------------------------------------------------------------------------

describe("content library", () => {
  test("SIGN_TIERS: the five exact tiers, in order, with positive weights", () => {
    assert.deepEqual(
      SIGN_TIERS.map((tier) => [tier.name, tier.min, tier.max]),
      [
        ["上上签", 90, 100],
        ["上签", 75, 89],
        ["中上签", 60, 74],
        ["中签", 45, 59],
        ["需留意", 25, 44],
      ],
    );
    for (const tier of SIGN_TIERS) {
      assert.ok(Number.isInteger(tier.weight) && tier.weight > 0, `${tier.name} needs a positive weight`);
      assert.ok(tier.min <= tier.max && tier.min >= 0 && tier.max <= 100, `${tier.name} range`);
    }
    // The ranges don't overlap: no score can belong to two tiers.
    const byMin = [...SIGN_TIERS].sort((a, b) => a.min - b.min);
    for (let i = 1; i < byMin.length; i++) {
      assert.ok(byMin[i - 1].max < byMin[i].min, `${byMin[i - 1].name} and ${byMin[i].name} overlap`);
    }
  });

  test("YI: at least 14 distinct items per style, each at most 14 code points", () => {
    for (const style of STYLES) {
      const pool = YI[style];
      assert.ok(pool.length >= 14, `${style} 宜 has only ${pool.length} items`);
      for (const item of pool) {
        assert.ok(item.length > 0, `${style} 宜 has an empty item`);
        assert.ok(chars(item) <= 14, `${style} 宜 item is too long: ${item}`);
      }
      assert.deepEqual(dupes(pool), [], `${style} 宜 has duplicates`);
    }
  });

  test("JI: at least 12 distinct items per style, each at most 14 code points", () => {
    for (const style of STYLES) {
      const pool = JI[style];
      assert.ok(pool.length >= 12, `${style} 忌 has only ${pool.length} items`);
      for (const item of pool) {
        assert.ok(item.length > 0, `${style} 忌 has an empty item`);
        assert.ok(chars(item) <= 14, `${style} 忌 item is too long: ${item}`);
      }
      assert.deepEqual(dupes(pool), [], `${style} 忌 has duplicates`);
    }
  });

  test("VERSES: at least 25 per style (50+ total), distinct, at most 28 code points", () => {
    let total = 0;
    for (const style of STYLES) {
      const pool = VERSES[style];
      assert.ok(pool.length >= 25, `${style} has only ${pool.length} verses`);
      for (const verse of pool) {
        assert.ok(verse.length > 0, `${style} has an empty verse`);
        assert.ok(chars(verse) <= 28, `${style} verse is too long: ${verse}`);
        assert.ok(!verse.includes("NextTodo"), `verse must not mention NextTodo: ${verse}`);
      }
      assert.deepEqual(dupes(pool), [], `${style} has duplicate verses`);
      total += pool.length;
    }
    assert.ok(total >= 50, `only ${total} verses in total`);
    // The two styles are actually different content.
    assert.ok(VERSES.gentle.some((verse) => !VERSES.sharp.includes(verse)));
    assert.ok(VERSES.sharp.some((verse) => !VERSES.gentle.includes(verse)));
  });

  test("YI, JI and VERSES pools really differ by style", () => {
    assert.ok(YI.gentle.some((item) => !YI.sharp.includes(item)), "宜 pools are identical");
    assert.ok(YI.sharp.some((item) => !YI.gentle.includes(item)), "宜 pools are identical");
    assert.ok(JI.gentle.some((item) => !JI.sharp.includes(item)), "忌 pools are identical");
    assert.ok(JI.sharp.some((item) => !JI.gentle.includes(item)), "忌 pools are identical");
  });

  test("LUCKY_COLORS and LUCKY_OBJECTS: enough distinct entries", () => {
    assert.ok(LUCKY_COLORS.length >= 12, `only ${LUCKY_COLORS.length} colours`);
    assert.ok(LUCKY_OBJECTS.length >= 16, `only ${LUCKY_OBJECTS.length} objects`);
    for (const item of [...LUCKY_COLORS, ...LUCKY_OBJECTS]) {
      assert.ok(item.length > 0, "empty lucky entry");
    }
    for (const pool of [LUCKY_COLORS, LUCKY_OBJECTS]) assert.deepEqual(dupes(pool), []);
  });

  test("HEXAGRAMS: at least 12, familiar 2–3 character names, short trends", () => {
    assert.ok(HEXAGRAMS.length >= 12, `only ${HEXAGRAMS.length} hexagrams`);
    assert.equal(new Set(HEXAGRAMS.map((entry) => entry.gua)).size, HEXAGRAMS.length, "duplicate hexagram names");
    for (const { gua, trend } of HEXAGRAMS) {
      assert.ok(chars(gua) >= 2 && chars(gua) <= 3, `hexagram name should be 2–3 characters: ${gua}`);
      assert.ok(trend.length > 0 && chars(trend) <= 8, `hexagram trend should be short: ${trend}`);
    }
  });
});

// ---------------------------------------------------------------------------
// Local date / clock keys and title truncation
// ---------------------------------------------------------------------------

describe("localDateKey and localClockKey", () => {
  test("use local getters, zero-padded, and never slip to another day", () => {
    assert.equal(localDateKey(new Date(2026, 0, 5, 9, 7)), "2026-01-05");
    assert.equal(localClockKey(new Date(2026, 0, 5, 9, 7)), "09:07");
    assert.equal(localDateKey(new Date(2026, 11, 17, 23, 59)), "2026-12-17");
    assert.equal(localClockKey(new Date(2026, 11, 17, 23, 59)), "23:59");
    assert.equal(localClockKey(new Date(2026, 11, 17, 0, 0)), "00:00");
    // Just after local midnight is already the new local day, whatever UTC (toISOString) would say.
    const afterMidnight = new Date(2026, 0, 1, 0, 30);
    assert.equal(localDateKey(afterMidnight), "2026-01-01");
    assert.equal(localClockKey(afterMidnight), "00:30");
  });
});

describe("truncateTitle", () => {
  test("keeps titles up to 14 code points and adds an ellipsis only when longer", () => {
    const exactly14 = "一二三四五六七八九十一二三四";
    assert.equal(chars(exactly14), 14);
    assert.equal(truncateTitle(exactly14), exactly14, "exactly 14 characters are unchanged");
    assert.equal(truncateTitle("短标题"), "短标题");
    const fifteen = "一二三四五六七八九十一二三四五";
    assert.equal(truncateTitle(fifteen), "一二三四五六七八九十一二三四…");
    assert.equal(truncateTitle("一二三四五六七八九十", 4), "一二三四…");
  });

  test("counts code points, not UTF-16 units", () => {
    assert.equal(truncateTitle("😀".repeat(15)), `${"😀".repeat(14)}…`);
    assert.equal(truncateTitle("好😀".repeat(8)), `${"好😀".repeat(7)}…`);
    assert.equal(truncateTitle("😀".repeat(14)), "😀".repeat(14));
  });
});

// ---------------------------------------------------------------------------
// readyTasks
// ---------------------------------------------------------------------------

describe("readyTasks", () => {
  test("no tasks means nothing is ready", () => {
    assert.deepEqual(readyTasks([], [], DATE, CLOCK), []);
  });

  test("open, started tasks are ready; done, dropped and future ones are not", () => {
    const tasks = [
      makeTask({ id: "open", number: 1, title: "待做" }),
      makeTask({ id: "done", number: 2, title: "已完成", done_at: 1000 }),
      makeTask({ id: "dropped", number: 3, title: "已放弃", dropped: true }),
      makeTask({ id: "future", number: 4, title: "以后再说", start: "2026-12-18" }),
      makeTask({ id: "past", number: 5, title: "早就该做", start: "2026-12-16" }),
      makeTask({ id: "today-open", number: 6, title: "今天开始", start: DATE }),
      makeTask({ id: "today-early", number: 7, title: "今天九点", start: DATE, start_time: "09:00" }),
      makeTask({ id: "today-now", number: 8, title: "今天十点", start: DATE, start_time: CLOCK }),
      makeTask({ id: "today-late", number: 9, title: "今天十一点", start: DATE, start_time: "11:00" }),
      makeTask({ id: "future-time", number: 10, title: "明天九点", start: "2026-12-18", start_time: "09:00" }),
    ];
    assert.deepEqual(ids(readyTasks(tasks, [], DATE, CLOCK)), [
      "open",
      "past",
      "today-open",
      "today-early",
      "today-now",
    ]);
  });

  test("without a status, paused is not consulted; a status of paused is", () => {
    // 1.0.822 data has no derived status; `paused` comes with the newer, status-carrying data.
    const oldShape = [makeTask({ id: "old-paused", number: 1, title: "暂停", paused: true })];
    assert.deepEqual(ids(readyTasks(oldShape, [], DATE, CLOCK)), ["old-paused"]);

    const newShape = [
      makeTask({ id: "new-paused", number: 1, title: "暂停", paused: true, status: "paused" }),
      makeTask({ id: "new-ready", number: 2, title: "可做", status: "ready" }),
    ];
    assert.deepEqual(ids(readyTasks(newShape, [], DATE, CLOCK)), ["new-ready"]);
  });

  test("a task waits until every predecessor has ended; a missing predecessor does not block", () => {
    const tasks = [
      makeTask({ id: "a", number: 1, title: "前置已做", done_at: 1000 }),
      makeTask({ id: "b", number: 2, title: "前置已弃", dropped: true }),
      makeTask({ id: "c", number: 3, title: "前置未做" }),
      makeTask({ id: "after-done", number: 4, title: "等已做" }),
      makeTask({ id: "after-dropped", number: 5, title: "等已弃" }),
      makeTask({ id: "after-open", number: 6, title: "等未做" }),
      makeTask({ id: "after-missing", number: 7, title: "等不存在" }),
      makeTask({ id: "after-two", number: 8, title: "等两件" }),
    ];
    const dependencies: FortuneDependency[] = [
      { before: "a", after: "after-done" },
      { before: "b", after: "after-dropped" },
      { before: "c", after: "after-open" },
      { before: "ghost", after: "after-missing" },
      { before: "a", after: "after-two" },
      { before: "c", after: "after-two" },
    ];
    assert.deepEqual(ids(readyTasks(tasks, dependencies, DATE, CLOCK)), [
      "c", // 3: open; being someone's predecessor doesn't stop it
      "after-done", // 4: predecessor finished
      "after-dropped", // 5: predecessor given up counts as ended
      "after-missing", // 7: the predecessor isn't in the data, so it can't block
    ]);
  });

  test("a repeating predecessor blocks only once its next occurrence has begun", () => {
    const repeat = REPEAT_DAILY;
    const repeating = (id: string, over: Partial<FortuneTask> = {}): FortuneTask =>
      makeTask({
        id,
        number: 1,
        title: `重复 ${id}`,
        due: { date: "2026-12-18", repeat },
        completions: { count: 2, last: "2026-12-17" },
        ...over,
      });
    const successor = makeTask({ id: "after", number: 99, title: "后续" });
    const readyWith = (before: FortuneTask, today = DATE, clock = CLOCK): string[] =>
      ids(readyTasks([before, successor], [{ before: before.id, after: "after" }], today, clock));

    // Done today and due tomorrow: the next occurrence has not begun, so the successor can go.
    assert.deepEqual(readyWith(repeating("r-next")), ["r-next", "after"]);
    // Due today or earlier: the occurrence has begun, so it holds the successor up.
    assert.deepEqual(readyWith(repeating("r-today", { due: { date: DATE, repeat } })), ["r-today"]);
    assert.deepEqual(readyWith(repeating("r-overdue", { due: { date: "2026-12-15", repeat } })), ["r-overdue"]);
    // A future start delays the next occurrence the same way (the predecessor itself hasn't
    // started either); a start already reached begins it and holds the successor up.
    assert.deepEqual(
      readyWith(repeating("r-start-future", { due: { date: "2026-12-20", repeat }, start: "2026-12-19" })),
      ["after"],
    );
    assert.deepEqual(
      readyWith(repeating("r-start-time", { due: { date: "2026-12-20", repeat }, start: DATE, start_time: "11:00" })),
      ["after"],
    );
    assert.deepEqual(
      readyWith(repeating("r-start-now", { due: { date: "2026-12-20", repeat }, start: DATE, start_time: "09:00" })),
      ["r-start-now"],
    );
    assert.deepEqual(
      readyWith(repeating("r-start-day", { due: { date: "2026-12-20", repeat }, start: DATE })),
      ["r-start-day"],
    );

    // Never done: a repeating task still blocks, even with its next due date ahead (as NextTodo).
    assert.deepEqual(readyWith(repeating("r-new", { completions: null })), ["r-new"]);
    assert.deepEqual(readyWith(repeating("r-no-completions", { completions: undefined })), ["r-no-completions"]);
    // A start-less repeating task with no due date is conservatively still blocking.
    assert.deepEqual(readyWith(repeating("r-nodue", { due: { repeat } })), ["r-nodue"]);
    // A non-repeating task still blocks until it ends, whatever its due date says.
    assert.deepEqual(
      readyWith(makeTask({ id: "plain", number: 1, title: "不重复", due: { date: "2026-12-20" } })),
      ["plain"],
    );
    // Ended repeating predecessors don't block, finished or given up.
    assert.deepEqual(readyWith(repeating("r-done", { done_at: 1000 })), ["after"]);
    assert.deepEqual(readyWith(repeating("r-dropped", { dropped: true, done_at: 1000 })), ["after"]);
  });

  test("real app fixture: #44 (repeating, due tomorrow) lets #45 go; #39 (due today) holds #42", () => {
    // On 2026-12-17: #39 (due today) still holds #42; #44 (done today, due tomorrow) does not hold #45.
    assert.deepEqual(ids(readyTasks(REAL_TASKS, REAL_DEPS, "2026-12-17", "10:00")), ["t39", "t44", "t45"]);
    // The day before, neither repeating predecessor's next occurrence has begun: both followers are ready.
    assert.deepEqual(ids(readyTasks(REAL_TASKS, REAL_DEPS, "2026-12-16", "10:00")), [
      "t39",
      "t42",
      "t44",
      "t45",
    ]);
    // From 12-18 on, both next occurrences are under way: both followers wait.
    assert.deepEqual(ids(readyTasks(REAL_TASKS, REAL_DEPS, "2026-12-18", "10:00")), ["t39", "t44"]);
    assert.deepEqual(ids(readyTasks(REAL_TASKS, REAL_DEPS, "2026-12-19", "10:00")), ["t39", "t44"]);
  });

  test("a status string is trusted as the host's derived status", () => {
    const tasks = [
      makeTask({ id: "ready", number: 1, title: "可做", status: "ready" }),
      makeTask({ id: "waiting", number: 2, title: "等待", status: "waiting" }),
      makeTask({ id: "paused", number: 3, title: "暂停", status: "paused", paused: true }),
      makeTask({ id: "done", number: 4, title: "完成", status: "done", done_at: 1000 }),
      makeTask({ id: "dropped", number: 5, title: "放弃", status: "dropped", dropped: true }),
      // Even when the other fields look "not yet", the derived status wins.
      makeTask({ id: "ready-future", number: 6, title: "状态为准", status: "ready", start: "2027-01-01" }),
    ];
    const dependencies: FortuneDependency[] = [{ before: "waiting", after: "ready-future" }];
    assert.deepEqual(ids(readyTasks(tasks, dependencies, DATE, CLOCK)), ["ready", "ready-future"]);
  });

  test("a status of ready does not resurrect a finished or dropped task", () => {
    const tasks = [
      makeTask({ id: "done", number: 1, title: "完成", status: "ready", done_at: 1000 }),
      makeTask({ id: "dropped", number: 2, title: "放弃", status: "ready", dropped: true }),
    ];
    assert.deepEqual(readyTasks(tasks, [], DATE, CLOCK), []);
  });

  test("the status path ignores repeating fields and dependencies entirely", () => {
    const repeat = REPEAT_DAILY;
    const tasks = [
      makeTask({
        id: "r-today",
        number: 1,
        title: "今天到期",
        due: { date: DATE, repeat },
        completions: { count: 4, last: "2026-12-16" },
        status: "waiting",
      }),
      makeTask({
        id: "r-tomorrow",
        number: 2,
        title: "明天到期",
        due: { date: "2026-12-18", repeat },
        completions: { count: 4, last: DATE },
        status: "ready",
      }),
      makeTask({ id: "after-today", number: 3, title: "等今天", status: "ready" }),
      makeTask({ id: "after-tomorrow", number: 4, title: "等明天", status: "waiting" }),
    ];
    const dependencies: FortuneDependency[] = [
      { before: "r-today", after: "after-today" },
      { before: "r-tomorrow", after: "after-tomorrow" },
    ];
    // Host statuses win: after-today is ready although its repeating predecessor is waiting,
    // and after-tomorrow waits although its repeating predecessor's status says ready.
    assert.deepEqual(ids(readyTasks(tasks, dependencies, DATE, CLOCK)), ["r-tomorrow", "after-today"]);
  });

  test("the status path and the computed path agree on the same simple set", () => {
    const base = [
      makeTask({ id: "a", number: 1, title: "甲" }),
      makeTask({ id: "b", number: 2, title: "乙", done_at: 1000 }),
      makeTask({ id: "c", number: 3, title: "丙", start: "2026-12-18" }),
      makeTask({ id: "d", number: 4, title: "丁" }),
      makeTask({ id: "e", number: 5, title: "戊", dropped: true }),
    ];
    const dependencies: FortuneDependency[] = [{ before: "a", after: "d" }];
    const computed = readyTasks(base, dependencies, DATE, CLOCK);
    // The host would derive exactly these statuses for the same moment.
    const hostStatus: Record<string, string> = { a: "ready", b: "done", c: "waiting", d: "waiting", e: "dropped" };
    const withStatus = base.map((task) => ({ ...task, status: hostStatus[task.id] }));
    assert.deepEqual(ids(computed), ["a"]);
    assert.deepEqual(ids(readyTasks(withStatus, dependencies, DATE, CLOCK)), ids(computed));
  });

  test("sorts by number then id, whatever the input order, and leaves the inputs alone", () => {
    const tasks = [
      makeTask({ id: "z", number: 2, title: "二" }),
      makeTask({ id: "a", number: 2, title: "二" }),
      makeTask({ id: "m", number: 1, title: "一" }),
      makeTask({ id: "b", number: 3, title: "三" }),
    ];
    const dependencies: FortuneDependency[] = [{ before: "m", after: "b" }];
    const tasksBefore = structuredClone(tasks);
    const depsBefore = structuredClone(dependencies);

    assert.deepEqual(ids(readyTasks(tasks, dependencies, DATE, CLOCK)), ["m", "a", "z"]);
    assert.deepEqual(tasks, tasksBefore);
    assert.deepEqual(dependencies, depsBefore);

    const shuffled = [tasks[2], tasks[0], tasks[3], tasks[1]];
    assert.deepEqual(ids(readyTasks(shuffled, dependencies, DATE, CLOCK)), ["m", "a", "z"]);
  });
});

// ---------------------------------------------------------------------------
// buildFortune: real tasks
// ---------------------------------------------------------------------------

// The ready ones here are t-alpha, t-beta and t-gamma; t-blocked waits for t-gamma;
// the others have ended or haven't started yet.
const LONG_TITLE = "把毕业论文的第三章初稿写完并交给导师看看";
const TASKS: FortuneTask[] = [
  makeTask({ id: "t-alpha", number: 1, title: "写开题报告" }),
  makeTask({ id: "t-beta", number: 2, title: LONG_TITLE }),
  makeTask({ id: "t-gamma", number: 3, title: "回三封邮件" }),
  makeTask({ id: "t-done", number: 4, title: "已经做完的事", done_at: 2000 }),
  makeTask({ id: "t-future", number: 5, title: "下个月再说", start: "2027-03-01" }),
  makeTask({ id: "t-dropped", number: 6, title: "放弃的事", dropped: true }),
  makeTask({ id: "t-blocked", number: 7, title: "等前置的事" }),
];
const DEPS: FortuneDependency[] = [{ before: "t-gamma", after: "t-blocked" }];
const READY_IDS = ["t-alpha", "t-beta", "t-gamma"];
const titleOf = (id: string): string => TASKS.find((task) => task.id === id)!.title;

describe("buildFortune with real tasks", () => {
  test("宜[0] names a ready task; the lucky task is a different ready one when there are 2+", () => {
    for (const date of DATES) {
      for (const style of STYLES) {
        const result = buildFortune({ date, style, tasks: TASKS, dependencies: DEPS, clock: CLOCK });

        const yiTask = READY_IDS.find((id) => result.yi[0] === `推进《${truncateTitle(titleOf(id))}》`);
        assert.ok(yiTask, `${date} ${style}: 宜[0] should name a ready task, got ${result.yi[0]}`);

        assert.ok(result.yi.length >= 2 && result.yi.length <= 3, `${date}: 宜 count ${result.yi.length}`);
        assert.ok(result.ji.length >= 1 && result.ji.length <= 2, `${date}: 忌 count ${result.ji.length}`);

        assert.ok(result.luckyTask, "a lucky task should exist when a ready task does");
        assert.ok(READY_IDS.includes(result.luckyTask.id), `not a ready task: ${result.luckyTask.id}`);
        assert.equal(result.luckyTask.title, titleOf(result.luckyTask.id), "the lucky task keeps its whole title");
        assert.notEqual(result.luckyTask.id, yiTask, "with 2+ ready tasks the two picks must differ");

        // The rest of 宜 and all of 忌 come from this style's own pools, with no duplicates.
        assert.ok(result.yi.slice(1).every((item) => YI[style].includes(item)));
        assert.ok(result.ji.every((item) => JI[style].includes(item)));
        assert.equal(new Set(result.yi).size, result.yi.length, `duplicate in 宜: ${result.yi.join(" / ")}`);
        assert.equal(new Set(result.ji).size, result.ji.length, `duplicate in 忌: ${result.ji.join(" / ")}`);
      }
    }
  });

  test("with exactly one ready task, 宜[0] and the lucky task are both that task", () => {
    const tasks = [
      makeTask({ id: "only", number: 1, title: "只此一件" }),
      makeTask({ id: "later", number: 2, title: "还没轮到的", start: "2027-01-01" }),
    ];
    for (const date of DATES.slice(0, 5)) {
      for (const style of STYLES) {
        const result = buildFortune({ date, style, tasks, clock: CLOCK });
        assert.equal(result.yi[0], "推进《只此一件》");
        assert.deepEqual(result.luckyTask, { id: "only", title: "只此一件" });
      }
    }
  });

  test("a long title in 宜 is cut to 14 code points + …; 14 exactly is untouched; code points count", () => {
    const build = (title: string): FortuneResult =>
      buildFortune({
        date: DATE,
        style: "gentle",
        tasks: [makeTask({ id: "one", number: 1, title })],
        clock: CLOCK,
      });

    const long = build(LONG_TITLE);
    assert.equal(long.yi[0], `推进《${Array.from(LONG_TITLE).slice(0, 14).join("")}…》`);
    assert.equal(long.luckyTask?.title, LONG_TITLE, "the lucky task's own title stays whole");

    const exactly14 = "一二三四五六七八九十一二三四";
    assert.equal(build(exactly14).yi[0], `推进《${exactly14}》`);

    const emoji = "😀".repeat(15);
    assert.equal(build(emoji).yi[0], `推进《${"😀".repeat(14)}…》`);
  });

  test("with no ready task, 宜 comes only from the pool and luckyTask is null", () => {
    const tasks = [
      makeTask({ id: "done", number: 1, title: "做完了", done_at: 1000 }),
      makeTask({ id: "dropped", number: 2, title: "放弃了", dropped: true }),
      makeTask({ id: "future", number: 3, title: "以后", start: "2027-01-01" }),
      makeTask({ id: "blocked", number: 4, title: "等着的" }),
    ];
    const dependencies: FortuneDependency[] = [{ before: "future", after: "blocked" }];
    for (const date of DATES) {
      for (const style of STYLES) {
        const result = buildFortune({ date, style, tasks, dependencies, clock: CLOCK });
        assert.equal(result.luckyTask, null);
        assert.ok(result.yi.length >= 2 && result.yi.length <= 3);
        assert.ok(result.yi.every((item) => !item.startsWith("推进《")), `unexpected task phrase in ${result.yi}`);
        assert.ok(result.yi.every((item) => YI[style].includes(item)));
        assert.ok(result.ji.every((item) => JI[style].includes(item)));
        // With no ready task the result is the same as with no tasks at all.
        assert.deepEqual(result, buildFortune({ date, style, clock: CLOCK }));
      }
    }
  });

  test("empty or missing tasks still give a complete fortune", () => {
    for (const style of STYLES) {
      const empty = buildFortune({ date: DATE, style, tasks: [], dependencies: [], clock: CLOCK });
      assert.deepEqual(empty, buildFortune({ date: DATE, style, clock: CLOCK }));
      assert.equal(empty.luckyTask, null);
      assert.ok(empty.yi.length >= 2 && empty.yi.length <= 3);
      assert.ok(empty.ji.length >= 1 && empty.ji.length <= 2);
      assert.ok(empty.score >= empty.tier.min && empty.score <= empty.tier.max);
      assert.ok(empty.hexagram.gua.length > 0 && empty.hexagram.trend.length > 0);
      assert.ok(empty.luckyColor.length > 0 && empty.luckyObject.length > 0);
      assert.ok(empty.verse.length > 0);
    }
  });

  test("tasks carrying a derived status use it (newer API shape)", () => {
    const tasks: FortuneTask[] = [
      makeTask({ id: "s-ready", number: 1, title: "状态可做", status: "ready" }),
      makeTask({ id: "s-waiting", number: 2, title: "状态等待", status: "waiting" }),
      makeTask({ id: "s-paused", number: 3, title: "状态暂停", status: "paused" }),
      makeTask({ id: "s-done", number: 4, title: "状态完成", status: "done", done_at: 1000 }),
    ];
    const result = buildFortune({ date: DATE, style: "gentle", tasks, clock: CLOCK });
    assert.equal(result.yi[0], "推进《状态可做》");
    assert.deepEqual(result.luckyTask, { id: "s-ready", title: "状态可做" });
  });

  test("the real repeating-predecessor fixture feeds 宜 and the lucky task correctly", () => {
    const titleOfReal = (id: string): string => REAL_TASKS.find((task) => task.id === id)!.title;
    // #42 (做错题) waits on #39 all three days; #45 is ready on 12-17 only, since #44's next
    // occurrence begins on 12-18.
    const readyIdsByDay: Record<string, string[]> = {
      "2026-12-17": ["t39", "t44", "t45"],
      "2026-12-18": ["t39", "t44"],
      "2026-12-19": ["t39", "t44"],
    };
    for (const [date, readyIds] of Object.entries(readyIdsByDay)) {
      const phrases = readyIds.map((id) => `推进《${truncateTitle(titleOfReal(id))}》`);
      for (const style of STYLES) {
        const result = buildFortune({ date, style, tasks: REAL_TASKS, dependencies: REAL_DEPS, clock: CLOCK });
        assert.ok(phrases.includes(result.yi[0]), `${date}: 宜[0] = ${result.yi[0]}`);
        assert.ok(result.luckyTask, `${date}: a lucky task should exist`);
        assert.ok(readyIds.includes(result.luckyTask.id), `${date}: lucky task ${result.luckyTask.id} isn't ready`);
        assert.equal(result.luckyTask.title, titleOfReal(result.luckyTask.id));
        // 做错题 waits on #39 the whole time, so it is never offered; on 12-18 #45 waits too.
        assert.ok(!result.yi[0].includes("做错题"));
        assert.notEqual(result.luckyTask.id, "t42");
        if (date !== "2026-12-17") {
          assert.notEqual(result.luckyTask.id, "t45");
          assert.ok(!result.yi[0].includes("清游戏日常（下午）"));
        }
      }
    }
  });

  test("the clock only decides whether a task starting today has started", () => {
    const tasks = [
      makeTask({ id: "morning", number: 1, title: "上午的事", start: DATE, start_time: "09:00" }),
      makeTask({ id: "evening", number: 2, title: "晚上的事", start: DATE, start_time: "20:00" }),
    ];
    const morning = buildFortune({ date: DATE, style: "gentle", tasks, clock: "10:00" });
    assert.equal(morning.yi[0], "推进《上午的事》");
    assert.equal(morning.luckyTask?.id, "morning");

    const night = buildFortune({ date: DATE, style: "gentle", tasks, clock: "21:00" });
    assert.ok(night.luckyTask && ["morning", "evening"].includes(night.luckyTask.id));

    const beforeStart = buildFortune({ date: DATE, style: "gentle", tasks, clock: "08:30" });
    assert.equal(beforeStart.luckyTask, null);
    assert.ok(beforeStart.yi.every((item) => !item.startsWith("推进《")));
  });

  test("clock defaults to the current local HH:MM", () => {
    // 00:00 has always been reached by now, whatever the current local time is.
    const tasks = [makeTask({ id: "today", number: 1, title: "今天的事", start: DATE, start_time: "00:00" })];
    const result = buildFortune({ date: DATE, style: "gentle", tasks });
    assert.equal(result.yi[0], "推进《今天的事》");
    assert.equal(result.luckyTask?.id, "today");
  });

  test("task picks do not depend on the input order of tasks or dependencies", () => {
    const shuffledTasks = [
      TASKS[5],
      TASKS[2],
      TASKS[0],
      TASKS[6],
      TASKS[4],
      TASKS[1],
      TASKS[3],
    ];
    const shuffledDeps = [...DEPS].reverse();
    for (const date of DATES.slice(0, 6)) {
      const ordered = buildFortune({ date, style: "sharp", tasks: TASKS, dependencies: DEPS, clock: CLOCK });
      const shuffled = buildFortune({
        date,
        style: "sharp",
        tasks: shuffledTasks,
        dependencies: shuffledDeps,
        clock: CLOCK,
      });
      assert.deepEqual(shuffled, ordered, `${date}: input order changed the result`);
    }
  });

  test("the chosen tasks vary from day to day", () => {
    const yiPicks = new Set<string>();
    const luckyPicks = new Set<string>();
    for (const date of DATES) {
      const result = buildFortune({ date, style: "gentle", tasks: TASKS, dependencies: DEPS, clock: CLOCK });
      yiPicks.add(result.yi[0]);
      luckyPicks.add(result.luckyTask!.id);
    }
    assert.ok(yiPicks.size >= 2, `宜 picked the same task every day: ${[...yiPicks].join(", ")}`);
    assert.ok(luckyPicks.size >= 2, `lucky task was the same every day: ${[...luckyPicks].join(", ")}`);
  });

  test("does not mutate its inputs and returns fresh arrays and objects", () => {
    const tasks = structuredClone(TASKS);
    const dependencies = structuredClone(DEPS);
    const tasksBefore = structuredClone(tasks);
    const depsBefore = structuredClone(dependencies);

    const first = buildFortune({ date: DATE, style: "gentle", tasks, dependencies, clock: CLOCK });
    assert.deepEqual(tasks, tasksBefore, "tasks were changed");
    assert.deepEqual(dependencies, depsBefore, "dependencies were changed");

    // Mutating the returned result must not reach the content pools, the tasks or a later call.
    first.yi.push("被改掉的宜");
    first.ji.length = 0;
    first.hexagram.gua = "被改掉的卦";
    first.luckyTask!.title = "被改掉的标题";

    const second = buildFortune({ date: DATE, style: "gentle", tasks, dependencies, clock: CLOCK });
    assert.ok(!second.yi.includes("被改掉的宜"));
    assert.ok(second.ji.length >= 1);
    assert.notEqual(second.hexagram.gua, "被改掉的卦");
    assert.notEqual(second.luckyTask!.title, "被改掉的标题");
    assert.deepEqual(second, buildFortune({ date: DATE, style: "gentle", tasks: TASKS, dependencies: DEPS, clock: CLOCK }));
    assert.ok(HEXAGRAMS.every((entry) => entry.gua !== "被改掉的卦"), "the hexagram pool was changed");
  });
});

// ---------------------------------------------------------------------------
// Determinism and style
// ---------------------------------------------------------------------------

const coreOf = (result: FortuneResult): string =>
  JSON.stringify([
    result.tier,
    result.score,
    result.hexagram,
    result.luckyColor,
    result.luckyNumber,
    result.luckyObject,
  ]);

describe("determinism", () => {
  test("same date, style, tasks and clock give a deep-equal result every time (30 runs)", () => {
    for (const style of STYLES) {
      const first = buildFortune({ date: DATE, style, tasks: TASKS, dependencies: DEPS, clock: CLOCK });
      for (let run = 0; run < 30; run++) {
        const again = buildFortune({ date: DATE, style, tasks: TASKS, dependencies: DEPS, clock: CLOCK });
        assert.deepEqual(again, first, `${style} run ${run} differed`);
      }
    }
  });

  test("a different date gives a different fortune across 14 consecutive days", () => {
    const results = DATES.map((date) => buildFortune({ date, style: "gentle", clock: CLOCK }));
    assert.equal(results[0].date, DATE);

    // No two days share a whole fortune; and every core field set differs from the first day's.
    assert.equal(new Set(results.map((result) => JSON.stringify(result))).size, results.length);
    assert.equal(new Set(results.map(coreOf)).size, results.length);
    for (const result of results.slice(1)) {
      assert.notDeepEqual(result, results[0], `${result.date} looks the same as ${DATE}`);
    }

    // Day-to-day change shows in the score or the hexagram, not only in a pool draw.
    for (let i = 1; i < results.length; i++) {
      const previous = results[i - 1];
      const current = results[i];
      assert.ok(
        current.score !== previous.score || current.hexagram.gua !== previous.hexagram.gua,
        `${previous.date} -> ${current.date} kept both score and hexagram`,
      );
    }

    // With real tasks in the mix, all 14 days still differ.
    const withTasks = DATES.map((date) =>
      buildFortune({ date, style: "gentle", tasks: TASKS, dependencies: DEPS, clock: CLOCK }),
    );
    assert.equal(new Set(withTasks.map((result) => JSON.stringify(result))).size, withTasks.length);
  });
});

describe("style", () => {
  test("switching style changes only the verse and the 宜/忌 pools, never the core or the pick", () => {
    for (const date of DATES) {
      const gentle = buildFortune({ date, style: "gentle", tasks: TASKS, dependencies: DEPS, clock: CLOCK });
      const sharp = buildFortune({ date, style: "sharp", tasks: TASKS, dependencies: DEPS, clock: CLOCK });

      for (const field of ["tier", "score", "hexagram", "luckyColor", "luckyNumber", "luckyObject", "luckyTask"] as const) {
        assert.deepEqual(sharp[field], gentle[field], `${date}: ${field} must not depend on style`);
      }
      assert.equal(sharp.yi.length, gentle.yi.length, `${date}: 宜 count must not depend on style`);
      assert.equal(sharp.ji.length, gentle.ji.length, `${date}: 忌 count must not depend on style`);
      assert.equal(sharp.yi[0], gentle.yi[0], `${date}: the real task in 宜 must not depend on style`);

      // The style-specific items come from the matching pools.
      assert.ok(gentle.yi.slice(1).every((item) => YI.gentle.includes(item)));
      assert.ok(sharp.yi.slice(1).every((item) => YI.sharp.includes(item)));
      assert.ok(gentle.ji.every((item) => JI.gentle.includes(item)));
      assert.ok(sharp.ji.every((item) => JI.sharp.includes(item)));
      assert.ok(VERSES.gentle.includes(gentle.verse));
      assert.ok(VERSES.sharp.includes(sharp.verse));
    }
  });

  test("verse and 宜/忌 content really change with the style", () => {
    const differing = { verse: 0, yi: 0, ji: 0 };
    for (const date of DATES) {
      const gentle = buildFortune({ date, style: "gentle", clock: CLOCK });
      const sharp = buildFortune({ date, style: "sharp", clock: CLOCK });
      if (gentle.verse !== sharp.verse) differing.verse++;
      if (JSON.stringify(gentle.yi) !== JSON.stringify(sharp.yi)) differing.yi++;
      if (JSON.stringify(gentle.ji) !== JSON.stringify(sharp.ji)) differing.ji++;
      // At least one of the three always moves, so a style switch is never a no-op.
      assert.ok(
        gentle.verse !== sharp.verse ||
          JSON.stringify(gentle.yi) !== JSON.stringify(sharp.yi) ||
          JSON.stringify(gentle.ji) !== JSON.stringify(sharp.ji),
        `${date}: gentle and sharp were identical`,
      );
    }
    assert.ok(differing.verse >= 10, `verse differed on only ${differing.verse}/14 days`);
    assert.ok(differing.yi >= 10, `宜 differed on only ${differing.yi}/14 days`);
    assert.ok(differing.ji >= 10, `忌 differed on only ${differing.ji}/14 days`);
  });
});

// ---------------------------------------------------------------------------
// Tier, score, lucky number and pool counts
// ---------------------------------------------------------------------------

describe("tier, score and lucky number", () => {
  test("the score always sits inside the selected tier's range, in both styles", () => {
    for (const date of DATES) {
      for (const style of STYLES) {
        const result = buildFortune({ date, style, clock: CLOCK });
        const tier = SIGN_TIERS.find((entry) => entry.name === result.tier.name);
        assert.ok(tier, `unknown tier: ${result.tier.name}`);
        assert.deepEqual(result.tier, { name: tier.name, min: tier.min, max: tier.max });
        assert.ok(Number.isInteger(result.score), `${date}: score should be an integer`);
        assert.ok(result.score >= tier.min && result.score <= tier.max, `${date}: ${result.score} is outside ${tier.name}`);
        assert.ok(result.score >= 25 && result.score <= 100);
      }
    }
  });

  test("over a year every tier comes up in roughly its weight's share, and style never changes it", () => {
    const counts = new Map<string, number>();
    const days: string[] = [];
    for (let month = 1; month <= 12; month++) {
      const lastDay = new Date(2026, month, 0).getDate();
      for (let day = 1; day <= lastDay; day++) {
        days.push(`2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
      }
    }
    assert.equal(days.length, 365);

    for (const date of days) {
      const gentle = buildFortune({ date, style: "gentle", clock: CLOCK });
      const sharp = buildFortune({ date, style: "sharp", clock: CLOCK });
      assert.equal(sharp.tier.name, gentle.tier.name, `${date}: tier changed with style`);
      assert.equal(sharp.score, gentle.score, `${date}: score changed with style`);
      counts.set(gentle.tier.name, (counts.get(gentle.tier.name) ?? 0) + 1);
    }

    const totalWeight = SIGN_TIERS.reduce((sum, tier) => sum + tier.weight, 0);
    for (const tier of SIGN_TIERS) {
      const count = counts.get(tier.name) ?? 0;
      assert.ok(count > 0, `${tier.name} never came up in a whole year`);
      const share = count / days.length;
      const expected = tier.weight / totalWeight;
      assert.ok(Math.abs(share - expected) < 0.06, `${tier.name}: ${(share * 100).toFixed(1)}% vs weight ${(expected * 100).toFixed(1)}%`);
    }

    // Even the short 14-day window shows several different tiers.
    const shown = new Set(DATES.map((date) => buildFortune({ date, style: "gentle", clock: CLOCK }).tier.name));
    assert.ok(shown.size >= 3, `only ${shown.size} tier(s) in 14 days`);
  });

  test("lucky number is an integer from 0 to 99 and varies across dates", () => {
    const numbers = new Set<number>();
    for (let day = 1; day <= 31; day++) {
      const date = `2027-01-${String(day).padStart(2, "0")}`;
      const result = buildFortune({ date, style: "gentle", clock: CLOCK });
      assert.ok(Number.isInteger(result.luckyNumber), `${date}: lucky number should be an integer`);
      assert.ok(result.luckyNumber >= 0 && result.luckyNumber <= 99, `${date}: lucky number ${result.luckyNumber} out of range`);
      numbers.add(result.luckyNumber);
    }
    assert.ok(numbers.size >= 2, "lucky number never changes");
  });

  test("宜 has 2–3 items and 忌 1–2, in both styles, with and without ready tasks", () => {
    const taskSets: readonly (readonly FortuneTask[])[] = [[], TASKS];
    for (const date of DATES) {
      for (const style of STYLES) {
        for (const tasks of taskSets) {
          const result = buildFortune({ date, style, tasks, dependencies: DEPS, clock: CLOCK });
          assert.ok(result.yi.length >= 2 && result.yi.length <= 3, `${date} ${style}: 宜 has ${result.yi.length} items`);
          assert.ok(result.ji.length >= 1 && result.ji.length <= 2, `${date} ${style}: 忌 has ${result.ji.length} items`);
        }
      }
    }
  });
});
