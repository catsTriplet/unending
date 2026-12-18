// Run against a built Vite preview with a local Chromium/Chrome binary.
// The bridge is mocked; Android camera UI and ML Kit still need a device test.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const chrome = process.env.CHROME_BIN;
if (!chrome) throw new Error("Set CHROME_BIN to a Chromium or Chrome executable.");
const url = process.env.PREVIEW_URL ?? "http://127.0.0.1:4173";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, description) {
  for (let i = 0; i < 150; i++) {
    const value = await check();
    if (value) return value;
    await wait(40);
  }
  throw new Error(`Timed out: ${description}`);
}

const profile = await mkdtemp(join(tmpdir(), "weiyang-scan-ui-"));
const browser = spawn(chrome, ["--headless", "--disable-dev-shm-usage", "--disable-background-networking",
  "--remote-debugging-port=0", `--user-data-dir=${profile}`,
  ...(process.env.CHROME_NO_SANDBOX === "1" ? ["--no-sandbox"] : []), "about:blank"], { stdio: "ignore" });
const exited = once(browser, "exit");
let socket;
try {
  const port = await until(async () => {
    try { return (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]; }
    catch { return null; }
  }, "Chrome DevTools startup");
  const [page] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await once(socket, "open");
  const pending = new Map();
  let sequence = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  async function send(method, params = {}) {
    const id = ++sequence;
    const reply = new Promise((resolve) => pending.set(id, resolve));
    socket.send(JSON.stringify({ id, method, params }));
    const message = await reply;
    if (message.error) throw new Error(message.error.message);
    return message.result;
  }
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }

  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.androidBridge = {};
    window.scenario = "cancel";
    window.cameraCalls = 0;
    window.Capacitor = {
      PluginHeaders: [
        { name: "App", methods: [{ name: "addListener", rtype: "promise" }, { name: "removeListener", rtype: "promise" }] },
        { name: "SystemBars", methods: [{ name: "setStyle", rtype: "promise" }] },
        { name: "Camera", methods: [{ name: "takePhoto", rtype: "promise" }] },
        { name: "ExpiryText", methods: [{ name: "recognize", rtype: "promise" }] },
      ],
      nativePromise: async (name, method) => {
        if (name === "App" || name === "SystemBars") return "test-handle";
        if (name === "Camera" && method === "takePhoto") {
          cameraCalls++;
          if (scenario === "cancel") throw new Error("User cancelled");
          return { uri: "file:///fixture.png", webPath: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAAH0lEQVR4nGM4u/odVRDDqEGjBo0aNGrQqEGjBg28QQAjoGXMPQxiSwAAAABJRU5ErkJggg==" };
        }
        if (name === "ExpiryText" && method === "recognize") {
          if (scenario === "error") throw new Error("Recognition unavailable");
          if (scenario === "expiry") return { text: "生产日期：20251202\\n有效期至：20271201" };
          return { text: "生产日期：20251202\\n保质期：18个月" };
        }
        throw new Error("Unexpected " + name + "." + method);
      },
    };
  ` });
  await send("Page.navigate", { url });
  const home = () => evaluate(`!!document.querySelector('a[href="/items/scan"]')`);
  const tapHomeCamera = () => evaluate(`document.querySelector('a[href="/items/scan"]').click()`);
  const click = (label) => evaluate(`[...document.querySelectorAll("button")].find(b => b.textContent === ${JSON.stringify(label)}).click()`);
  const inputValue = () => evaluate(`document.querySelector('input[type="date"]')?.value`);
  const text = (label) => evaluate(`document.body.innerText.includes(${JSON.stringify(label)})`);

  await until(home, "home");
  assert.equal(await evaluate("window.cameraCalls"), 0, "Android bridge fixture installed");
  await tapHomeCamera();
  await until(() => evaluate(`cameraCalls === 1 && location.pathname === "/"`), "one tap then cancel back home");
  await evaluate("history.forward()");
  await until(() => text("打开相机"), "forward opens idle scan");
  assert.equal(await evaluate("cameraCalls"), 1);
  assert.equal(await evaluate("document.querySelector('section[aria-label=确认记录]') === null"), true);

  await evaluate(`scenario = "production"`);
  await click("打开相机");
  await until(() => text("没读到有效期，照片已保留，请选日期。"), "production-only manual fallback");
  assert.equal(await inputValue(), "");
  assert.equal(await evaluate(`[...document.querySelectorAll("button")].find(b=>b.textContent==="保存").disabled`), true);
  await evaluate(`(() => {
    const input=document.querySelector('input[type="date"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,"2027-11-08");
    input.dispatchEvent(new Event("input",{bubbles:true}));
  })()`);
  assert.equal(await inputValue(), "2027-11-08");
  await evaluate(`scenario = "cancel"`);
  await click("重拍");
  await until(() => evaluate(`cameraCalls === 3 && [...document.querySelectorAll("button")].some(b=>b.textContent==="重拍"&&!b.disabled)`), "retake cancel");
  assert.equal(await inputValue(), "2027-11-08");
  await click("保存");
  await until(() => evaluate(`/^\\/items\\/[^/]+$/.test(location.pathname) && location.pathname !== "/items/scan"`), "saved item detail");
  await until(() => evaluate(`[...document.images].some(i => i.complete && i.naturalWidth > 0 && i.src.startsWith("blob:"))`), "saved photo");
  assert.ok(await text("2027"));

  await evaluate(`document.querySelector('a[href="/items"]').click()`);
  await until(() => evaluate(`!!document.querySelector('nav a[href="/"]')`), "returned to the collection");
  await evaluate(`document.querySelector('nav a[href="/"]').click(); scenario = "expiry";`);
  await until(home, "back on home");
  await tapHomeCamera();
  await until(() => text("识别到有效期"), "one-tap capture and OCR");
  assert.equal(await evaluate("cameraCalls"), 4);
  assert.equal(await inputValue(), "2027-12-01");
  await evaluate(`scenario = "error"`);
  await click("重拍");
  await until(() => text("识别没有完成，照片已保留，请选日期。"), "OCR error keeps photo and uses manual fallback");
  assert.equal(await inputValue(), "");
  assert.ok(await evaluate(`document.querySelector('section[aria-label=确认记录] img') !== null`));
  console.log("PASS: one-tap camera, cancel and forward, conservative OCR, manual date, photo save.");
} finally {
  socket?.close();
  if (browser.exitCode === null && browser.signalCode === null) browser.kill();
  await exited;
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
