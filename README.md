# 未央

个人用的到期、服药和保修提醒。用来记下开封食品、化妆品、药品和家电保修，并看到过期、今天要吃的时间和库存不足。

数据和界面先在浏览器里跑，也可以装进 Android 应用。数据留在本机。界面分成首页、提醒、分类和我的。它是以后微信小程序的计算和界面草稿，不是小程序工程。

## 运行

```bash
npm install
npm run dev
```

开发服务器默认在 [http://127.0.0.1:4317](http://127.0.0.1:4317)。

```bash
npm test
npm run build
```

## 浏览器里能做什么

- 添加、编辑、删除四类记录，刷新后还在（`localStorage`）。
- 按开封天数、日历月、包装日期计算到期日，也可以改成自己的日期。
- 药品可以记每次用量、每天的时间、当前库存和「已吃」。同一天同一个时间不能记两次，当天可以撤销。
- 首页分成已过期、今日要吃、即将到期、库存不足；没有内容的分组不显示。
- 「保存并导出日历」会先把记录存到本机，再下载 ICS 文件。文件里是一条条 `VEVENT`。用系统日历打开后才能提醒。
- 「仅保存」不导出。没导出、或服药提醒的 14 天窗口剩余不足 3 天时，首页会提示补写或续写。
- 照片可选，只作认物品用，长边压到 1280 像素以内，单独存在浏览器的 IndexedDB 里。照片不会改到期日。

## 浏览器里做不到、小程序里才会有的

微信小程序版计划用系统日历，一键写入提醒。这个浏览器原型不能调用 `wx.addPhoneCalendar`，也没有通用的「直接写入系统日历」接口。改过或删除记录后，已经进日历的旧事件不会自动消失，需要自己在日历里删。

## Android

同一套界面用 Capacitor 包进 Android WebView。应用显示名是 **未央**。

| | |
| --- | --- |
| applicationId | `app.unending.weiyang` |
| minSdk | 26（Android 8.0） |
| targetSdk / compileSdk | 37 |
| 本机地址 | `https://localhost`（Capacitor 的应用内站点，不是对外服务器） |

记录放在这个 WebView 自己的 `localStorage` 里，照片放在同一个来源的 IndexedDB 里。Capacitor 打开了 DOM storage，关掉应用再打开还在。卸载应用会清掉。Android 的自动备份不可靠，要留底用应用里的「导出备份」。

调试包用 Gradle 自带的 debug 密钥签名，一般在 `~/.android/debug.keystore`，别名 `androiddebugkey`。这一版没有配置正式签名，不要拿去上架。

构建需要 Node.js 24 或更新（Capacitor CLI 9 的要求），以及 Android SDK。`ANDROID_HOME` 里要有 platform 37（目录一般是 `platforms/android-37` 或 `platforms/android-37.2`）和 build-tools 36 或更新。也可以在 `android/local.properties` 里写 `sdk.dir`。这个文件不进仓库。

```bash
npm install
npm test
npm run android:debug
```

`android:debug` 会先做网页构建，再 `cap sync android`，然后 `./gradlew assembleDebug`。APK 在：

`android/app/build/outputs/apk/debug/app-debug.apk`

拷到手机后允许安装未知来源，或：

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

改了网页之后要重新 `npm run android:debug`，同步才会进安装包。

返回键先关掉打开的对话框，再回到上一页。已经在最开始的页面时，两秒内再按一次才退出。

在 API 36 模拟器里看过这一版：四个标签、记一笔、返回都在，关掉进程再打开，记下的条目还在。

照片仍是认物品用，最多 8 张，长边压到 1280，不是图片或原图超过 12MB 会拒绝。在手机上点「拍照或从相册选择」会问拍照还是相册。拍照需要相机权限。相册走系统照片选择器。不会识别照片。

导出备份和日历文件会打开系统分享。JSON 交给文件或云盘，ICS 交给日历或文件应用。这里仍然不能直接写入系统日历。

要在电脑上检查 WebView，把 `capacitor.config.ts` 里的 `android.webContentsDebuggingEnabled` 设成 `true` 再重新打包，然后用 Chrome 的 `chrome://inspect`。默认关掉，避免调试口暴露本机记录。

## 不在这一版里

账号、同步、分享、广告、会员、识别照片、用药建议、后台服务、iOS、微信小程序。正式签名也还没有。系统分享只用来保存备份和日历文件。

### Android 拍照录入（试验版）

首页「拍照添加」打开相机。打包在 Android 应用里的 ML Kit 中文文字识别只处理本机照片。确认卡显示照片、日期候选和可选品名；只在唯一候选明确标成到期/有效期时预填，仍须点击保存。不把生产日期当到期日，不猜测批号或缺少年份的日期。默认食品，也可改分类；照片保存为现有本地附件。网页版支持上传照片并手填日期，不运行 ML Kit。现有照片备份和日历提醒行为不变。

真机试用：飞行模式拍一张带「有效期至」的包装，再试只有生产日期、多个日期、反光/模糊三类包装。确认选日期或手填都能保存，相机取消时不写记录，保存后返回条目能看到照片。把正确保存的用时和纯手填比较；网页及日期解析测试不能替代此项。

### 独立扫描试用包

运行 `npm run android:sync`，再运行 `cd android && ./gradlew assembleScanPreview`。
试用包 ID 为 `app.unending.weiyang.scanpreview2`，不覆盖正式版或旧扫描试用包。
后续更新此试用包时须保留同一个调试签名密钥；不要用卸载来绕过签名不匹配。

拍照流程冒烟测试：先运行 `npm run build` 和 `npm run preview`，再用 Node 22+
运行 `CHROME_BIN=/path/to/chromium node scripts/scan-ui-smoke.mjs`。
这个测试模拟相机与识别的返回值；原生相机、日期选择器和真实包装仍需真机验证。
