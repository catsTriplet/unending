import { Capacitor, registerPlugin } from "@capacitor/core";

export interface AiConfig {
  endpoint: string;
  model: string;
  visionModel?: string;
}

interface AiCredentialPlugin {
  read(): Promise<{ credential: string }>;
  save(options: { credential: string }): Promise<void>;
  clear(): Promise<void>;
}

const CONFIG_KEY = "weiyang.ai.config";
const credentials = registerPlugin<AiCredentialPlugin>("AiCredential");
const hasNativeCredentials = () => Capacitor.isNativePlatform();
let browserCredential = "";

export function chatEndpoint(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("请输入完整的 HTTPS 模型地址。");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("请使用不含用户名、密码、查询参数或片段的 HTTPS 地址。");
  }
  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/chat/completions") ? path : path + (path ? "" : "/v1") + "/chat/completions";
  return url.href;
}

export function readAiConfig(): AiConfig | null {
  try {
    const value = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? "null");
    if (typeof value?.endpoint !== "string" || typeof value.model !== "string" || !value.model.trim()) return null;
    return { endpoint: chatEndpoint(value.endpoint), model: value.model,
      visionModel: typeof value.visionModel === "string" ? value.visionModel.trim() || undefined : undefined };
  } catch {
    return null;
  }
}

export async function readAiKey(config = readAiConfig()): Promise<string> {
  if (!config) return "";
  const value = hasNativeCredentials() ? (await credentials.read()).credential : browserCredential;
  if (!value) return "";
  const credential = JSON.parse(value) as { origin: string; key: string };
  return credential.origin === new URL(config.endpoint).origin ? credential.key : "";
}

export async function saveAiConfig(address: string, modelName: string, inputKey: string, visionModelName = ""): Promise<void> {
  const endpoint = chatEndpoint(address);
  const model = modelName.trim();
  const key = inputKey.trim();
  if (!model) throw new Error("请填写服务商提供的模型 ID。");
  if (!key) throw new Error("请填写 API Key。");
  if (!/^[!-~]+$/.test(key)) throw new Error("API Key 不能包含空格或非 ASCII 字符。");

  const credential = JSON.stringify({ origin: new URL(endpoint).origin, key });
  if (hasNativeCredentials()) await credentials.save({ credential });
  else browserCredential = credential;
  localStorage.setItem(CONFIG_KEY, JSON.stringify({ endpoint, model, visionModel: visionModelName.trim() || undefined }));
}

export async function clearAiConfig(): Promise<void> {
  if (hasNativeCredentials()) await credentials.clear();
  browserCredential = "";
  localStorage.removeItem(CONFIG_KEY);
}
