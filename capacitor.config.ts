import type { CapacitorConfig } from "@capacitor/cli";
import "@capacitor/splash-screen";

/**
 * Android applicationId is app.unending.weiyang.
 * The same id is written into android/app/build.gradle when the platform is added.
 * Debug APKs are signed with Gradle's debug keystore. Release signing is not set up.
 */
const config: CapacitorConfig = {
  appId: "app.unending.weiyang",
  appName: "未央",
  webDir: "dist",
  backgroundColor: "#F7F4E9",
  android: {
    backgroundColor: "#F7F4E9",
    // Bridge calls carry the user's API Key and chat messages.
    loggingBehavior: "none",
  },
  ios: {
    backgroundColor: "#F7F4E9",
    loggingBehavior: "none",
  },
  server: {
    androidScheme: "https",
    hostname: "localhost",
  },
  plugins: {
    SystemBars: {
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
      style: "LIGHT",
    },
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 0,
      backgroundColor: "#F7F4E9",
      showSpinner: false,
    },
  },
};

export default config;
