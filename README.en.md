# Daily Fortune

[简体中文](README.md)

Open NextTodo each day and draw today's fortune slip: a rating, a luck score, things to do and avoid, a lucky color, number and object, a verse, and a "today's lucky task" note. By default the whole slip depends only on the local date and style, so it is identical across devices, times and task changes, and no tasks are read. Turn on "Link the fortune to today's tasks" in the settings and the first "Do" item and the lucky task point at real tasks that are ready in Next; tapping the lucky task opens it. It is for anyone who wants a small, light ritual around their to-do list — open the plugin page and it is there, with nothing to set up. You can also keep a compact version at the top of Next and switch between a Gentle and a Sharp style in the settings.

| Daily Fortune page | Top of Next panel |
| :---: | :---: |
| ![Daily Fortune page: rating, luck score, do and avoid, lucky things and today's lucky task](screenshots/01-fortune-light.png) | ![Fortune plaque at the top of Next](screenshots/02-panel-light.png) |

| Settings |
| :---: |
| ![Settings: display, style, task linking and panel switches](screenshots/03-settings-light.png) |

All three are real NextTodo screenshots in the light theme. They show the Chinese interface; the English UI translates the buttons, labels and sign names, while the fortune content stays Chinese (see Notes).

## Features

- **One slip a day, stable for the whole day**: by default no tasks are read at all — the whole slip depends only on the local date and style, so reopening, changing devices, adding or removing tasks and changing the clock all give exactly the same result. The page redraws after local midnight for the new day. Dates are built from `getFullYear()` / `getMonth()` / `getDate()`, never `toISOString()`; the date-seeded parts use FNV-1a hashing.
- **Ratings and luck score**: Supreme 90–100, Great 75–89, Good 60–74, Fair 45–59, Careful 25–44; the score always falls inside the rating's range and comes with a thin progress bar.
- **Do / Avoid**: 2–3 "Do" items and 1–2 "Avoid" items. By default all of them come from the wording pools for the chosen style and stay stable. Only when "Link the fortune to today's tasks" is on and there are ready tasks does the first "Do" item become `推进《…》` (the task title is cut to 14 characters plus an ellipsis); the rest still come from the pools.
- **Today's lucky task**: by default a fixed line `今天适合先做一件一直拖着的事` (a plain note, not a button, and no tasks are read). With linking on, another ready task is offered (different from the one in "Do" when there are at least two; the same one when there is exactly one), and tapping it calls `nt.ui.open`. If linking is on but no tasks are ready, it shows `今天没有待解锁的事，先建一件想做的事吧`.
- **Hexagram and verse**: 20 three-character hexagram names with short trends (for example `水雷屯 → 渐入佳境`); 30 Gentle verses and 30 Sharp verses.
- **Two styles**: Gentle (default, warm encouragement) or Sharp (snarky but harmless). Style changes only the verse and the wording of Do / Avoid; the rating, score, hexagram, lucky things, lucky task and real-task picks stay the same.
- **Copy**: the result is assembled as multi-line plain text in a read-only textarea that you can select and copy by hand. The button uses `nt.device.copy` when the client supports it; on 1.0.822, which has no clipboard API, it falls back to selecting the textarea without raising an error.
- **Panel at the top of Next**: one compact line, `今日 · 上上签　宜 把最小的一件先做掉` (English: `Today · Supreme` / `Do: …`). Read-only, no writes, no polling; with linking off the "Do" item comes from the pool, with linking on it can name a real task; when turned off in settings it shows only `今日运势 · 已隐藏` (`Daily Fortune · Hidden`).
- **Settings**: style (Gentle / Sharp), whether the panel shows the fortune (on by default), and whether to link the fortune to today's tasks (off by default). Saving writes `fortuneConfig` and shows "Saved".
- **Compatibility**: current stable NextTodo 1.0.822 (plugin API 1.0), with only the `read` permission (no tasks are read by default; tasks and dependencies are read only when linking is on); no network. Works in light and dark, Chinese and English, wide and narrow layouts. UI copy is bilingual; fortune content falls back to Chinese in the English UI (see Notes).
- **Tests**: `npm test` covers content sizes and lengths, determinism, style-only wording changes, rating and score ranges, ready-task rules, real-task picks and the no-ready fallback, plus the new stability tests (same-day results are deep-equal across task sets, clocks and devices with linking off; old configs upgrade cleanly; linking on keeps the original behavior); `npm run check -- --strict` reports nothing.

## Copied text format

```text
12/17 周四 · 上上签 · 气运 94
宜：推进《…》／把手机放远半小时
忌：咖啡喝太多／把话憋在心里
幸运色：雾霾蓝 幸运数字：36 幸运物：靠窗的位置
「有些好运，正在来的路上。」
```

The five lines follow the spec. The lucky task is not part of this text (open it from the page). In the English UI the first line and the labels switch to English, while the verse and content remain Chinese. The textarea is read-only; "Copy today's fortune" tries `nt.device.copy`, and when that is unavailable it selects the textarea so you can press Ctrl+C / ⌘C.

## How real tasks are chosen (optional, off by default)

The chain below runs only when "Link the fortune to today's tasks" is turned on in the settings. By default the whole slip is derived from the local date and style and no tasks are read.

- Only the `read` permission is used, reading `tasks` and `dependencies` from `nt.data()` only with linking on. The plugin never creates, changes or deletes tasks, folders or dependencies.
- Ready means: not finished (`done_at` empty), not dropped, the start time has arrived (start date is before today, or is today with no start time or a start time that has passed), and every predecessor has ended. When the data carries the host's derived status `status` (newer interfaces), `status === "ready"` is used directly (paused tasks are not ready); without `status`, the rule above is applied.
- For a repeating predecessor the plugin follows NextTodo's own "Next" behavior: a repeating predecessor that has been done at least once blocks later tasks only once its next occurrence has begun (start time reached when a start is set; otherwise its due date has arrived). A repeating predecessor that has never been done keeps blocking, as in the host. On the current account, #44 (done today, next due tomorrow) does not block #45, while #39 (this round not done yet) holds up #42, matching the host.
- Before choosing, ready tasks are sorted by task number and then picked by date hash, so a different order from `nt.data()` on the same day does not change the pick. With linking on, finishing a ready task removes it from the pool and the "Do" item / lucky task may then point at another one — that is the behavior you accept by opting in; the rating, score, hexagram and verse always stay the same.
- Checked on 2026-12-17 against the current account: the plugin found the same 12 ready tasks as `nexttodo next`, and both the "Do" item and the lucky task pointed at real tasks from that set.

## Settings

- **Style**: Gentle (default, warm encouragement) or Sharp (snarky but harmless).
- **Show fortune in the panel**: on by default; when off, `next.html` only shows `今日运势 · 已隐藏` (`Daily Fortune · Hidden`) without errors.
- **Link the fortune to today's tasks**: off by default. While off, neither page nor panel reads tasks and the whole slip is stable. While on, the first "Do" item and the lucky task point at ready tasks and follow your task changes (opting in means accepting that). The setting's subtitle says so as well.
- Saving writes `fortuneConfig` in `nt.storage` as `{ "style": "gentle" | "sharp", "showPanel": true | false, "linkTasks": true | false }`, never `null`. Old configs without `linkTasks` are read as `false`, so existing users keep the stable behavior.
- The settings dialog may show NextTodo's own "Show / Show at the top of Next" switch at the top (applies to this device only). That is the host's master switch for the panel; this plugin's switch chooses between the fortune line and the "Hidden" line inside the panel.

## Data and permissions

- The only requested permission is `read`, used to find ready tasks only when "Link the fortune to today's tasks" is on; nothing is read by default. Permissions are fixed at install time and can't be requested dynamically, so the permission remains listed while the switch is off, but `nt.data()` is never called. No `write`, `notify`, `network`, `ai`, `clipboard` or others.
- The plugin's own data is just `fortuneConfig`, written when you press Save in the settings. It never writes tasks or folders and does not create folders.
- No network, no polling, no external fonts or images. The timer on the page and panel only redraws once after local midnight.

## Notes

- **Stable by default, linking is optional**: since v1.1.0 no tasks are read by default and the whole slip depends only on the local date and style. The screenshots above are real v1.1.1 captures. Turning on the setting makes the first "Do" item and the lucky task point at real tasks.
- **English UI**: buttons, labels and rating names (Supreme / Great / Good / Fair / Careful) are translated; verses, Do / Avoid items, lucky color / number / object, hexagram and task titles remain Chinese. This is the "content falls back to Chinese" option allowed by the spec, and is stated here.
- **Luck score is 25–100**: the five rating ranges start at 25 (Careful 25–44); there is no 0–24 band.
- **The copied text omits the lucky task** to match the five-line format in the spec; the lucky task is still clickable on the page.
- **The current API has no clipboard**: NextTodo 1.0.822 uses plugin API 1.0 without `nt.device.copy`, so the primary path is the read-only textarea and manual copy; the button selects the textarea. Clients that support `nt.device.copy` get direct copying.
- **The panel is display-only**: it has no interface to open the plugin page and does not call any API that does not exist; the clickable lucky-task entry is on the plugin page.
- **Screenshots**: three are included (the page, the Next panel and the settings page), all in the light theme; dark mode and the English UI are not shown separately. The English UI shares these Chinese-interface screenshots and only translates labels and sign names.
- **Repeating tasks**: when a predecessor is a repeating task, the plugin uses the rule in "How real tasks are chosen". If NextTodo's derived-status rules change later, the host's "Next" list remains the source of truth.

## Development

```sh
npm install
npm test                         # fortune engine and content tests
npm run build                    # type-check and pack dist/plugin.zip
npm run check -- --strict        # install check and development rules
npm run dev                      # with NextTodo's developer mode, http://127.0.0.1:5174
```

Pages: `index.html` (plugin page), `next.html` (panel at the top of Next), `settings.html` (settings page). Logic: `src/fortune.ts` (deterministic engine and ready-task computation), `src/data/fortune.ts` (content library), `src/config.ts` (settings storage), `src/text.ts` (bilingual interface copy). Styles: `src/style.css`, `src/panel.css`, `src/settings.css`. See the [NextTodo plugin guide](https://juniexd.github.io/NextTodo/en/guide/plugins).

## Publishing

1. Bump `version` in `plugin.json`, commit (with `package-lock.json`).
2. `git tag -a v1.0.0 -m "What changed"` and `git push origin v1.0.0`; GitHub Actions checks and publishes a Release with `plugin.zip`.
3. To join the community list, open a PR to `plugins.json` in [nexttodo-plugins](https://github.com/JunieXD/nexttodo-plugins).
