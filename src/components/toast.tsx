import { createContext, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";

const ToastContext = createContext<(message: string) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const show = (next: string) => {
    setMessage(next);
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 3200);
  };
  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        <div className="fixed bottom-24 left-1/2 z-50 w-[min(24rem,calc(100%-2.5rem))] -translate-x-1/2 rounded-xl border border-border bg-card px-4 py-3 text-sm leading-relaxed text-foreground">
          {message}
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function useStorageAction() {
  const toast = useToast();
  return (action: () => Promise<unknown>) => () => {
    void action().catch(() => toast("没有保存这次更改，请重试。"));
  };
}
