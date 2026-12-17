# Daily Fortune

[简体中文](README.md)

Open NextTodo each day and draw today's fortune slip: a rating, a luck score, things to do and avoid, a lucky color, number and object, a verse, and one "today's lucky task". The first "Do" item and the lucky task point at real tasks that are ready in Next, and tapping the lucky task opens it. It is for anyone who wants a small, light ritual around their to-do list — open the plugin page and it is there, with nothing to set up. You can also keep a compact version at the top of Next and switch between a Gentle and a Sharp style in the settings.

| Daily Fortune (light) | Daily Fortune (dark) |
| :---: | :---: |
| ![Daily Fortune page (light): rating, luck score, do and avoid, lucky things and today's lucky task](screenshots/01-fortune-light.jpg) | ![Daily Fortune page (dark)](screenshots/02-fortune-dark.jpg) |
| **Top of Next panel** | **Settings (dark)** |
| ![Compact fortune panel at the top of Next](screenshots/03-panel-light.jpg) | ![Daily Fortune settings](screenshots/04-settings-dark.jpg) |
| **Phone layout** | All five are real NextTodo screenshots: two light, two dark, one phone |
| ![Daily Fortune on a narrow phone layout](screenshots/05-fortune-phone.jpg) | |

The screenshots show the Chinese interface. The English UI translates the buttons, labels and sign names, while the fortune content stays Chinese (see Notes).

## Features

- **One slip a day, stable for the whole day**: the rating, luck score, hexagram, lucky color / number / object and verse are seeded from the local date with FNV-1a hashing, so reopening or refreshing gives exactly the same result. The page redraws after local midnight for the new day. Dates are built from `getFullYear()` / `getMonth()` / `getDate()`, never `toISOString()`.
- **Ratings and luck score**: Supreme 90–100, Great 75–89, Good 60–74, Fair 45–59, Careful 25–44; the score always falls inside the rating's range and comes with a thin progress bar.
- **Do / Avoid**: 2–3 "Do" items and 1–2 "Avoid" items. When there are ready tasks, the first "Do" item is `推进《…》` (the task title is cut to 14 characters plus an ellipsis); the rest come from the pool for the chosen style. Without ready tasks, all items come from the pools.
- **Today's lucky task**: another ready task (different from the one in "Do" when there are at least two; the same one when there is exactly one). Tapping it calls `nt.ui.open` to open the task. With no ready tasks the card says `今天没有待解锁的事，先建一件想做的事吧`, and the rest of the fortune still works.
- **Hexagram and verse**: 20 three-character hexagram names with short trends (for example `水雷屯 → 渐入佳境`); 30 Gentle verses and 30 Sharp verses.
- **Two styles**: Gentle (default, warm encouragement) or Sharp (snarky but harmless). Style changes only the verse and the wording of Do / Avoid; the rating, score, hexagram, lucky things, lucky task and real-task picks stay the same.
- **Copy**: the result is assembled as multi-line plain text in a read-only textarea that you can select and copy by hand. The button uses `nt.device.copy` when the client supports it; on 1.0.822, which has no clipboard API, it falls back to selecting the textarea without raising an error.
- **Panel at the top of Next**: one compact line, `今日 · 上上签　宜 推进《…》` (English: `Today · Supreme` / `Do: …`). Read-only, no writes, no polling; when turned off in settings it shows only `今日运势 · 已隐藏` (`Daily Fortune · Hidden`).
- **Settings**: style (Gentle / Sharp) and whether the panel shows the fortune (on by default). Saving writes `fortuneConfig` and shows "Saved".
- **Compatibility**: current stable NextTodo 1.0.822 (plugin API 1.0), with only the `read` permission (reading tasks and dependencies); no network. Works in light and dark, Chinese and English, wide and narrow layouts. UI copy is bilingual; fortune content falls back to Chinese in the English UI (see Notes).
- **Tests**: `npm test` covers content sizes and lengths, determinism, style-only wording changes, rating and score ranges, ready-task rules, real-task picks and the no-ready fallback; `npm run check -- --strict` reports nothing.

## Copied text format

```text
12/17 周四 · 上上签 · 气运 94
宜：推进《…》／把手机放远半小时
忌：咖啡喝太多／把话憋在心里
幸运色：雾霾蓝 幸运数字：36 幸运物：靠窗的位置
「有些好运，正在来的路上。」
```

The five lines follow the spec. The lucky task is not part of this text (open it from the page). In the English UI the first line and the labels switch to English, while the verse and content remain Chinese. The textarea is read-only; "Copy today's fortune" tries `nt.device.copy`, and when that is unavailable it selects the textarea so you can press Ctrl+C / ⌘C.

## How real tasks are chosen

- Only the `read` permission is used, reading `tasks` and `dependencies` from `nt.data()`. The plugin never creates, changes or deletes tasks, folders or dependencies.
- Ready means: not finished (`done_at` empty), not dropped, the start time has arrived (start date is before today, or is today with no start time or a start time that has passed), and every predecessor has ended. When the data carries the host's derived status `status` (newer interfaces), `status === "ready"` is used directly (paused tasks are not ready); without `status`, the rule above is applied.
- For a repeating predecessor the plugin follows NextTodo's own "Next" behavior: a repeating predecessor that has been done at least once blocks later tasks only once its next occurrence has begun (start time reached when a start is set; otherwise its due date has arrived). A repeating predecessor that has never been done keeps blocking, as in the host. On the current account, #44 (done today, next due tomorrow) does not block #45, while #39 (this round not done yet) holds up #42, matching the host.
- Before choosing, ready tasks are sorted by task number and then picked by date hash, so a different order from `nt.data()` on the same day does not change the pick. Once a ready task is finished it leaves the pool; the "Do" item and the lucky task may then point at another remaining ready task, while the rating, score, hexagram and verse stay the same.
- Checked on 2026-12-17 against the current account: the plugin found the same 12 ready tasks as `nexttodo next`, and both the "Do" item and the lucky task pointed at real tasks from that set.

## Settings

- **Style**: Gentle (default, warm encouragement) or Sharp (snarky but harmless).
- **Show fortune in the panel**: on by default; when off, `next.html` only shows `今日运势 · 已隐藏` (`Daily Fortune · Hidden`) without errors.
- Saving writes `fortuneConfig` in `nt.storage` as `{ "style": "gentle" | "sharp", "showPanel": true | false }`, never `null`.
- The settings dialog may show NextTodo's own "Show / Show at the top of Next" switch at the top (applies to this device only). That is the host's master switch for the panel; this plugin's switch chooses between the fortune line and the "Hidden" line inside the panel.

## Data and permissions

- The only requested permission is `read`: reading tasks, folders, dependencies and shares to find ready tasks. No `write`, `notify`, `network`, `ai`, `clipboard` or others.
- The plugin's own data is just `fortuneConfig`, written when you press Save in the settings. It never writes tasks or folders and does not create folders.
- No network, no polling, no external fonts or images. The timer on the page and panel only redraws once after local midnight.

## Notes

- **English UI**: buttons, labels and rating names (Supreme / Great / Good / Fair / Careful) are translated; verses, Do / Avoid items, lucky color / number / object, hexagram and task titles remain Chinese. This is the "content falls back to Chinese" option allowed by the spec, and is stated here.
- **Luck score is 25–100**: the five rating ranges start at 25 (Careful 25–44); there is no 0–24 band.
- **The copied text omits the lucky task** to match the five-line format in the spec; the lucky task is still clickable on the page.
- **The current API has no clipboard**: NextTodo 1.0.822 uses plugin API 1.0 without `nt.device.copy`, so the primary path is the read-only textarea and manual copy; the button selects the textarea. Clients that support `nt.device.copy` get direct copying.
- **The panel is display-only**: it has no interface to open the plugin page and does not call any API that does not exist; the clickable lucky-task entry is on the plugin page.
- **Screenshots**: the pack allows at most 5 screenshots, so the English UI shares the same Chinese-UI batch; the differences are described above.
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
