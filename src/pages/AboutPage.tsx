import { Link } from "react-router-dom";

export function AboutPage() {
  return (
    <div className="grid gap-4">
      <h1 className="text-lg font-semibold">关于未央</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        未央是记在这台设备上的个人备忘，用来看食品和化妆品的开封期限、药品的到期与服药时间，以及家电保修。
      </p>
      <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm leading-relaxed">
        <h2 className="font-semibold">数据在这台设备上</h2>
        <p className="mt-2 text-muted-foreground">
          没有账号，也不会上传。记录保存在这台设备上，照片另外存在本机。清除这个应用或网站的数据后，记录会一起消失。
        </p>
      </section>
      <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm leading-relaxed">
        <h2 className="font-semibold">日历</h2>
        <p className="mt-2 text-muted-foreground">
          导出时会交出一份 ICS 日历文件。用手机或电脑的日历打开它，才能真正提醒。这里不能直接写入系统日历。
        </p>
        <p className="mt-2 text-muted-foreground">
          微信小程序版将支持一键写入系统日历。改过记录或删掉条目之后，已经写进日历的旧事件不会自动取消，需要你自己在日历里删。
        </p>
      </section>
      <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm leading-relaxed">
        <h2 className="font-semibold">它只帮你记</h2>
        <p className="mt-2 text-muted-foreground">
          药品的每次用量和时间由你填写，按你已经在用的安排提醒。这里只帮你记住，不判断该怎么吃。
        </p>
      </section>
      <p className="text-sm leading-relaxed text-muted-foreground">所有功能都可以直接用。</p>
      <Link to="/" className="inline-flex min-h-11 items-center text-sm text-primary">回首页</Link>
    </div>
  );
}
