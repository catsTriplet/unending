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
  backgroundColor: "#F7F4EB",
  android: {
    backgroundColor: "#F7F4EB",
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
      backgroundColor: "#F7F4EB",
      showSpinner: false,
    },
  },
};

export default config;
