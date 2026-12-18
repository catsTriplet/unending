# Weiyang · Everyday inventory

[中文](README.md) · [Android releases](https://github.com/catsTriplet/unending/releases) · [Contributing](CONTRIBUTING.md)

Photograph a label, verify the expiry date and see what needs attention today or in the next seven days. Track food, cosmetics, medicines, appliance warranties and everyday reminders. No account or API key is required. The interface is in Simplified Chinese.

| Today | Collection | Reminders |
| :---: | :---: | :---: |
| ![Upcoming expirations](docs/screenshots/home.png) | ![Search and filters](docs/screenshots/collection.png) | ![Check-ins and calendar export](docs/screenshots/reminders.png) |

Screenshots use fictional records.

## Getting started

1. On Android 8+, open **未央扫描** and tap **拍照添加**. Capture the date and its label together, or pick a gallery photo. Android uses bundled ML Kit OCR on the device. The Web preview supports manual dates only.
2. Verify the suggested date before saving. A single clear expiry label can prefill the field. If the packaging only shows a production date or contains ambiguous dates, select the correct date yourself.
3. Search names and notes in **标本册**, filter by category or expiry, and track stock and daily medication check-ins.
4. Starting with Preview 3, Android schedules notifications on save. Allow notifications and check exact alarm access under **提醒**. Undated reminders stay in the app. Expired medication no longer generates dose alerts.
5. On the Web and Preview 2, export an ICS file and import it into a calendar. Imported events do not update automatically and can duplicate native alerts. Power saving and permissions may delay alerts. Keep independent reminders for critical medication.

## Editions and storage

The Android preview uses the ID `app.unending.weiyang.scan` and a debug signing certificate with debugging disabled. Preview 3 can update the signed Preview 2 build. It installs separately from 未央扫描试用 2. Keep previous installations until you have verified the migration.

Records and photos stay on the device. Under **我的 → 备份与恢复**, export records and settings as JSON. Backups include photo references only. Keep original images separately. Restoring replaces existing records.

The [scan branch](https://github.com/catsTriplet/unending/tree/scan) is where we develop and test changes to the offline scanner before merging them into `main`. The [ai branch](https://github.com/catsTriplet/unending/tree/ai) maintains the separate edition with custom model support, chat and the iOS project.

## Build

Use Node.js 24 and run the following commands at the repository root. Open <http://127.0.0.1:4317>.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

For Android, set ANDROID_HOME and install SDK 37, Build Tools 36 and a compatible JDK (tested with JDK 22).

```sh
npm run android:sync
./android/gradlew -p android :app:assembleScanPreview
```

The APK is written to `android/app/build/outputs/apk/scanPreview/app-scanPreview.apk`. Re-sync after Web changes. Local APK signatures may differ from published builds.

[MIT](LICENSE) for project code. The bundled LXGW WenKai subset uses [SIL OFL 1.1](public/fonts/OFL.txt). Third-party components retain their respective licenses.
