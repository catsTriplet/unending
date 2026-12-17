# 未央 · Weiyang

[English](README.en.md) · [Android 预览版](https://github.com/catsTriplet/unending/releases/tag/v1.0.0-preview.1) · [更新与计划](CHANGELOG.md) · [参与开发](CONTRIBUTING.md)

开封的牛奶还能放几天？今天早上的药吃过了吗？未央把到期日、服药计划和普通待办放在同一页。无需注册，手动记录和本机日期识别都不需要 AI 密钥。

| 今日待办 | 提醒 | 药箱 |
| :---: | :---: | :---: |
| ![今日待办和物品分类](docs/screenshots/home.png) | ![服药、到期和普通提醒](docs/screenshots/reminders.png) | ![服药打卡和库存](docs/screenshots/medicine.png) |

以上为移动尺寸的 Web 界面，使用虚构数据。当前界面为简体中文。

## 试一试

1. 从首页点 **＋**，选择食品，拍摄包装或从相册选图。日期较小时，可先框选标签。Android 使用 ML Kit，iPhone 使用 Vision 在本机识别。
2. 对照包装确认日期，识别不清就手填或用日历选择。录入开封日期和开封后天数后，可同时参考包装期限。请自行核对，识别结果可能出错。
3. 添加药品后底部会出现 **药箱**。按星期、时段和起止日期设置计划，打卡会扣减库存，当天可撤销。普通提醒可选今天、明天或自定义日期。

| 平台 | 运行与提醒 |
| --- | --- |
| Android 8+ | 下载预览 APK，包名为 `app.unending.weiyang.preview`，与开发包数据隔离。使用调试证书签名，关闭调试，仅供试用。 |
| iOS 16+ | 从源码用 Xcode 运行。服药通知最多预排 28 天，额度不足时优先近期时段，重新打开会刷新。 |
| Web | 本地运行，可导出 ICS 后手动导入日历。修改记录不会删除已导入的事件。 |

移动端的食品到期、普通提醒和服药计划使用本机通知，请允许通知权限。其他类型可导出日历。系统省电或权限限制可能导致延迟，请勿将本应用作为唯一的用药保障。

## 数据与可选 AI

- 记录保存在当前设备。通过 **我的 → 备份** 导出物品、设置与照片索引。换机时勾选「包含照片」可同时导出应用内压缩照片（备份上限 24 MB，未加密）。导入前会校验含照片备份的完整性，确认后替换本机记录。旧版和预览版 1 仅支持不含照片的备份。备份可能包含私人信息，请妥善保管。聊天历史保存在本机 IndexedDB，聊天与密钥不随物品备份导出。卸载或清除数据前请先备份。
- **我的 → AI 设置** 接受兼容 OpenAI Chat Completions 的 HTTPS 地址（如 `https://api.example.com/v1`）、模型 ID 和自己的 API Key。图片识别需支持图片输入的模型，可单独填写模型 ID。
- 发送聊天时，近期对话会发给所选服务。选择 AI 识别时，所选图片或裁剪区域会发给该服务，可能产生费用。请核对服务地址和图片内容。
- Android 使用 Keystore 保护密钥，iOS 使用 Keychain。浏览器仅在内存保留密钥，刷新后需重填，服务端需允许跨域请求。

## 从源码运行

安装 Node.js 24，在项目根目录执行以下命令，然后打开 [本地页面](http://127.0.0.1:4317)。

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

**Android** 使用 JDK 21 或兼容版本、Android SDK 37 和 Build Tools 36。设置 `ANDROID_HOME` 或在 `android/local.properties` 指定 `sdk.dir`。

```sh
npm run android:debug
# 输出 android/app/build/outputs/apk/debug/app-debug.apk
# 单独构建预览版
npm run android:sync
./android/gradlew -p android :app:assemblePreview
```

**iOS** 使用 macOS、Xcode 和 iOS 模拟器运行时。运行以下命令后选择 App scheme 和 iPhone 模拟器。真机需选择自己的签名团队并开启开发者模式。

```sh
npm run ios:sync
npm run ios:open
```

修改 Web 代码后请重新执行对应平台的 sync。更多测试步骤见[贡献指南](CONTRIBUTING.md)。

项目代码采用 [MIT](LICENSE)。霞鹜文楷子集遵循 [SIL OFL 1.1](public/fonts/OFL.txt)，其他第三方组件沿用各自许可证。
