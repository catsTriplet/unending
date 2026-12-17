import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { computeExpiry, daysBetween, expiryPhrase, sortForList, stockSnapshot } from "@/domain";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { TodayTasks } from "@/components/TodayTasks";
import { PhotoThumb } from "@/components/PhotoThumb";

export function MedicinePage() {
  const { items } = useDb();
  const { today } = useNow();
  const medicines = items.filter(item => item.kind === "medicine");
  const { hash, key } = useLocation();
  const inventory = useRef<HTMLElement>(null);
  useEffect(() => {
    if (hash === "#inventory") inventory.current?.scrollIntoView();
  }, [hash, key]);
  return <div>
    <h1 className="mb-4 text-3xl">药箱</h1>
    <TodayTasks items={medicines} today={today} medicineOnly />
    <section ref={inventory} id="inventory">
      <div className="flex items-center justify-between">
        <h2 className="journal-section-title text-lg">药品清单 · {medicines.length}</h2>
        <Link to="/items/new?kind=medicine" className="inline-flex min-h-11 items-center text-sm text-primary">添加药品</Link>
      </div>
      {!medicines.length && <p className="py-3 text-sm text-muted-foreground">药箱还是空的，添加第一种药品吧。</p>}
      {sortForList(medicines).map(item => {
        const expiry = computeExpiry(item).effective;
        const days = expiry ? daysBetween(today, expiry) : null;
        const stock = stockSnapshot(item, today);
        return <Link key={item.id} to={`/items/${item.id}`} className="task-row">
          <PhotoThumb photoId={item.photoId} />
          <span className="min-w-0 flex-1"><span className="block truncate">{item.name}</span>
            {item.stock != null && <small className={stock.lowStock ? "text-destructive" : "text-muted-foreground"}>{stock.lowStock ? "库存不足 · " : ""}剩余 {item.stock}{item.doseUnit}</small>}
          </span>
          <small className={days !== null && days < 0 ? "text-destructive" : days !== null && days <= 7 ? "text-amber-800" : "text-muted-foreground"}>{expiryPhrase(expiry, today)}</small>
        </Link>;
      })}
    </section>
  </div>;
}
