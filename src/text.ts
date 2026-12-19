// Interface copy in Chinese and English. Fortune content (verses, do/avoid items, lucky things, task titles)
// stays Chinese in English UI; README says so. Sign names are short labels and are translated here.

export type Lang = "zh" | "en";

export type Text = {
  title: string;
  hexagram: string;
  yi: string;
  ji: string;
  luckyColor: string;
  luckyNumber: string;
  luckyObject: string;
  luckyTask: string;
  noTask: string;
  funNote: string;
  copy: string;
  copyDone: string;
  copyFailed: string;
  copyHint: string;
  copyAria: string;
  scoreAria: string;
  tierAria: string;
  openTask: string;
  panelToday: string;
  panelDo: string;
  panelHidden: string;
  settingsStyle: string;
  settingsGentle: string;
  settingsGentleHint: string;
  settingsSharp: string;
  settingsSharpHint: string;
  settingsPanel: string;
  settingsShow: string;
  settingsShowSub: string;
  settingsLink: string;
  settingsLinkSub: string;
  luckyStatic: string;
  save: string;
  saved: string;
  saveFailed: string;
  copyDo: string;
  copyAvoid: string;
  copyLuckyColor: string;
  copyLuckyNumber: string;
  copyLuckyObject: string;
  listSep: string;
};

const ZH: Text = {
  title: "今日运势",
  hexagram: "今日卦象",
  yi: "宜",
  ji: "忌",
  luckyColor: "幸运色",
  luckyNumber: "幸运数字",
  luckyObject: "幸运物",
  luckyTask: "今日幸运任务",
  noTask: "今天没有待解锁的事，先建一件想做的事吧",
  funNote: "仅供娱乐，别当真",
  copy: "复制今日运势",
  copyDone: "已复制",
  copyFailed: "复制失败，请手动选中下面的文字复制",
  copyHint: "也可以选中下面的文字，手动复制",
  copyAria: "今日运势文本",
  scoreAria: "气运值",
  tierAria: "签等",
  openTask: "打开事项",
  panelToday: "今日",
  panelDo: "宜",
  panelHidden: "今日运势 · 已隐藏",
  settingsStyle: "风格",
  settingsGentle: "温柔",
  settingsGentleHint: "治愈鼓励，给今天一点好心情",
  settingsSharp: "毒舌",
  settingsSharpHint: "扎心吐槽，但无恶意",
  settingsPanel: "「接下来」顶部面板",
  settingsShow: "在面板中显示运势",
  settingsShowSub: "关掉后只显示一行「今日运势 · 已隐藏」",
  settingsLink: "让运势关联今日待办",
  settingsLinkSub: "开启后，宜第一条和今日幸运任务会引用可做的事项，内容会随你的事项变化；默认关闭，不读取事项",
  luckyStatic: "今天适合先做一件一直拖着的事",
  save: "保存",
  saved: "已保存",
  saveFailed: "保存失败，请稍后再试",
  copyDo: "宜：",
  copyAvoid: "忌：",
  copyLuckyColor: "幸运色：",
  copyLuckyNumber: "幸运数字：",
  copyLuckyObject: "幸运物：",
  listSep: "／",
};

