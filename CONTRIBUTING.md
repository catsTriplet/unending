# 参与未央开发 · Contributing

欢迎用中文或英文提交 [Issue](https://github.com/catsTriplet/unending/issues) 或 Pull Request。请先搜索已有问题，避免重复提交。

## 报告问题

请写清应用版本、平台和系统版本、复现步骤、期望结果和实际结果。涉及提醒时请附时区、通知权限状态和虚构的计划时间。涉及 OCR 时请用模拟标签，注明印刷内容和识别结果。

Use synthetic data in examples. Never post keys, backup files, private photos, actual medication records or unredacted logs. Report security issues privately to the maintainer rather than opening a public issue.

## 本地检查 · Checks

使用 Node.js 24，在仓库根目录运行以下命令。CI 对主分支和 Pull Request 运行相同检查。

```sh
npm ci
npm run lint
npm test
npm run build
```

- 日期与库存逻辑在 `src/domain`。改动时覆盖月末、闰年、跨天或重复打卡等相关边界。
- 平台通知在 `src/reminders`，原生插件位于 `android/app/src/main/java` 和 `ios/App/App`。改动后请按 [README](README.md) 重新同步，说明测试过的设备、权限状态和未验证的场景。
- AI 接口在 `src/ai`。测试请使用模拟响应，无需真实密钥。
- Keep each PR focused. Describe the behavior change, include regression tests, and attach anonymized screenshots for UI changes. Specify which platforms you tested.
