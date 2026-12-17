import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { initializeStorage } from "./storage/db";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("找不到页面根节点");

const app = createRoot(root);

async function start() {
  app.render(<p role="status" className="p-6">正在打开本机记录…</p>);
  try {
    await initializeStorage();
    app.render(
      <StrictMode>
        <BrowserRouter><App /></BrowserRouter>
      </StrictMode>,
    );
  } catch {
    app.render(
      <main className="space-y-4 p-6">
        <p role="alert">暂时无法打开本机记录。请关闭其他未央窗口，或检查设备剩余空间后重试。</p>
        <button type="button" className="underline" onClick={() => void start()}>重试</button>
      </main>,
    );
  }
}

void start();
