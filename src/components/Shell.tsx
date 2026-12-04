import { NavLink, Link } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#e6e0d4] text-foreground">
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
        <header className="flex items-end justify-between gap-3 px-5 pt-5 pb-1">
          <div>
            <p className="text-xs text-muted-foreground">开封、服药与保修</p>
            <Link to="/" className="text-[1.65rem] leading-none font-semibold tracking-tight">
              未央
            </Link>
          </div>
          <Link to="/about" className="mb-1 inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground underline-offset-4 hover:underline">
            说明
          </Link>
        </header>
        <main className="flex-1 px-5 pt-4 pb-28">{children}</main>
        <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t bg-background/95 backdrop-blur">
          <div className="grid grid-cols-2 px-3 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))]">
            <Tab to="/" label="首页" />
            <Tab to="/items" label="全部" />
          </div>
        </nav>
      </div>
    </div>
  );
}

function Tab({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        cn(
          "flex h-12 items-center justify-center rounded-xl text-sm font-medium",
          isActive ? "text-primary" : "text-muted-foreground",
        )
      }
    >
      {label}
    </NavLink>
  );
}
