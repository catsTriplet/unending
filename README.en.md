# Weiyang · 未央

[中文](README.md) · [Android preview](https://github.com/catsTriplet/unending/releases/tag/v1.0.0-preview.1) · [Contributing](CONTRIBUTING.md)

Weiyang is a local-first household tracker for opened food, cosmetics, medication, appliance warranties and everyday reminders. No account or AI subscription is needed for manual entry or on-device OCR. The interface is currently in Simplified Chinese.

| Today | Reminders | Medicine cabinet |
| :---: | :---: | :---: |
| ![Daily tasks](docs/screenshots/home.png) | ![Upcoming reminders](docs/screenshots/reminders.png) | ![Medicine inventory](docs/screenshots/medicine.png) |

These mobile-sized Web screenshots use fictional records.

## Try it

- **Android 8+** · Install the preview APK for testing. It uses a debug signing certificate with debugging disabled and has its own application ID, `app.unending.weiyang.preview`.
- **iOS 16+** · Build locally in Xcode. Choose the App scheme and an iPhone simulator. For a physical device, select your own signing team and enable Developer Mode.
- **Web** · Run locally with Node.js 24. Open <http://127.0.0.1:4317>.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

For Android, configure JDK 21 or a compatible version, SDK 37 and Build Tools 36. Set ANDROID_HOME and run `npm run android:debug`. For a separate preview build, run `npm run android:sync` then `./android/gradlew -p android :app:assemblePreview`. For iOS on macOS, run `npm run ios:sync` then `npm run ios:open`. Sync again after editing the Web app.

## How it works

1. Tap **＋** and choose food. Scan a label with ML Kit on Android or Vision on iOS. Crop small print if needed. Verify the date against the package or enter it manually.
2. Add medication to reveal the medicine tab. Select weekdays and times, track stock and undo a check-in on the same day.
3. Enable native notifications for food expiry, reminders and medication. iOS schedules up to 28 days of doses, prioritizing the nearest when capacity is limited. Reopen the app to refresh. OS restrictions may delay delivery. Keep an independent reminder for critical medication.
4. Export other events as ICS and import them into a calendar. Editing a record does not remove previously imported events.

## Data and AI

JSON backups contain records, settings and photo metadata. Select 包含照片 to include compressed photos in an unencrypted backup (24 MB limit). The importer verifies the checksum before asking to replace your records. Preview 1 only supports metadata-only backups. **Chat history and API keys are excluded.** Keep the original images separately. Clearing app data or uninstalling may erase local records and conversations.

Under 我的 → AI 设置, supply an OpenAI-compatible HTTPS endpoint, model ID and your own key. An image-capable model is required for optional AI recognition. Sending a message shares recent conversation context with the configured service. AI image recognition sends the selected image or crop. Provider charges may apply. Android protects credentials with Keystore, iOS uses Keychain, and the Web app keeps keys in memory only. Web requests require provider CORS support.

[MIT](LICENSE) for project code. The bundled LXGW WenKai subset uses [SIL OFL 1.1](public/fonts/OFL.txt). Third-party components retain their respective licenses.
