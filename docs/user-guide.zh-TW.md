# OwnChat 使用手冊

[English](user-guide.md) · 繁體中文 · [專案介紹](../README.zh-TW.md)

先拿一份簡單的文件試試看。把「工作室早上九點開門」存成 `hours.txt`。完成設定後，問 AI「工作室幾點開門？」就能比對回答與文件內容。

## 啟動 OwnChat

在已啟動 Docker 的 x64 或 ARM64 電腦上，選一種方式安裝。兩者都能開啟[管理頁面](http://localhost:3000/admin)和[聊天頁面](http://localhost:3000/chat)。日後更新請沿用相同的方式與資料卷。0.2.0 版使用舊介面，想在新版發布前體驗引導式設定，請[從原始碼建置](#從原始碼建置)。

### Docker Run

依照[快速開始](../README.zh-TW.md#快速開始)的指令，啟動最新發布版。

### Docker Compose

把 [docker-compose.yml](../docker-compose.yml) 存進獨立資料夾。在該資料夾開啟終端機，使用 Compose v2 執行 `docker compose up -d`。

### 從原始碼建置

在專案根目錄執行 `docker build -t ownchat:local .`。若用 Docker Run，把啟動指令最後的映像檔名稱換成 `ownchat:local`。若用 Compose，在本機 `.env` 設定 `OWNCHAT_IMAGE=ownchat:local`，再執行 `docker compose up -d --pull never`。日後更新需重新建置。

## 四步取得第一個回答

左側導覽會顯示已儲存的進度。手機上點「設定進度」就能看到七個項目，只有四項必填。重新整理後會回到下一個待辦步驟，尚未儲存的變更可能遺失。

### 1. 建立管理員

開啟[管理頁面](http://localhost:3000/admin)。0.2.0 版請直接用下表的指令。使用引導式設定時，選擇 **Docker Run** 或 **Docker Compose**，點「複製指令」。在執行 Docker 的電腦上，開啟終端機或 PowerShell 執行。若無法自動複製，可手動選取下方指令。

| 安裝方式 | 單獨顯示設定碼 |
| --- | --- |
| Docker Run | `docker exec ownchat cat /app/data/setup-code` |
| Compose，請在專案資料夾執行 | `docker compose exec -T ownchat cat /app/data/setup-code` |

將結果貼到「設定碼」，輸入電子郵件和至少八個字元的密碼，建立管理員帳號。重啟容器後設定碼仍有效，直到第一個管理員建立成功就會失效。請保密設定碼和含有設定碼的啟動日誌。

**找不到設定碼？** 等管理頁面載入後再試。用 `docker ps` 確認容器名稱，或用 `docker compose ps` 確認服務。若曾指定 `OWNCHAT_SETUP_CODE`，請直接用該值。手動設定碼優先，系統不會再產生新檔案。已完成初始化的網站會顯示登入頁。

### 0.1.0 版

這個版本必須手動指定設定碼。其他版本也可以在啟動前自行設定。建立私密的 `.env`，輸入 `OWNCHAT_SETUP_CODE=`，等號後接密碼管理器產生的專用隨機長字串。不要把檔案放進 Git。Compose 會讀取同資料夾的 `.env`。使用 Docker Run 時，在映像檔名稱前加上 `--env-file .env`。如需套用變更，請沿用原資料卷重建容器。

### 2. 設定 AI 模型

在「設定 AI 模型」中選擇兩個模型。聊天模型負責寫回答，向量化模型負責從文件裡找出相關段落。最簡單的方式是選 **Google Gemini**，建立一組金鑰，貼到兩個 API 金鑰欄位。分別測試並儲存兩個模型。儲存後金鑰保留在伺服器，介面會將它隱藏。

### 選擇模型

傳送文件前，請確認使用資格、隱私條款及計費方式。免費方案和可用模型可能因帳號、專案與地區而異。若模型處理必須留在本機，兩個模型都請選本機服務。

| 選項 | 取得金鑰與開始使用 | 額度 |
| --- | --- | --- |
| Gemini · 一組金鑰就能設定兩個模型 | 登入 [Google AI Studio](https://aistudio.google.com/apikey)，按「Create API key」，選擇或建立專案。使用 `gemini-3.5-flash-lite` 和 `gemini-embedding-001`。 | 符合資格的專案有[免費方案](https://aistudio.google.com/docs/pricing)。[每日請求額度](https://aistudio.google.com/docs/rate-limits)於美國太平洋時間午夜重設。 |
| Groq · 快速聊天 | 登入 [Groq Console](https://console.groq.com/keys)，按「Create API Key」，命名後確認。使用 `qwen/qwen3.8-27b`。 | [免費額度](https://console.groq.com/docs/rate-limits)依模型而定。回應標頭 `x-ratelimit-reset-requests` 會顯示重設倒數。 |
| OpenRouter · 試用不同模型 | 在 [API Keys](https://openrouter.ai/settings/keys) 按「Create Key」，命名後確認。`openrouter/free` 會選擇可用的免費模型。 | 有[每分鐘及每日上限](https://openrouter.ai/docs/api_reference/limits)，每日額度在 UTC 午夜重設。 |
| Ollama · 本機運算 | [下載 Ollama](https://ollama.com/download) 並啟動，在主機依序執行 `ollama pull llama3.2` 和 `ollama pull nomic-embed-text`。 | 使用自己的硬體，無需雲端金鑰，也不占雲端額度。請確認容器能連到 `http://host.docker.internal:11434`。 |

Groq 和 OpenRouter 的推薦配置只設定聊天模型。請將金鑰貼到「聊天模型」，另選 Gemini 或 Ollama 等向量化服務。使用自訂 [OpenAI 相容服務](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/)時，請填入供應商提供的伺服器網址、模型 ID 與憑證。

**進階設定可選填。** 拖動滑桿或輸入精確數值。降低溫度能讓回答較穩定，限制輸出 token 可縮短回覆，連線較慢可增加等待秒數。模型支援時才調整向量維度。恢復預設值即可交由供應商決定。

**連線失敗？** 檢查模型 ID、金鑰、伺服器網址與剩餘額度。若使用 Ollama，請確認服務已啟動、兩個模型都已下載，且 Docker 能連到主機。再次測試成功後再儲存。

測試連線、建立索引、產生預設答案和即時提問都可能消耗供應商額度。使用雲端模型時，服務商會收到處理所需的文字。OwnChat 的每日提問上限與供應商計費分開計算。

### 3. 建立知識庫

選「建立知識庫」，選取 `hours.txt` 並按「加入文件」。要加入網頁，輸入網址後按「加入網頁」。在這裡也可以替換或刪除草稿中的來源。

可上傳有文字層的 PDF、DOCX、Markdown、TXT、CSV，或加入提供 HTML 的公開 HTTP 或 HTTPS 網頁。掃描版 PDF 請先辨識文字，純文字檔請使用 UTF-8。每份檔案或網頁上限 10 MiB，草稿最多 100 個來源，儲存的輸入資料合計上限 50 MiB。過大的文字內容或索引仍可能超過處理上限。

### 4. 啟用 AI

選「啟用 AI」並按「開始設定」。系統會測試模型、建立索引並產生預設答案，進度條會顯示目前階段。達到 4/4 後導覽會收合。開啟[聊天頁面](http://localhost:3000/chat)試問開頭的問題。日後展開「設定進度」即可管理各項設定。

新增、替換或刪除來源只會修改草稿。按「更新知識庫」並成功完成設定，才會一起發布新的來源、模型配置和預設答案。更新期間及失敗後都能繼續使用先前版本。修正問題後按「重試設定」。

## 選填項目

### AI 個人化

可設定名稱、頭像、簡介、歡迎訊息和人格。「僅限知識庫」要求 AI 依照資料回答，「混合回答」允許補充一般知識。也能控制是否顯示來源名稱。

「網站預設語言」控制介面。優先使用訪客已選擇的英文或繁體中文，其次採用網站設定，最後才跟隨瀏覽器。「回答語言」則獨立控制 AI 回覆。頂部選單會在目前瀏覽器記住語言和外觀，可選淺色、深色或跟隨系統。

### 預設問答

預設有三題，最多可儲存 20 題。若希望未登入訪客只能按這些按鈕，請選「訪客限預設問答」。修改問題草稿後，需再次啟用 AI。系統會預先產生答案，快取在部署主機的持久化資料卷，供訪客共用。每位訪客每個版本每題可看一次，點閱時不會呼叫模型，也不扣即時提問額度。

管理員可直接編輯已發布的答案，儲存後立即生效且移除原來源清單。下次成功啟用會依最新草稿和 AI 設定重新產生所有答案，覆蓋手動編輯的內容。

### 訪客及註冊權限

| 聊天模式 | 訪客可以做什麼 |
| --- | --- |
| 公開聊天 | 未登入或已登入的訪客都能使用預設問答和自由提問。 |
| 訪客限預設問答 | 未登入可查看預設答案，登入後才能自由提問。 |
| 必須登入 | 登入後才能使用預設問答和自由提問。 |

註冊政策另行設定。「開放註冊」允許用密碼或已設定的 Google 登入建立帳號。「限制註冊」要求新帳號使用允許名單內已驗證的 Google 信箱或網域。「關閉註冊」禁止新帳號，現有使用者仍可登入。新安裝預設為「必須登入」和「關閉註冊」，起初只有管理員可用。

即時提問預設每人每天 10 題、全站每天 100 題，在 UTC 午夜重設。任一上限設為 0 即可停用對應的即時提問。登入後依帳號計算。未登入時，預設問答使用紀錄與個人額度依瀏覽器簽章 Cookie 識別，換瀏覽器或清除 Cookie 可能重置個人紀錄，全站額度仍有效。

## 分享與維護

### Google 登入與 HTTPS

如需 Google 登入，在 `.env` 設定 `OWNCHAT_GOOGLE_CLIENT_ID` 為 Google OAuth 網頁用戶端 ID。把網站來源加到「已授權的 JavaScript 來源」。本機測試請加入 `http://localhost` 和 `http://localhost:3000`。[Google 設定說明](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid)

預設只允許本機連線。對外分享前，先檢查訪客權限，在主機配置 HTTPS 反向代理，並於 `.env` 設定 `OWNCHAT_SECURE_COOKIE=true`，讓瀏覽器只透過 HTTPS 傳送工作階段及訪客 Cookie。本機 HTTP 保留預設值。修改環境變數後，Compose 請執行 `docker compose up -d`。

### 備份與更新

`/app/data` 資料卷包含帳號、供應商憑證、上傳檔案和知識庫。Docker Run 使用 `ownchat-data`。Compose 通常會加上專案名稱前綴，請保留相同的目錄和專案名稱。避免執行 `docker compose down -v`，這會刪除資料卷。

備份前先停止 OwnChat。可從 Docker Desktop 的 **Volumes** 匯出對應資料卷並妥善保管。也能在 POSIX shell 中使用以下 Compose 指令。備份檔會存到目前目錄。使用 Docker Run 時，請將前兩行換成 `docker stop ownchat` 和 `id=ownchat`。

```sh
docker compose stop ownchat
id=$(docker compose ps -aq ownchat)
(umask 077; docker run --rm --volumes-from "$id":ro alpine tar -czf - -C /app/data . > "ownchat-$(date +%Y%m%d-%H%M%S).tar.gz")
```

先確認備份可用再替換容器。Compose 使用者依序執行 `docker compose pull` 和 `docker compose up -d`。Docker Run 使用者先執行 `docker pull ghcr.io/pong1013/ownchat:latest`，再執行 `docker rm ownchat`，用原本的資料卷及自訂設定重新執行啟動指令。

若從舊版 ArticleMind 移轉，請建立新的 OwnChat 資料卷，從管理頁面重新匯入原始文件。

## 本機驗證

準備 Node.js 20 以上版本、pnpm 和 Python 3.11 以上版本。在專案根目錄執行以下檢查。

```sh
(cd chatbot-gui && pnpm install --frozen-lockfile)
python3 -c 'from pathlib import Path; paths = list(Path("chatbot-server").rglob("*.py")); assert paths; [compile(p.read_bytes(), str(p), "exec") for p in paths]; print(f"Compiled {len(paths)} Python files")'
(cd chatbot-gui && CI=true pnpm --config.verify-deps-before-run=false test --watchAll=false --runInBand && pnpm --config.verify-deps-before-run=false run build)
```

端對端冒煙測試需要 Docker 與 Python 3。預設會建置獨立映像檔，透過受控的本機模型服務測試全新安裝。可用 `--image` 指定既有本機映像檔標籤。

```sh
python3 verification/issue-9/smoke.py
```

## 發布版本映像檔

維護者發布標籤為 `vMAJOR.MINOR.PATCH` 的 GitHub Release 後，GitHub Actions 會分別建置及測試 AMD64 和 ARM64 映像檔，再發布多平台映像檔到 GHCR。首次推送後請先確認套件已設為公開，再建議使用者匿名下載。

穩定版 `v1.2.3` 會產生 `1.2.3`，並在沒有較新穩定版占用時更新 `1.2`、`1` 和 `latest`。預發布版如 `v1.2.3-rc.1` 只產生完整版本標籤。可在 `OWNCHAT_IMAGE` 指定版本控制 Compose 升級時機。

若要為已發布版本補建映像檔，在預設分支選 **Actions → Publish OwnChat image → Run workflow**，輸入標籤，例如 `v0.1.0`。此操作會建置該標籤的原始碼，保留既有的版本下載項目。
