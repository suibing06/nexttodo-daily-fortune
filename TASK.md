# 今日运势 v1.1.0 · 稳定版任务清单

- [ ] T0 开分支 `feat/stable-fortune`
- [ ] T1 `config.ts`：加 `linkTasks`（默认 false，旧配置归一化 false，写入一并保存）
- [ ] T2 `fortune.ts`：`buildFortune` 加 `linkTasks` 入参；false 时宜全部来自文案池、luckyTask=null；核心不变
- [ ] T3 `main.ts` / `panel.ts`：传 linkTasks；关闭关联时不读事项；幸运任务区显示固定文案
- [ ] T4 `settings.html` / `settings.ts`：新增关联开关，读写 linkTasks
- [ ] T5 `text.ts`：中英文案（settingsLink / settingsLinkSub / luckyStatic）
- [ ] T6 `test/stable.test.ts`：稳定性测试（日期同、事项/时钟/风格不同 → 结果深度相等）+ 旧配置归一化 + 关联开启保持原行为
- [ ] T7 `npm test` / `npm run build` / `npm run check -- --strict` 全绿
- [ ] T8 检查 plugin.zip 字段（1.1.0、权限 read）、内联；整理变更摘要，**不推送不打 tag**，等用户确认

依赖：T1→T2→T3/T4/T5→T6→T7→T8。
验收标准见 DESIGN.md 第 4 节。设计确认后才进入开发。
