import type { ChatMessage } from "./chat";

const DB_NAME = "weiyang-chat";
const CONVERSATIONS = "conversations";
const TRANSCRIPTS = "transcripts";
const ACTIVE_KEY = "weiyang.ai.active";
const LEGACY_KEY = "weiyang.ai.chat";
const MIGRATION_KEY = "weiyang.ai.chat.migration";

export interface ChatBinding {
  endpoint: string;
  model: string;
}

export interface Conversation {
  id: string;
  title: string;
  binding: ChatBinding | null;
  updatedAt: number;
  size: number;
}

export function matchesChatBinding(a: ChatBinding | null, b: ChatBinding | null): boolean {
  return Boolean(a && b && a.endpoint === b.endpoint && a.model === b.model);
}

function readRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("聊天记录读写失败"));
  });
}

async function openDb(): Promise<IDBDatabase> {
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(CONVERSATIONS, { keyPath: "id" });
    request.result.createObjectStore(TRANSCRIPTS);
  };
  return readRequest(request);
}

async function transaction<T>(
  mode: IDBTransactionMode,
  run: (conversations: IDBObjectStore, transcripts: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const db = await openDb();
  try {
    const tx = db.transaction([CONVERSATIONS, TRANSCRIPTS], mode);
    const committed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("聊天记录保存失败"));
    });
    try {
      const [result] = await Promise.all([run(tx.objectStore(CONVERSATIONS), tx.objectStore(TRANSCRIPTS)), committed]);
      return result;
    } catch (error) {
      try { tx.abort(); } catch { /* The transaction already ended. */ }
      throw error;
    }
  } finally {
    db.close();
  }
}

function summary(id: string, binding: ChatBinding | null, messages: readonly ChatMessage[]): Conversation {
  const firstMessage = messages.find((message) => message.role === "user")?.content.trim().replace(/\s+/g, " ");
  const title = firstMessage || "未命名对话";
  return {
    id,
    binding: binding ? { endpoint: binding.endpoint, model: binding.model } : null,
    title: title.length > 48 ? title.slice(0, 48) + "…" : title,
    size: messages.length,
    updatedAt: Date.now(),
  };
}

export async function listConversations(): Promise<Conversation[]> {
  const items = await transaction("readonly", (conversations) => readRequest<Conversation[]>(conversations.getAll()));
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadConversation(id: string): Promise<ChatMessage[]> {
  return transaction("readonly", async (_conversations, transcripts) =>
    (await readRequest<ChatMessage[] | undefined>(transcripts.get(id))) ?? []);
}

export async function createConversation(binding: ChatBinding, firstMessage: ChatMessage): Promise<Conversation> {
  const item = summary(crypto.randomUUID(), binding, [firstMessage]);
  await transaction("readwrite", async (conversations, transcripts) => {
    await Promise.all([readRequest(conversations.add(item)), readRequest(transcripts.add([firstMessage], item.id))]);
  });
  return item;
}

export function appendConversationMessage(item: Conversation, message: ChatMessage): Promise<Conversation> {
  return transaction("readwrite", async (conversations, transcripts) => {
    const [current, messages] = await Promise.all([
      readRequest<Conversation | undefined>(conversations.get(item.id)),
      readRequest<ChatMessage[] | undefined>(transcripts.get(item.id)),
    ]);
    if (!current || !messages || messages.length !== item.size || current.size !== item.size) {
      throw new Error("这条对话已在别处更新或删除，请重新打开它。");
    }
    const next = { ...current, size: messages.length + 1, updatedAt: Date.now() };
    await Promise.all([
      readRequest(conversations.put(next)),
      readRequest(transcripts.put([...messages, message], item.id)),
    ]);
    return next;
  });
}

export function removeConversation(id: string): Promise<void> {
  return transaction("readwrite", async (conversations, transcripts) => {
    await Promise.all([readRequest(conversations.delete(id)), readRequest(transcripts.delete(id))]);
  });
}

export async function clearChatHistory(): Promise<void> {
  await transaction("readwrite", async (conversations, transcripts) => {
    await Promise.all([readRequest(conversations.clear()), readRequest(transcripts.clear())]);
  });
  localStorage.removeItem(ACTIVE_KEY);
  sessionStorage.removeItem(LEGACY_KEY);
  sessionStorage.removeItem(MIGRATION_KEY);
}

export function readActiveConversation(): string | null {
  try { return localStorage.getItem(ACTIVE_KEY); } catch { return null; }
}

export function rememberActiveConversation(id: string): void {
  try { localStorage.setItem(ACTIVE_KEY, id); } catch { /* History is still available in IndexedDB. */ }
}

export async function migrateSessionChat(binding: ChatBinding | null): Promise<void> {
  const raw = sessionStorage.getItem(LEGACY_KEY);
  if (!raw) return;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return; }
  if (!Array.isArray(parsed)) return;
  const messages = parsed.filter((entry): entry is ChatMessage =>
    (entry?.role === "user" || entry?.role === "assistant") && typeof entry.content === "string",
  );
  if (!messages.length) return;

  const id = sessionStorage.getItem(MIGRATION_KEY) ?? crypto.randomUUID();
  sessionStorage.setItem(MIGRATION_KEY, id);
  const item = summary(id, binding, messages);
  await transaction("readwrite", async (conversations, transcripts) => {
    if (await readRequest(conversations.get(id))) return;
    await Promise.all([readRequest(conversations.add(item)), readRequest(transcripts.add(messages, item.id))]);
  });
  if (readActiveConversation() === null) rememberActiveConversation(id);
  sessionStorage.removeItem(LEGACY_KEY);
  sessionStorage.removeItem(MIGRATION_KEY);
}
