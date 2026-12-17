import { Bell, Camera, House, NotebookTabs, UserRound } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const focus = /^\/items\/[^/]+(?:\/edit)?$/.test(pathname);
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto w-full max-w-lg">
        <main className={cn("specimen-main px-5", focus ? "specimen-focus" : "specimen-with-nav")}>{children}</main>
        {!focus ? (
          <nav aria-label="主导航" className="specimen-dock">
            <NavLink end to="/" className="specimen-tab"><House aria-hidden="true" />今天</NavLink>
            <NavLink to="/items" className={cn("specimen-tab", pathname.startsWith("/categories") && "specimen-tab-current")}><NotebookTabs aria-hidden="true" />标本册</NavLink>
            <Link to="/items/scan" state={{ openCamera: true }} className="specimen-tab specimen-camera"><span><Camera aria-hidden="true" /></span>拍照添加</Link>
            <NavLink to="/reminders" className="specimen-tab"><Bell aria-hidden="true" />提醒</NavLink>
            <NavLink to="/me" className="specimen-tab"><UserRound aria-hidden="true" />我的</NavLink>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
