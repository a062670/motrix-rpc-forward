import express from "express";
import axios from "axios";
import bodyParser from "body-parser";
import json5 from "json5";

const app = express();
const PORT = 16801; // 對外開放的 port

const dir = "F:\\download\\IDM\\新增資料夾";

// 接收任何類型的原始 body（不要轉成 JSON）
app.use(bodyParser.raw({ type: "*/*" }));

app.post("/jsonrpc", async (req, res) => {
  try {
    const body = json5.parse(req.body.toString("utf8"));
    // 只對 addUri 注入下載目錄;其他方法(如 getGlobalStat)原樣轉發
    if (
      body.method === "aria2.addUri" &&
      Array.isArray(body.params) &&
      body.params[2] &&
      typeof body.params[2] === "object"
    ) {
      body.params[2].dir = dir;
    }

    // 直接轉發到本機的 Motrix RPC
    const response = await axios.post(
      "http://127.0.0.1:16800/jsonrpc",
      Buffer.from(JSON.stringify(body)),
      {
        headers: {
          "Content-Type": req.headers["content-type"] || "application/json",
        },
      }
    );

    res.status(response.status).send(response.data);
  } catch (err) {
    console.error("轉發到本地 Motrix 失敗:", err.message);
    res.status(500).json({ error: "Motrix RPC 轉發失敗", detail: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`B 電腦 proxy 已啟動： http://0.0.0.0:${PORT}/jsonrpc`);
});
