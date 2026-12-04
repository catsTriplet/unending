import { NavLink } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#e6dfd2] text-foreground">
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
        <main className="flex-1 px-6 pt-7 pb-28">{children}</main>
        <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t border-border/80 bg-background/95 backdrop-blur">
          <div className="grid grid-cols-3 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
            <Tab to="/" label="首页" end />
            <Tab to="/categories" label="分类" />
            <Tab to="/settings" label="设置" end />
          </div>
        </nav>
      </div>
    </div>
  );
}

function Tab({ to, label, end }: { to: string; label: string; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className="flex h-14 items-center justify-center">
      {({ isActive }) => (
        <span
          className={cn(
            "text-[15px]",
            isActive ? "border-b border-foreground pb-0.5 text-foreground" : "text-muted-foreground",
          )}
        >
          {label}
        </span>
      )}
    </NavLink>
  );
}
