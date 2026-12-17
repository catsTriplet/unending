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
- 扫描规则在 `src/scan`，原生识别桥接在 `android/app/src/main/java`。请使用虚构标签覆盖明确到期日、仅生产日期和模糊日期场景。
- 扫描版改动请向 `scan` 提交 Pull Request，验证后合入 `main`。自定义模型、聊天和 iOS 工程的改动请提交到 `ai`。
- Target `scan` for scanner fixes and features. Use `ai` for custom models, chat and iOS changes.
- Keep each PR focused. Include regression tests, anonymized screenshots for UI changes and the platforms you tested.

## 扫描流程测试 · Scan smoke test

先运行 `npm run build` 和 `npm run preview`，在另一个终端执行以下命令。按本机安装位置替换 Chrome 路径。

```sh
CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/scan-ui-smoke.mjs
```

测试会模拟相机及文字识别返回值。原生相机和真实包装识别仍需在 Android 设备上验证。
