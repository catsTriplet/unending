import { CapacitorHttp } from "@capacitor/core";
import { isNativeApp } from "@/native/platform";
import type { AiConfig } from "./config";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type VisionMessage = {
  role: "user";
  content: ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
};

const MAX_MESSAGES = 20;
export const MESSAGE_LIMIT = 4000;
const TIMEOUT_MS = 60_000;

export async function requestReply(config: AiConfig, key: string, messages: readonly (ChatMessage | VisionMessage)[], signal: AbortSignal): Promise<string> {
  const headers = { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" };
  const data = { model: config.model, messages: messages.slice(-MAX_MESSAGES - 1), stream: false };
  let status: number;
  let responseData: unknown;

  try {
    if (isNativeApp()) {
      const response = await CapacitorHttp.post({
        url: config.endpoint,
        headers,
        data,
        connectTimeout: 15_000,
        readTimeout: TIMEOUT_MS,
        disableRedirects: true,
      });
      status = response.status;
      responseData = response.data;
    } else {
      const controller = new AbortController();
      const abort = () => controller.abort();
      const timeout = window.setTimeout(abort, TIMEOUT_MS);
      if (signal.aborted) abort();
      else signal.addEventListener("abort", abort, { once: true });
      try {
        const response = await fetch(config.endpoint, {
          method: "POST", headers, body: JSON.stringify(data), redirect: "error", signal: controller.signal,
        });
        status = response.status;
        responseData = await response.json().catch(() => null);
      } finally {
        window.clearTimeout(timeout);
        signal.removeEventListener("abort", abort);
      }
    }
  } catch {
    throw new Error(isNativeApp()
      ? "连接失败或超时，请检查网络和模型地址。"
      : "连接失败或超时，请检查地址、网络和服务商的跨域设置。");
  }

  if (status === 401 || status === 403) throw new Error("服务拒绝了访问，请检查 API Key 和模型权限。");
  if (status === 404) throw new Error("找不到接口或模型，请检查模型地址和模型 ID。");
  if (status === 429) throw new Error("请求太频繁或额度不足，请稍后再试。");
  if ((status === 400 || status === 415 || status === 422) && messages.some((message) => Array.isArray(message.content))) {
    throw new Error("服务拒绝了图片请求，请确认图片识别模型和接口支持图片输入。");
  }
  if (status < 200 || status >= 300) throw new Error("模型服务请求失败（HTTP " + status + "）。");

  if (typeof responseData === "string") {
    try {
      responseData = JSON.parse(responseData);
    } catch {
      throw new Error("模型服务返回的内容不是有效的 JSON。");
    }
  }
  const result = responseData as { choices?: { message?: { content?: unknown } }[] } | null;
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error("模型没有返回文字回复，请检查接口和模型。");
  return content.trim();
}
