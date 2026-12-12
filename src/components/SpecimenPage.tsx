import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const specimenTextAction = "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary";
export const specimenChoice = "inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm text-muted-foreground aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-accent-foreground";

type Back = { to: string; label?: string } | { onClick: () => void; label?: string };

export function SpecimenHeading({ title, context, description, back, action, className }: {
  title: ReactNode;
  context: string;
  description?: ReactNode;
  back?: Back;
  action?: ReactNode;
  className?: string;
}) {
  const backLabel = back?.label ?? "返回";
  const backInner = <><ArrowLeft size={16} aria-hidden="true" />{backLabel}</>;
  return (
    <header className={cn("border-b border-border pb-3", className)}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        {back ? "to" in back ? (
          <Link to={back.to} className={specimenTextAction}>{backInner}</Link>
        ) : (
          <button type="button" onClick={back.onClick} className={specimenTextAction}>{backInner}</button>
        ) : <p className="text-xs font-medium tracking-wide text-muted-foreground">未央 · 日常标本册</p>}
        {action}
      </div>
      {back ? <p className="mt-0.5 text-xs tracking-wide text-muted-foreground">{context}</p> : null}
      <h1 className="mt-0.5 break-words text-2xl font-bold leading-snug tracking-tight">{title}</h1>
      {description ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
    </header>
  );
}

export function SpecimenSection({ title, hint, children, className }: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t border-border pt-3", className)}>
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {hint ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{hint}</p> : null}
      <div className="mt-2.5 grid gap-3">{children}</div>
    </section>
  );
}
