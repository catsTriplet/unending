import { Link, NavLink, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Shell({ children }: { children: ReactNode }) {
  const action = composeAction(useLocation().pathname);
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
        <main className={cn("flex-1 px-5 pt-6", action ? "pb-40" : "pb-28")}>{children}</main>
        {action ? (
          <div className="pointer-events-none fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-1/2 z-30 w-full max-w-lg -translate-x-1/2 px-5">
            <div className="flex justify-end">
              <Link
                to={action.to}
                className={cn(
                  "pointer-events-auto inline-flex h-11 items-center rounded-full px-4 text-sm font-medium",
                  action.solid
                    ? "bg-primary text-primary-foreground"
                    : "border border-primary/30 bg-card text-primary",
                )}
              >
                {action.label}
              </Link>
            </div>
          </div>
        ) : null}
        <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t border-border bg-card">
          <div className="grid grid-cols-4 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
            <Tab to="/" label="首页" end />
            <Tab to="/reminders" label="提醒" end />
            <Tab to="/categories" label="分类" />
            <Tab to="/me" label="我的" />
          </div>
        </nav>
      </div>
    </div>
  );
}

function composeAction(pathname: string): { to: string; label: string; solid: boolean } | null {
  if (pathname === "/" || pathname === "/categories") return { to: "/items/new", label: "记一笔", solid: false };
  if (pathname === "/reminders") return { to: "/items/new?kind=reminder", label: "新建", solid: true };
  return null;
}

function Tab({ to, label, end }: { to: string; label: string; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className="flex h-14 items-center justify-center">
      {({ isActive }) => (
        <span className="flex flex-col items-center gap-1">
          <span className={cn("text-[14px]", isActive ? "font-medium text-primary" : "text-muted-foreground")}>{label}</span>
          <span className={cn("size-1 rounded-full", isActive ? "bg-primary" : "bg-transparent")} />
        </span>
      )}
    </NavLink>
  );
}
