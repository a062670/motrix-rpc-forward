import express from "express";
import axios from "axios";
import bodyParser from "body-parser";
import http from "http";
import { WebSocketServer } from "ws";

const app = express();
const PORT = 16800; // 和軟體一致

const B_IP = "192.168.2.186:16801";

// 這樣可以接所有格式的 body（raw buffer）
app.use(bodyParser.raw({ type: "*/*" }));

// 轉發一段 aria2 JSON-RPC 原始內容到 B 電腦，回傳 B 的回應
async function forwardToB(rawBody) {
  const response = await axios.post(`http://${B_IP}/jsonrpc`, rawBody, {
    headers: { "Content-Type": "application/json" },
  });
  return response;
}

// ---------- 原本的 HTTP POST 路徑（任意盘 等工具用）----------
app.post("/jsonrpc", async (req, res) => {
  try {
    const response = await forwardToB(req.body);
    res.status(response.status).send(response.data);
  } catch (err) {
    console.error("轉發失敗:", err.message);
    res.status(500).json({ error: "轉發失敗", detail: err.message });
  }
});

// ---------- WebSocket 路徑（清云盘 的內嵌網頁用）----------
// 清云盘 點下 Motrix 線路後，會開啟 motrix.jiasuyun.online/toAria2?link=...，
// 該網頁再用 WebSocket 連 127.0.0.1:16800/jsonrpc 送 aria2.addUri。
// express 不處理 WS 升級，所以這裡另外掛一個 WebSocketServer。
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/jsonrpc" });

wss.on("connection", (socket, req) => {
  console.log(`[WS] 連線來自 ${req.socket.remoteAddress} origin=${req.headers.origin || "-"}`);

  socket.on("message", async (data) => {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(String(data));
    try {
      const parsed = JSON.parse(raw.toString("utf8"));
      console.log(`[WS] -> ${parsed.method || "?"}`);
    } catch (e) {
      /* 非 JSON 就原樣轉發 */
    }
    try {
      const response = await forwardToB(raw);
      const payload =
        typeof response.data === "string"
          ? response.data
          : JSON.stringify(response.data);
      socket.send(payload);
    } catch (err) {
      console.error("[WS] 轉發失敗:", err.message);
      // 回一個 JSON-RPC 錯誤，避免對方一直等
      try {
        const id = JSON.parse(raw.toString("utf8")).id ?? null;
        socket.send(JSON.stringify({ jsonrpc: "2.0", id, error: { code: 1, message: err.message } }));
      } catch (e) {
        /* ignore */
      }
    }
  });

  socket.on("close", () => console.log("[WS] 連線關閉"));
  socket.on("error", (e) => console.error("[WS] 錯誤:", e.message));
});

server.listen(PORT, () => {
  console.log(`A 電腦 proxy 啟動`);
  console.log(`  HTTP : http://127.0.0.1:${PORT}/jsonrpc`);
  console.log(`  WS   : ws://127.0.0.1:${PORT}/jsonrpc`);
  console.log(`  轉發到 -> http://${B_IP}/jsonrpc`);
});
