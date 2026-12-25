---
description: 每次任务改动完成后，立即提交并推送到 GitHub origin 当前分支
alwaysApply: true
enabled: true
---

# 任务完成后即时推送 GitHub

每完成一次有实际文件改动的任务，立即把本次改动提交并推送到 GitHub，不堆积到本地。

## 执行步骤

1. 完成改动并跑完必要的验证（如 `npm run build`、相关测试或浏览器验证）。
2. 用 `git status --short` 和 `git diff` 核对改动范围，只暂存本次任务相关文件；不要提交 `dist/`、`node_modules/`、临时文件、密钥或凭据。
3. 用简洁中文描述本次任务提交：`git commit -m "<任务摘要>"`。
   - 不 amend、不 `--no-verify`、不 force push、不跳过校验。
4. 立即推送：`git push origin HEAD`（当前分支为 `main` 时等同于 `git push`）。
5. 确认推送成功；推送成功后，`.github/workflows/deploy.yml` 会自动构建并部署 GitHub Pages，无需额外操作。

## 边界

- 工作区干净时跳过提交与推送；纯问答、只读分析类任务不产生提交。
- 不在任务中途、代码未验证或明显不完整时推送。
- 不把多个无关任务混入同一次提交；若发现与本次任务无关的既有未提交改动，先说明再决定处理方式。
- 若推送失败（网络、认证或远端冲突），如实报告结果并给出下一步，不得绕过认证、强推或静默忽略。
