# OwnChat

[English](README.md) · 繁體中文 · [使用手冊](docs/user-guide.zh-TW.md)

**讓你的履歷、作品集或產品文件，變成能回答問題的 AI。**

上傳資料、選好模型，就能分享 `/chat`。你可以讓訪客自由提問，也能只開放三道預設問題。OwnChat 在啟用時先產生答案，之後每次點閱都不消耗模型 token。

## 快速開始

用 Docker 啟動最新發布版。等[管理頁面](http://localhost:3000/admin)開啟後，再執行第二行，就能單獨顯示私人設定碼。

```sh
docker run -d --name ownchat --restart unless-stopped -p 127.0.0.1:3000:3035 -v ownchat-data:/app/data --add-host host.docker.internal:host-gateway ghcr.io/pong1013/ownchat:latest
docker exec ownchat cat /app/data/setup-code
```

1. 在管理頁面貼上設定碼，建立管理員帳號。
2. 新手可用一組 [Gemini 金鑰](https://aistudio.google.com/apikey)設定兩個模型。符合資格的專案享有免費額度，也能[比較 Groq、OpenRouter 和本機 Ollama](docs/user-guide.zh-TW.md#選擇模型)。
3. 加入一份文件，執行設定，接著[問第一個問題](http://localhost:3000/chat)。

預設只在本機開放，需登入才能聊天。[使用手冊](docs/user-guide.zh-TW.md)介紹對外分享、Compose 和更新方式。0.2.0 版使用舊介面，想在新版發布前體驗引導式設定，請[從原始碼建置](docs/user-guide.zh-TW.md#從原始碼建置)。
