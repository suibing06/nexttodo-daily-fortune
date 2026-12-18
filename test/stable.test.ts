// Stability tests for the default, task-free fortune (v1.1.0).
// The engine stays pure; no DOM or host `nt` is needed here.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { defaultConfig, normalizeConfig } from "../src/config.ts";
import { YI } from "../src/data/fortune.ts";
import type { FortuneStyle } from "../src/data/fortune.ts";
import { buildFortune, truncateTitle } from "../src/fortune.ts";
import type { FortuneDependency, FortuneResult, FortuneTask } from "../src/fortune.ts";

const DATE = "2026-12-18";
const CLOCK = "09:00";
const STYLES: readonly FortuneStyle[] = ["gentle", "sharp"];

const task = (
  id: string,
  number: number,
  title: string,
  over: Partial<FortuneTask> = {},
): FortuneTask => ({
  id,
  number,
  title,
  done_at: null,
  dropped: false,
  start: null,
  ...over,
});

// Three different ready sets, including one with a task that only starts at 10:00.
const SET_A: FortuneTask[] = [
  task("a1", 1, "任务一"),
  task("a2", 2, "任务二"),
  task("a3", 3, "任务三"),
];
const SET_B: FortuneTask[] = [
  task("b1", 1, "另一件事"),
  task("b2", 2, "办一场班级分享会，要准备讲稿和幻灯片"),
];
const SET_LATE: FortuneTask[] = [
  task("l1", 1, "晚点才开始的事", { start: DATE, start_time: "10:00" }),
];
const DEPS: FortuneDependency[] = [{ before: "a1", after: "a3" }];

const core = (r: FortuneResult) => ({
  date: r.date,
  tier: r.tier,
  score: r.score,
  hexagram: r.hexagram,
  luckyColor: r.luckyColor,
  luckyNumber: r.luckyNumber,
  luckyObject: r.luckyObject,
});

describe("linkTasks=false: the stable default", () => {
  test("same day and style: deep-equal across task sets, dependencies and clocks", () => {
    for (const style of STYLES) {
      const baseline = buildFortune({
        date: DATE,
        style,
        clock: "09:00",
        tasks: [],
        dependencies: [],
        linkTasks: false,
      });
      const variants = [
        { tasks: SET_A, dependencies: DEPS, clock: "09:00" },
        { tasks: SET_B, dependencies: [], clock: "11:00" },
        { tasks: SET_LATE, dependencies: [], clock: "08:30" },
      ];
      for (const variant of variants) {
        const result = buildFortune({ date: DATE, style, linkTasks: false, ...variant });
        assert.deepEqual(result, baseline, `${style}: the slip must not depend on tasks or the clock`);
      }
    }
  });

  test("adding, removing or clearing tasks changes nothing, not even one 宜 item", () => {
    for (const style of STYLES) {
      const withTasks = buildFortune({
        date: DATE,
        style,
        tasks: SET_A,
        dependencies: DEPS,
        clock: "21:00",
        linkTasks: false,
      });
      const noTasks = buildFortune({
        date: DATE,
        style,
        tasks: [],
        dependencies: [],
        clock: "08:00",
        linkTasks: false,
      });
      const omittedTasks = buildFortune({ date: DATE, style, clock: "11:00", linkTasks: false });
      assert.deepEqual(withTasks, noTasks);
      assert.deepEqual(omittedTasks, noTasks);
      assert.equal(noTasks.luckyTask, null);
      assert.ok(noTasks.yi.length >= 2 && noTasks.yi.length <= 3);
      assert.ok(noTasks.yi.every((item) => YI[style].includes(item)), "宜 comes only from the pool");
    }
  });

  test("style still changes only the verse and 宜/忌, never the stable core", () => {
    const gentle = buildFortune({
      date: DATE,
      style: "gentle",
      tasks: SET_A,
      clock: "09:00",
      linkTasks: false,
    });
    const sharp = buildFortune({
      date: DATE,
      style: "sharp",
      tasks: SET_B,
      clock: "21:00",
      linkTasks: false,
    });
    assert.deepEqual(core(gentle), core(sharp));
    assert.equal(gentle.luckyTask, null);
    assert.equal(sharp.luckyTask, null);
  });
});

describe("config normalization", () => {
  test("default config and old configs without linkTasks stay unlinked", () => {
    assert.equal(defaultConfig().linkTasks, false);
    assert.deepEqual(normalizeConfig({ style: "gentle", showPanel: true }), {
      style: "gentle",
      showPanel: true,
      linkTasks: false,
    });
    assert.deepEqual(normalizeConfig({ style: "sharp", showPanel: false, linkTasks: false }), {
      style: "sharp",
      showPanel: false,
      linkTasks: false,
    });
    assert.equal(normalizeConfig(null).linkTasks, false);
    assert.equal(normalizeConfig("gentle").linkTasks, false);
  });

  test("only an explicit true turns linking on", () => {
    assert.equal(normalizeConfig({ linkTasks: true }).linkTasks, true);
    assert.equal(normalizeConfig({ linkTasks: 1 }).linkTasks, false);
    assert.equal(normalizeConfig({ linkTasks: "true" }).linkTasks, false);
  });
});

describe("linkTasks=true: the opt-in keeps the original behavior", () => {
  test("宜[0] and the lucky task come from real ready tasks", () => {
    const result = buildFortune({
      date: DATE,
      style: "gentle",
      tasks: SET_A,
      dependencies: DEPS,
      clock: CLOCK,
      linkTasks: true,
    });
    assert.ok(result.luckyTask, "a ready task should be offered");
    assert.ok(
      SET_A.some((item) => result.yi[0] === `推进《${truncateTitle(item.title)}》`),
      `宜[0] should name a ready task, got ${result.yi[0]}`,
    );
    assert.notEqual(result.luckyTask.id, "a3", "a3 is blocked by a1");
  });

  test("legacy callers without the flag still link (old tests and old callers stay valid)", () => {
    const linked = buildFortune({
      date: DATE,
      style: "sharp",
      tasks: SET_A,
      dependencies: DEPS,
      clock: CLOCK,
      linkTasks: true,
    });
    const legacy = buildFortune({
      date: DATE,
      style: "sharp",
      tasks: SET_A,
      dependencies: DEPS,
      clock: CLOCK,
    });
    assert.deepEqual(legacy, linked);
  });

  test("core fields do not change between the two modes", () => {
    const stable = buildFortune({
      date: DATE,
      style: "gentle",
      tasks: SET_A,
      clock: CLOCK,
      linkTasks: false,
    });
    const linked = buildFortune({
      date: DATE,
      style: "gentle",
      tasks: SET_A,
      clock: CLOCK,
      linkTasks: true,
    });
    assert.deepEqual(core(stable), core(linked));
    assert.equal(stable.verse, linked.verse);
    assert.deepEqual(stable.ji, linked.ji);
  });
});
