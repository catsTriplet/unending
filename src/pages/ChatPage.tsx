import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MESSAGE_LIMIT, requestReply, type ChatMessage } from "@/ai/chat";
import { readAiConfig, readAiKey } from "@/ai/config";
import {
  appendConversationMessage, createConversation, listConversations, loadConversation,
  matchesChatBinding, migrateSessionChat, readActiveConversation, rememberActiveConversation,
  removeConversation, type Conversation,
} from "@/ai/history";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const historyTime = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" });

export function ChatPage() {
  const [config] = useState(readAiConfig);
  const [items, setItems] = useState<Conversation[]>([]);
  const [current, setCurrent] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unsavedReply, setUnsavedReply] = useState<ChatMessage | null>(null);
  const [error, setError] = useState("");
  const alive = useRef(false);
  const activeRequest = useRef<AbortController | null>(null);
  const messagePane = useRef<HTMLDivElement>(null);
  const followMessages = useRef(true);
  const compatible = !current || matchesChatBinding(current.binding, config);
  const busy = loading || pending;

  useEffect(() => {
    alive.current = true;
    let active = true;
    async function open() {
      await migrateSessionChat(config);
      const saved = await listConversations();
      const preferred = readActiveConversation();
      const initial = preferred === null ? saved[0] : saved.find((item) => item.id === preferred);
      const transcript = initial ? await loadConversation(initial.id) : [];
      if (!active) return;
      setItems(saved);
      setCurrent(initial ?? null);
      setMessages(transcript);
    }
    void open().catch(() => {
      if (active) setError("无法打开本机聊天记录，请返回聊天页重试。");
    }).finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      alive.current = false;
      activeRequest.current?.abort();
    };
  }, [config]);

  useEffect(() => {
    const pane = messagePane.current;
    if (!pane) return;
    const observer = new ResizeObserver(() => {
      if (followMessages.current) pane.scrollTop = pane.scrollHeight;
    });
    observer.observe(pane);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const pane = messagePane.current;
    if (pane && followMessages.current) pane.scrollTop = pane.scrollHeight;
  }, [messages, pending, unsavedReply]);

  function select(item: Conversation | null, transcript: ChatMessage[]) {
    followMessages.current = true;
    setCurrent(item);
    setMessages(transcript);
    setDraft("");
    setUnsavedReply(null);
    setError("");
    setHistoryOpen(false);
    rememberActiveConversation(item?.id ?? "");
  }

  function update(item: Conversation, transcript: ChatMessage[]) {
    setCurrent(item);
    setMessages(transcript);
    setItems((previous) => [item, ...previous.filter((entry) => entry.id !== item.id)]);
    rememberActiveConversation(item.id);
  }

  async function openConversation(item: Conversation) {
    if (busy || unsavedReply) return;
    setLoading(true);
    try {
      const transcript = await loadConversation(item.id);
      if (transcript.length === 0) {
        setItems(await listConversations());
        throw new Error("这条对话已删除。");
      }
      select({ ...item, size: transcript.length }, transcript);
    } catch {
      setError("无法打开这条对话，请刷新历史后重试。");
    } finally {
      setLoading(false);
    }
  }

  async function deleteCurrent() {
    if (!current || busy) return;
    setLoading(true);
    setError("");
    try {
      await removeConversation(current.id);
      setItems((previous) => previous.filter(({ id }) => id !== current.id));
      select(null, []);
      setDeleteOpen(false);
    } catch {
      setError("删除失败，请重试。");
    } finally {
      setLoading(false);
    }
  }

  async function saveReply(item: Conversation, transcript: ChatMessage[], reply: ChatMessage) {
    try {
      const updated = await appendConversationMessage(item, reply);
      if (!alive.current) return;
      update(updated, [...transcript, reply]);
      setUnsavedReply(null);
    } catch {
      if (!alive.current) return;
      setUnsavedReply(reply);
      setError("回复已收到，但没能存进本机。可以重试保存。");
    }
  }

  async function ask(retry: boolean) {
    const content = draft.trim();
    if (!config || !compatible || busy || unsavedReply || activeRequest.current || (!retry && !content)) return;
    if (retry && (!current || messages.at(-1)?.role !== "user")) return;

    followMessages.current = true;
    const controller = new AbortController();
    activeRequest.current = controller;
    setPending(true);
    setError("");
    try {
      const key = await readAiKey(config).catch(() => "");
      if (controller.signal.aborted) return;
      if (!key) throw new Error("请先在 AI 设置填写 API Key。");

      let item = current;
      let transcript = messages;
      if (!retry) {
        const question: ChatMessage = { role: "user", content };
        item = current ? await appendConversationMessage(current, question) : await createConversation(config, question);
        if (controller.signal.aborted) return;
        transcript = [...messages, question];
        update(item, transcript);
        setDraft("");
      }

      const answer = await requestReply(config, key, transcript, controller.signal);
      if (!controller.signal.aborted && item) {
        await saveReply(item, transcript, { role: "assistant", content: answer });
      }
    } catch (caught) {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "发送失败，请重试。");
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 px-4 pb-2">
        <Button type="button" variant="outline" className="h-11" disabled={busy || Boolean(unsavedReply)}
          onClick={async () => {
            setError("");
            try {
              setItems(await listConversations());
              setHistoryOpen(true);
            } catch { setError("无法读取历史对话，请重试。"); }
          }}>历史对话</Button>
        <Button type="button" variant="outline" className="h-11" disabled={busy || Boolean(unsavedReply) || (!current && !draft)}
          onClick={() => select(null, [])}>开始新对话</Button>
        {current ? (
          <Button type="button" variant="ghost" className="h-11 text-destructive" disabled={busy || Boolean(unsavedReply)}
            onClick={() => setDeleteOpen(true)}>删除对话</Button>
        ) : null}
        <Link to="/me/ai" className="ml-auto inline-flex h-11 shrink-0 items-center px-1 text-sm text-primary">AI 设置</Link>
      </header>
      <div ref={messagePane} className="chat-messages min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2"
        onScroll={(event) => {
          const pane = event.currentTarget;
          followMessages.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 36;
        }}>
        {loading ? <p role="status" className="text-sm text-muted-foreground">正在打开聊天记录…</p> : null}
        {!config ? (
          <p className="mb-3 rounded-xl border border-border bg-card p-4 text-sm">可以查看本机历史。发送新消息前，请在 AI 设置填写模型和 API Key。</p>
        ) : !compatible ? (
          <p className="mb-3 rounded-xl border border-border bg-card p-4 text-sm">这条对话使用了不同的模型或地址。要用当前设置发消息，请开始新对话。</p>
        ) : null}
        <div role="log" aria-label="聊天消息" className="grid gap-3">
          {messages.map((message, index) => (
            <Bubble key={index} role={message.role}>{message.content}</Bubble>
          ))}
          {unsavedReply ? <Bubble role="assistant">{unsavedReply.content}</Bubble> : null}
        </div>
        <p role="status" className={pending ? "mt-2 text-sm text-muted-foreground" : "sr-only"}>{pending ? "正在等待回复…" : ""}</p>
        {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
        {unsavedReply && current ? (
          <Button type="button" variant="outline" className="mt-2 h-11" disabled={busy} onClick={async () => {
            setLoading(true);
            setError("");
            try { await saveReply(current, messages, unsavedReply); } finally { if (alive.current) setLoading(false); }
          }}>重试保存回复</Button>
        ) : null}
      </div>
      {config && compatible && !unsavedReply ? (
        <form onSubmit={send} className="chat-composer shrink-0 border-t border-border px-3 py-2">
          {!busy && current && messages.at(-1)?.role === "user" ? (
            <Button type="button" variant="outline" className="mb-2 h-9" onClick={() => void ask(true)}>重试回复</Button>
          ) : null}
          <div className="flex items-end gap-2">
            <Textarea aria-label="消息" placeholder="输入消息" rows={2} maxLength={MESSAGE_LIMIT}
              className="max-h-24 min-h-11 min-w-0 flex-1 resize-none bg-background text-base md:text-base" value={draft}
              disabled={busy} onChange={(event) => setDraft(event.target.value)} />
            <Button type="submit" className="h-11 px-4" disabled={!draft.trim() || busy}>发送</Button>
          </div>
        </form>
      ) : null}

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-h-[82dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>历史对话</DialogTitle>
            <DialogDescription>聊天记录保存在这台设备上。</DialogDescription>
          </DialogHeader>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {items.length ? (
            <ul className="grid gap-2">
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" disabled={busy} aria-current={current?.id === item.id ? "true" : undefined}
                    className="grid min-h-12 w-full gap-1 rounded-lg border bg-card px-3 py-2 text-left hover:bg-muted aria-[current=true]:bg-secondary"
                    onClick={() => void openConversation(item)}>
                    <span className="break-words text-sm">{item.title}</span>
                    <span className="text-xs text-muted-foreground">{historyTime.format(item.updatedAt)} · {item.binding?.model ?? "旧版对话"}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">还没有对话。</p>}
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除这条对话？</DialogTitle>
            <DialogDescription>这条对话的本机聊天记录将被删除。</DialogDescription>
          </DialogHeader>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDeleteOpen(false)}>取消</Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void deleteCurrent()}>确认删除</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Bubble({ role, children }: { role: ChatMessage["role"]; children: string }) {
  return (
    <div className={role === "user" ? "ml-8 rounded-xl bg-accent p-3" : "mr-8 rounded-xl border border-border bg-card p-3"}>
      <p className="mb-1 text-xs text-muted-foreground">{role === "user" ? "你" : "AI"}</p>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{children}</p>
    </div>
  );
}
