# 未央 · 日常标本册

[English](README.en.md) · [Android 发布记录](https://github.com/catsTriplet/unending/releases) · [更新记录](CHANGELOG.md) · [参与开发](CONTRIBUTING.md)

拍下包装上的日期，把今天要处理的物品和接下来一周到期的物品放在一起。未央支持食品、化妆品、药品、家电保修和普通提醒。无需注册或配置密钥，Android 在本机识别日期。

**Weiyang** is an offline Android app for tracking expiry dates at home. Scan a label, confirm the date, and see what expires today or in the next seven days. You can also log medication, track appliance warranties, and export reminders to your calendar. Text recognition runs on your device. No account or API key is required.

| 今天 | 标本册 | 提醒 |
| :---: | :---: | :---: |
| ![今天到期与未来七天](docs/screenshots/home.png) | ![分类、搜索与日期筛选](docs/screenshots/collection.png) | ![服药打卡和日历导出](docs/screenshots/reminders.png) |

截图使用虚构记录，展示简体中文移动端界面。

## 第一次使用

1. 在 Android 8 或更新系统上安装预览 APK，打开 **未央扫描**，点底部 **拍照添加**。尽量让日期和「有效期至」等文字一起入镜，也可以从相册选图。
2. **核对日期**。只有唯一、明确的到期日才会预填。遇到生产日期、多组日期或反光，先核对包装再手动选日期。确认名称和分类后保存。
3. 在 **标本册** 搜索名称或备注，按分类、临期状态、库存筛选。药品可以记库存、每日服用时间和打卡。
4. 从 Preview 3 起，Android 保存后自动安排本机通知。第一次设置未来的提醒时，请允许通知。在 **提醒** 页可检查权限和开启准时提醒。普通提醒默认上午 9 点，不填日期只保存。药品过期后暂停打卡和后续服药提醒。
5. 网页和 Preview 2 可导出 ICS 文件后手动导入日历。已导入的事件不会随应用修改，请避免重复提醒。省电模式和权限限制可能延迟通知，重要用药请另设提醒。

## 版本与数据

- 主分支 `main` 提供 Android 扫描版和 Web 预览。网页可选图和手填日期，离线文字识别使用 Android 内置的 ML Kit 中文模型。
- 扫描版的日常开发和修复在 [scan 分支](https://github.com/catsTriplet/unending/tree/scan) 进行，验证通过后合入 `main`。
- 公开预览包的应用 ID 是 `app.unending.weiyang.scan`，使用调试证书签名并关闭调试。可与旧版和「未央扫描试用 2」并存，数据彼此独立。**请保留旧应用，核对数据前不要卸载。**
- 记录和照片存放在当前设备。在 **我的 → 备份与恢复** 导出 JSON，可迁移记录和设置。备份只有照片索引，不含图片文件，请另存原图。恢复会替换当前记录，操作前先导出一份备份。
- 需要自定义模型、聊天或 iOS 工程，可查看独立的 [ai 分支](https://github.com/catsTriplet/unending/tree/ai)。

## 本地运行

使用 Node.js 24，在仓库根目录执行以下命令后打开 [本地页面](http://127.0.0.1:4317)。

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

构建 Android 扫描版需要兼容的 JDK（本地验证使用 JDK 22）、Android SDK 37 和 Build Tools 36。设置 `ANDROID_HOME` 或在 `android/local.properties` 指定 `sdk.dir`。

```sh
npm run android:sync
./android/gradlew -p android :app:assembleScanPreview
```

输出为 `android/app/build/outputs/apk/scanPreview/app-scanPreview.apk`。修改 Web 代码后需重新同步。自行构建的 APK 与公开包签名可能不同，不能保证直接覆盖安装。

项目代码采用 [MIT](LICENSE)。霞鹜文楷子集遵循 [SIL OFL 1.1](public/fonts/OFL.txt)，其他第三方组件沿用各自许可证。
