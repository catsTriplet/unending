import { Link, NavLink, useLocation } from "react-router-dom";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";
import { useDb } from "@/state/hooks";
import { cn } from "@/lib/utils";
import { SketchDefs, SketchIcon } from "./Sketch";
import type { SketchName } from "./Sketch";

const TABS: { to: string; label: string; icon: SketchName; end?: boolean }[] = [
  { to: "/", label: "首页", icon: "home", end: true },
  { to: "/reminders", label: "提醒", icon: "bell", end: true },
  { to: "/medicine", label: "药箱", icon: "cabinet" },
  { to: "/chat", label: "聊天", icon: "chat" },
  { to: "/me", label: "我的", icon: "person" },
];

const addButtonStyle = "absolute bottom-[calc(100%+0.5rem)] right-3 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-md";

export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [adding, setAdding] = useState(false);
  const { items } = useDb();
  const hasMedicine = items.some(item => item.kind === "medicine");
  const directKind = pathname === "/reminders" ? "reminder" : pathname === "/medicine" ? "medicine" : null;
  const isChat = pathname === "/chat";
  const isMine = pathname.split("/")[1] === "me";
  const showQuickAdd = !isChat && !isMine;
  const surface = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = surface.current;
    if (!isChat || !element) return;
    const viewport = window.visualViewport;
    const fit = () => {
      const height = viewport?.height ?? window.innerHeight;
      if (height > 0) element.style.setProperty("--chat-viewport-height", `${Math.floor(height)}px`);
    };
    fit();
    viewport?.addEventListener("resize", fit);
    window.addEventListener("resize", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      window.removeEventListener("resize", fit);
      element.style.removeProperty("--chat-viewport-height");
    };
  }, [isChat]);
  const tabTitle = pathname === "/reminders" ? "提醒" : null;
  return (
    <div ref={surface} className={cn("bg-muted text-foreground", isChat ? "chat-viewport" : "min-h-dvh")}>
      <SketchDefs />
      <div className={cn("journal-paper mx-auto flex w-full max-w-lg flex-col border-x border-border/40",
        isChat ? "h-full min-h-0" : "min-h-dvh")}>
        <main
          className={cn(
            "flex-1 pt-[max(1.15rem,env(safe-area-inset-top))]",
            isChat ? "flex min-h-0 flex-col" : "px-5",
            showQuickAdd && "pb-[calc(9rem+env(safe-area-inset-bottom))]",
            isMine && "pb-[calc(6rem+env(safe-area-inset-bottom))]",
          )}
        >
          {tabTitle ? <h1 className="mb-5 text-3xl leading-tight"><span className="journal-caption">{tabTitle}</span></h1> : null}
          {children}
        </main>
        <div className={cn("w-full", isChat ? "relative shrink-0" : "fixed bottom-0 left-1/2 z-40 max-w-lg -translate-x-1/2")}>
          {directKind && <Link to={`/items/new?kind=${directKind}`} className={addButtonStyle}
            aria-label={directKind === "medicine" ? "添加药品" : "添加提醒"}>
            <SketchIcon name="plus" className="size-6" />
          </Link>}
          {showQuickAdd && !directKind && <Dialog open={adding} onOpenChange={setAdding}>
            <DialogTrigger asChild><button type="button" aria-label="快捷添加" className={addButtonStyle}>
              <SketchIcon name="plus" className="size-6" />
            </button></DialogTrigger>
            <DialogContent aria-describedby={undefined} className="add-sheet">
              <DialogTitle>快捷添加</DialogTitle>
              {[
                ...(Capacitor.isNativePlatform() ? [["拍照识别", "/items/new?kind=food", "camera"]] : []),
                ["手动记一笔", "/items/new", "notes"], ["添加提醒", "/items/new?kind=reminder", "bell"],
                ["添加药品", "/items/new?kind=medicine", "medicine"],
              ].map(([label, to, icon]) => <Link key={to} to={to} onClick={() => setAdding(false)}
                className="flex min-h-12 items-center gap-3 border-b border-border last:border-0">
                <SketchIcon name={icon} className="size-5 text-primary" />{label}
              </Link>)}
            </DialogContent>
          </Dialog>}
          <nav aria-label="主导航" className="sketch-dock grid grid-flow-col auto-cols-fr pb-[max(0.2rem,env(safe-area-inset-bottom))]">
            {TABS.filter(tab => tab.to !== "/medicine" || hasMedicine).map(tab => <Tab key={tab.to} {...tab} />)}
          </nav>
        </div>
      </div>
    </div>
  );
}

function Tab({ to, label, icon, end }: { to: string; label: string; icon: SketchName; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className="flex h-16 items-center justify-center">
      {({ isActive }) => (
        <span className={cn("journal-tab", isActive && "journal-tab-active")}>
          <SketchIcon name={icon} className="size-5" />
          <span className="text-[13px] leading-none">{label}</span>
        </span>
      )}
    </NavLink>
  );
}
