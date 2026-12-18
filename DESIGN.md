# 今日运势 v1.1.0 · 稳定版设计（方案 C）

## 1. 问题与根因（实测复现）

群主反馈：① 不同端显示不一样；② 同一端同一天还会变化。

用真实引擎复现（`test/repro.mjs`）：
- 加一个事项：签等/气运/卦象不变（中签 54 地山谦），但「宜」从《任务2》变《任务4》、幸运任务从任务3变任务1。
- 同一天 9:00 与 11:00（某任务 10:00 才开始）：核心不变，「宜」与幸运任务变化。
- 两台设备事项集合不同：核心不变，幸运任务不同。
- 跨时区（UTC+8 的 12/18 vs UTC 的 12/17）：签等从中签 54 变上上签 94（本地日期种子，既定取舍）。

根因：当初指令（我的提示词）同时要求「同一天绝对稳定」和「宜/幸运任务引用 ready 事项」——两者冲突。`readyTasks` 依赖本机事项、依赖和时钟，而 `hash(date) % ready.length` 的索引随集合长度变化。

责任：设计缺陷在指令方；DSH 按字面实现，核心（签等/气运/卦象/幸运色/数字/物）做得稳定，无实现错误。

## 2. 需求（本轮）

按用户选定方案 C：
- **默认稳定**：不读取待办，整张签只由「本地日期 + 风格」决定；同一天、任何端、任何时刻、事项如何增删，结果完全一致。
- **可选关联**：设置里新增开关「让运势关联今日待办」，默认 **关**；打开后恢复「宜第一条 / 幸运任务」引用 ready 事项（用户主动开启，接受内容会随事项变化）。
- 界面明确标注：关联开启时提示「内容会随你的事项变化」。
- 权限：`read` **保留**（开关打开时需要；权限安装时确定，不能动态申请）。README 说明默认不用、只在开启关联时使用。
- 版本：1.0.0 → **1.1.0**（新功能 + 行为变更）。

不做：改核心 hash 算法、改文案库、改跨时区行为（本地日期是既定设计）、改截图（用户已表态影响不大不折腾）。

## 3. 技术设计

### 3.1 数据模型（`src/config.ts`）

`FortuneConfig` 增加字段：
```ts
linkTasks: boolean;   // 默认 false
```
- `defaultConfig()` 返回 `linkTasks: false`。
- `normalizeConfig()`：`value.linkTasks === true` 才为 true，否则 false（旧配置缺字段 → false，平滑升级）。
- `writeConfig()` 一并写入。

### 3.2 引擎（`src/fortune.ts`）

`buildFortune` 入参增加 `linkTasks?: boolean`（默认 false）。
- `linkTasks === false`：完全跳过 `readyTasks` 与事项引用；
  - `yi` 全部来自 `YI[style]` 文案池（数量仍由日期 hash 决定：`yiCount`）；
  - `luckyTask: null`。
- `linkTasks === true`：保持现有逻辑（宜第一条 + 幸运任务引用 ready 事项）。
- 核心（签等/气运/卦象/幸运色/数字/物/签文）两种模式完全一致，只由日期决定。
- 纯函数、不写数据，保持现有风格。

### 3.3 页面（`src/main.ts`）

- `render()` 读 config 后把 `config.linkTasks` 传给 `buildFortune`；只在开启关联时 `loadTasks()`（未开启时传空数组，不读事项）。
- `draw()` 里：`hasReady = result.luckyTask !== null`（关联关闭时必为 null）；
  - 关联关闭时「今日幸运任务」区域显示一句固定文案（`t.luckyStatic`），不是可点按钮、不是"没有待解锁"的报错态；
  - 关联开启时保持原样。
- `nt.on("data")` 监听保留（关联关闭时收到事件只会重画同样的内容，无害）。

### 3.4 「接下来」面板（`src/panel.ts`）

- `render()` 读 config，把 `linkTasks` 传给 `buildFortune`；关联关闭时不读事项。
- 面板显示内容本来就不含事项（只显示「宜第一条」），关联关闭后该条来自文案池，稳定。

### 3.5 设置页（`src/settings.html` + `src/settings.ts`）

- HTML 新增一行开关（与现有 showSwitch 同结构）：`#link` / `#link-label` / `#link-sub`。
- `render()`：`linkSwitch.checked = config.linkTasks`；文案 `t.settingsLink` / `t.settingsLinkSub`。
- `change` 与 `saveSettings()` 一并读写 `linkTasks`。

### 3.6 文案（`src/text.ts`）

中英各加：`settingsLink`、`settingsLinkSub`（说明"开启后内容随事项变化"）、`luckyStatic`（关联关闭时的固定提示）、`linkNote`（页面上的小字提示，可选）。

## 4. 验收标准

- [ ] `npm test`（现有测试全过）；**新增**测试：同一天不同事项集合、不同 clock、不同风格，`linkTasks=false` 时结果深度相等；`linkTasks=true` 时保持原行为；旧配置（无 linkTasks 字段）归一化为 false。
- [ ] `npm run build`、`npm run check -- --strict` 通过。
- [ ] 插件包 plugin.json：`version 1.1.0`，权限仍 `["read"]`（原样），字段无多余。
- [ ] 默认（关联关）：主页面与面板同一天刷新/增删事项/改时间，结果完全不变；幸运任务区显示固定文案而非按钮。
- [ ] 设置开启关联并保存：宜第一条与幸运任务恢复引用 ready 事项；界面有"内容会随事项变化"提示。
- [ ] 中英双语、浅深主题、手机/电脑布局不破；点击区 ≥44px。
- [ ] 发版前不推送、不打 tag，等用户确认（与上次约定一致）。

## 5. 风险

- **权限 `read` 无法去掉**：安装时仍显示"读取事项"，可能让用户困惑。用 README 与设置说明澄清"默认不读，仅在开启关联时使用"。
- **关联开启时旧问题回归**：属用户主动选择，界面与设置文案明确提示；不再视为 bug。
- **测试环境**：本机 1.0.822 等旧客户端无法真机验证（本插件原为 API 1.0，主页面不依赖 AI，1.1.1010 可加载）；GUI 工具未加载，本轮以纯函数测试 + 构建 + 检查 + 模拟宿主 DOM 测试为主，真机验证留给用户。
