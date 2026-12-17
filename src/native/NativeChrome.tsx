import { useEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { App } from "@capacitor/app";
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { useToast } from "@/components/toast";
import { decideBackAction, nextExitArm, nextHistoryDepth } from "./backPolicy";
import type { HistoryNav } from "./backPolicy";
import { dismissOpenDialog, hasOpenDialog } from "./dialogs";
import { isNativeApp } from "./platform";

export function NativeChrome() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const toast = useToast();
  const depth = useRef(0);
  const booted = useRef(false);
  const exitArmedAt = useRef(0);
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  useEffect(() => {
    if (!booted.current) {
      booted.current = true;
      return;
    }
    const type: HistoryNav = navigationType === "PUSH" || navigationType === "POP" ? navigationType : "REPLACE";
    depth.current = nextHistoryDepth(depth.current, type);
  }, [location.key, navigationType]);

  useEffect(() => {
    if (!isNativeApp()) return;
    void SystemBars.setStyle({ style: SystemBarsStyle.Light }).catch(() => undefined);
    if (Capacitor.getPlatform() !== "android") return;
    let active = true;
    const pending = App.addListener("backButton", () => {
      if (!active) return;
      const action = decideBackAction({ dialogOpen: hasOpenDialog(), historyDepth: depth.current });
      if (action === "dismiss") {
        dismissOpenDialog();
        return;
      }
      if (action === "back") {
        exitArmedAt.current = 0;
        navigate(-1);
        return;
      }
      const next = nextExitArm(Date.now(), exitArmedAt.current);
      exitArmedAt.current = next.armedAt;
      if (next.exit) void App.exitApp();
      else toastRef.current("再按一次退出");
    });
    return () => {
      active = false;
      void pending.then((listener) => listener.remove());
    };
  }, [navigate]);

  return null;
}
