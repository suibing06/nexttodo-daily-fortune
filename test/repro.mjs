// Reproduce the two reported symptoms using the real engine.
import { buildFortune } from "../src/fortune.ts";

const date = "2026-12-18";
const mk = (id, number, start = null, start_time = null) => ({
  id, number, title: `任务${number}`, done_at: null, dropped: false,
  start, start_time, due: null,
});

const deps = [];

console.log("=== 症状1：同一天、同一端，事项变化后结果是否变 ===");
const before = buildFortune({ date, style: "gentle", tasks: [mk("a", 1), mk("b", 2), mk("c", 3)], dependencies: deps, clock: "09:00" });
const after = buildFortune({ date, style: "gentle", tasks: [mk("a", 1), mk("b", 2), mk("c", 3), mk("d", 4)], dependencies: deps, clock: "09:00" });
console.log("核心(签等/气运/卦象):", before.tier.name, before.score, before.hexagram.gua, "->", after.tier.name, after.score, after.hexagram.gua);
console.log("宜第一条:", before.yi[0], "->", after.yi[0]);
console.log("幸运任务:", before.luckyTask?.title, "->", after.luckyTask?.title);

console.log("\n=== 症状2：同一天，clock 变化（某任务 10:00 才开始）===");
const timed = [mk("a", 1), mk("b", 2, date, "10:00"), mk("c", 3)];
const morning = buildFortune({ date, style: "gentle", tasks: timed, dependencies: deps, clock: "09:00" });
const noon = buildFortune({ date, style: "gentle", tasks: timed, dependencies: deps, clock: "11:00" });
console.log("核心:", morning.tier.name, morning.score, "->", noon.tier.name, noon.score);
console.log("宜第一条:", morning.yi[0], "->", noon.yi[0]);
console.log("幸运任务:", morning.luckyTask?.title, "->", noon.luckyTask?.title);

console.log("\n=== 症状3：不同端事项集合不同 ===");
const deviceA = buildFortune({ date, style: "gentle", tasks: [mk("a", 1), mk("b", 2), mk("c", 3)], dependencies: deps, clock: "09:00" });
const deviceB = buildFortune({ date, style: "gentle", tasks: [mk("x", 1), mk("y", 2)], dependencies: deps, clock: "09:00" });
console.log("核心:", deviceA.tier.name, deviceA.score, "->", deviceB.tier.name, deviceB.score);
console.log("宜第一条:", deviceA.yi[0], "->", deviceB.yi[0]);
console.log("幸运任务:", deviceA.luckyTask?.title, "->", deviceB.luckyTask?.title);

console.log("\n=== 症状4：时区导致日期不同 ===");
const utc8 = buildFortune({ date: "2026-12-18", style: "gentle", tasks: [], dependencies: [], clock: "09:00" });
const utc0 = buildFortune({ date: "2026-12-17", style: "gentle", tasks: [], dependencies: [], clock: "09:00" });
console.log("UTC+8(12/18):", utc8.tier.name, utc8.score, " UTC(12/17):", utc0.tier.name, utc0.score);
