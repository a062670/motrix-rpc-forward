import express from "express";
import axios from "axios";
import bodyParser from "body-parser";

const app = express();
const PORT = 16800; // 和軟體一致

const B_IP = "192.168.2.186:16801";

// 這樣可以接所有格式的 body（raw buffer）
app.use(bodyParser.raw({ type: "*/*" }));

app.post("/jsonrpc", async (req, res) => {
  try {
    // 把收到的原始 body 直接轉發
    const response = await axios.post(
      `http://${B_IP}/jsonrpc`,
      req.body
      //   {
      //     headers: {
      //       "Content-Type": req.headers["content-type"] || "application/json",
      //     },
      //   }
    );

    res.status(response.status).send(response.data);
  } catch (err) {
    console.error("轉發失敗:", err.message);
    res.status(500).json({ error: "轉發失敗", detail: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`A 電腦 proxy 啟動，攔截 http://127.0.0.1:${PORT}/jsonrpc`);
});
