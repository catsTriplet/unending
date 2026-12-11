import { Bell, Camera, Grid2X2, House, UserRound } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SketchDefs, SketchIcon } from "./Sketch";
import type { SketchName } from "./Sketch";

const TABS: { to: string; label: string; icon: "home" | "bell" | "grid" | "person"; end?: boolean }[] = [
  { to: "/", label: "首页", icon: "home", end: true },
  { to: "/reminders", label: "提醒", icon: "bell", end: true },
  { to: "/categories", label: "分类", icon: "grid" },
  { to: "/me", label: "我的", icon: "person" },
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const home = pathname === "/";
  const action = composeAction(pathname);
  return (
    <div className={cn("min-h-dvh", home ? "home-shell" : "bg-background text-foreground")}>
      <SketchDefs />
      <div className={cn("mx-auto flex min-h-dvh w-full max-w-lg flex-col", !home && "bg-background")}>
        <main
          className={cn(
            "flex-1 px-5 pt-[max(1.5rem,env(safe-area-inset-top))]",
            action ? "pb-[calc(11rem+env(safe-area-inset-bottom))]" : "pb-[calc(9rem+env(safe-area-inset-bottom))]",
          )}
        >
          {children}
        </main>
        {action ? (
          <div className="pointer-events-none fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-1/2 z-30 w-full max-w-lg -translate-x-1/2 px-5">
            <div className="flex justify-end">
              <Link
                to={action.to}
                className={cn(
                  "sketch-control pointer-events-auto inline-flex h-12 items-center gap-1.5 px-4 text-sm",
                  action.solid
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-primary",
                )}
              >
                <SketchIcon name="plus" className="size-4" />
                {action.label}
              </Link>
            </div>
          </div>
        ) : null}
        {home ? <HomeDock /> : <nav className="sketch-dock fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 bg-background">
          <div className="grid grid-cols-4 pb-[max(0.2rem,env(safe-area-inset-bottom))]">
            {TABS.map((tab) => (
              <Tab key={tab.to} to={tab.to} label={tab.label} icon={tab.icon} end={tab.end} />
            ))}
          </div>
        </nav>}
      </div>
    </div>
  );
}

function composeAction(pathname: string): { to: string; label: string; solid: boolean } | null {
  if (pathname === "/categories") return { to: "/items/new", label: "记一笔", solid: false };
  if (pathname === "/reminders") return { to: "/items/new?kind=reminder", label: "新建", solid: true };
  return null;
}

const homeIcons = { home: House, bell: Bell, grid: Grid2X2, person: UserRound };

function HomeDock() {
  return (
    <div className="home-dock">
      <nav aria-label="主导航" className="home-tabbar">
        {TABS.flatMap(({ to, end, label, icon }) => {
          const Icon = homeIcons[icon];
          const tab = (
            <NavLink key={to} to={to} end={end}>
              <Icon aria-hidden="true" size={19} strokeWidth={1.7} />
              {label}
            </NavLink>
          );
          if (to !== "/reminders") return [tab];
          return [tab, (
            <Link key="camera" to="/items/scan" state={{ openCamera: true }} className="home-camera">
              <span><Camera aria-hidden="true" size={20} strokeWidth={1.85} /></span>
              拍照添加
            </Link>
          )];
        })}
      </nav>
    </div>
  );
}

function Tab({ to, label, icon, end }: { to: string; label: string; icon: SketchName; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className="flex h-16 items-center justify-center">
      {({ isActive }) => (
        <span className={cn("flex flex-col items-center gap-0.5", isActive ? "text-primary" : "text-muted-foreground")}>
          <SketchIcon name={icon} className="size-5" />
          <span className="text-[13px] leading-none">{label}</span>
          <svg viewBox="0 0 28 6" className={cn("h-1.5 w-7", isActive ? "text-primary" : "text-transparent")} fill="none" aria-hidden="true">
            <path d="M1 3.2 Q7 1 14 3.4 T27 2.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </span>
      )}
    </NavLink>
  );
}
