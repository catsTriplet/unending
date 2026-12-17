import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { chatEndpoint, clearAiConfig, readAiConfig, readAiKey, saveAiConfig } from "@/ai/config";
import { migrateSessionChat } from "@/ai/history";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isNativeApp } from "@/native/platform";

export function AiSettingsPage() {
  const [saved, setSaved] = useState(readAiConfig);
  const [address, setAddress] = useState(saved?.endpoint ?? "");
  const [model, setModel] = useState(saved?.model ?? "");
  const [visionModel, setVisionModel] = useState(saved?.visionModel ?? "");
  const [key, setKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void readAiKey()
      .then((value) => { if (active) setHasKey(Boolean(value)); })
      .catch(() => { if (active) setError("读取 API Key 失败，请重新填写。"); });
    return () => { active = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const endpoint = chatEndpoint(address);
      const reuseKey = saved && new URL(saved.endpoint).origin === new URL(endpoint).origin;
      await migrateSessionChat(saved);
      await saveAiConfig(endpoint, model, key.trim() || (reuseKey ? await readAiKey() : ""), visionModel);
      setSaved(readAiConfig());
      setKey("");
      setHasKey(true);
      setMessage("已保存设置。");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await migrateSessionChat(saved);
      await clearAiConfig();
      setAddress("");
      setModel("");
      setVisionModel("");
      setKey("");
      setHasKey(false);
      setSaved(null);
      setMessage("已清除 AI 配置。");
    } catch {
      setError("清除失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Link to="/me" className="inline-flex h-11 items-center text-sm text-muted-foreground">返回</Link>
      <h1 className="mb-4 text-2xl font-hand">AI 设置</h1>
      <form onSubmit={(event) => void save(event)} className="grid gap-4 rounded-xl border border-border bg-card p-4" autoComplete="off">
        <label className="grid gap-1.5 text-sm">
          <span>模型地址</span>
          <Input className="h-11 text-base" inputMode="url" autoCapitalize="none" spellCheck={false}
            placeholder="https://api.example.com/v1" value={address} onChange={(event) => setAddress(event.target.value)} required />
          <span className="text-xs text-muted-foreground">填写 OpenAI 兼容的 HTTPS 地址，也可以填完整的 chat/completions 接口。</span>
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>聊天模型 ID</span>
          <Input className="h-11 text-base" autoCapitalize="none" spellCheck={false} maxLength={256}
            placeholder="服务商提供的模型 ID" value={model} onChange={(event) => setModel(event.target.value)} required />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>图片识别模型 ID（选填）</span>
          <Input className="h-11 text-base" autoCapitalize="none" spellCheck={false} maxLength={256}
            placeholder="留空时使用聊天模型" value={visionModel} onChange={(event) => setVisionModel(event.target.value)} />
          <span className="text-xs text-muted-foreground">填同一服务下支持图片输入的模型，沿用上面的地址和 Key。</span>
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>API Key</span>
          <Input className="h-11 text-base" type="password" autoComplete="new-password" spellCheck={false} maxLength={4096}
            placeholder={hasKey ? "已设置，填入新 Key 可替换" : "输入 API Key"} value={key} onChange={(event) => setKey(event.target.value)} />
          <span className="text-xs text-muted-foreground">
            {isNativeApp() ? "Key 加密保存在本机。更换服务商地址时请重新填写。" : "浏览器关闭或刷新后需要重新填写 Key。"}
          </span>
        </label>
        <p className="text-sm text-muted-foreground">聊天内容会发给你配置的服务。未央的物品记录和照片不会自动发送。</p>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <p role="status" className={message ? "text-sm" : "sr-only"}>{message}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="h-11" disabled={busy}>保存设置</Button>
          {saved && hasKey ? <Button asChild variant="outline" className="h-11"><Link to="/chat">打开聊天</Link></Button> : null}
        </div>
      </form>
      {saved || hasKey ? (
        <Button type="button" variant="ghost" className="mt-2 h-11 text-destructive" disabled={busy} onClick={() => void clear()}>
          清除 AI 配置
        </Button>
      ) : null}
    </div>
  );
}