const EN: Text = {
  title: "Daily Fortune",
  hexagram: "Today's hexagram",
  yi: "Do",
  ji: "Avoid",
  luckyColor: "Lucky color",
  luckyNumber: "Lucky number",
  luckyObject: "Lucky object",
  luckyTask: "Today's lucky task",
  noTask: "Nothing unlocked today — add one thing you'd like to do.",
  funNote: "Just for fun — don't take it seriously",
  copy: "Copy today's fortune",
  copyDone: "Copied",
  copyFailed: "Couldn't copy — select the text below and copy it manually",
  copyHint: "Or select the text below and copy it yourself",
  copyAria: "Today's fortune text",
  scoreAria: "Luck score",
  tierAria: "Fortune rating",
  openTask: "Open task",
  panelToday: "Today",
  panelDo: "Do:",
  panelHidden: "Daily Fortune · Hidden",
  settingsStyle: "Style",
  settingsGentle: "Gentle",
  settingsGentleHint: "Kind words and a little encouragement for today",
  settingsSharp: "Sharp",
  settingsSharpHint: "Snarky and to the point, but never mean",
  settingsPanel: "“Next” panel",
  settingsShow: "Show fortune in the panel",
  settingsShowSub: "When off, only “Daily Fortune · Hidden” is shown",
  settingsLink: "Link the fortune to today's tasks",
  settingsLinkSub: "When on, the first Do item and the lucky task use ready tasks, so they change with your tasks. Off by default; tasks aren't read while off.",
  luckyStatic: "Today's a good day to finally do that thing you keep putting off.",
  save: "Save",
  saved: "Saved",
  saveFailed: "Couldn't save — please try again",
  copyDo: "Do: ",
  copyAvoid: "Avoid: ",
  copyLuckyColor: "Lucky color: ",
  copyLuckyNumber: "Lucky number: ",
  copyLuckyObject: "Lucky object: ",
  listSep: " / ",
};

export const langOf = (): Lang => (nt.context.language === "en" ? "en" : "zh");

export function say(lang: Lang = langOf()): Text {
  return lang === "en" ? EN : ZH;
}

const TIER_EN: Record<string, string> = {
  上上签: "Supreme",
  上签: "Great",
  中上签: "Good",
  中签: "Fair",
  需留意: "Careful",
};

/** A sign's name in the interface language; an unknown name is shown as it is. */
export function tierLabel(name: string, lang: Lang): string {
  return lang === "en" ? (TIER_EN[name] ?? name) : name;
}

/** Visual tier for the panel badge: colour rank, star count and icon shape. Decorative only —
 *  the tier name stays the source of truth. */
export type TierStyle = { rank: "supreme" | "great" | "good" | "fair" | "careful"; stars: number; icon: "star" | "slip" | "down" };
const TIER_STYLE: Record<string, TierStyle> = {
  上上签: { rank: "supreme", stars: 3, icon: "star" },
  上签: { rank: "great", stars: 2, icon: "star" },
  中上签: { rank: "good", stars: 1, icon: "slip" },
  中签: { rank: "fair", stars: 2, icon: "slip" },
  需留意: { rank: "careful", stars: 0, icon: "down" },
};

export function tierStyle(name: string): TierStyle {
  return TIER_STYLE[name] ?? { rank: "fair", stars: 0, icon: "slip" };
}

const WEEKDAYS: Record<Lang, string[]> = {
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Splits a local `YYYY-MM-DD` key into numbers, without going through UTC. */
export function dateParts(dateKey: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month, day };
}

/** A local noon for a `YYYY-MM-DD` key, so weekday lookups never slip across a day boundary. */
export function dateForKey(dateKey: string): Date {
  const { year, month, day } = dateParts(dateKey);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/** The date line under the title: `12 月 17 日 · 周四` or `Dec 17 · Thu`. */
export function dateHeading(dateKey: string, lang: Lang): string {
  const { month, day } = dateParts(dateKey);
  const weekday = WEEKDAYS[lang][dateForKey(dateKey).getDay()];
  if (lang === "en") return `${MONTHS_EN[month - 1]} ${day} · ${weekday}`;
  return `${month} 月 ${day} 日 · ${weekday}`;
}

/** The first line of the copied text: `12/17 周四 · 上上签 · 气运 87`. */
export function copyHeader(dateKey: string, tier: string, score: number, lang: Lang): string {
  const { month, day } = dateParts(dateKey);
  const weekday = WEEKDAYS[lang][dateForKey(dateKey).getDay()];
  const name = tierLabel(tier, lang);
  if (lang === "en") return `${month}/${day} ${weekday} · ${name} · Luck ${score}`;
  return `${month}/${day} ${weekday} · ${name} · 气运 ${score}`;
}
