# OwnChat user guide

English · [繁體中文](user-guide.zh-TW.md) · [Overview](../README.md)

Try a small file first. Save “The studio opens at 9 am” as `hours.txt`. After setup, ask “When does the studio open?” and compare the answer with your file.

## Run OwnChat

Choose one method on an x64 or ARM64 computer with Docker running. Both serve [Admin](http://localhost:3000/admin) and [Chat](http://localhost:3000/chat). Use the same method and data volume for updates. Version 0.2.0 uses the earlier interface. [Build from source](#build-from-source) to try guided setup before release.

### Docker Run

Use the [quick start](../README.md#quick-start) for the latest published release.

### Docker Compose

Save [docker-compose.yml](../docker-compose.yml) in its own folder. In a terminal there, run `docker compose up -d` with Compose v2.

### Build from source

From the repository root, run `docker build -t ownchat:local .`. In the Docker Run command, replace the final image name with `ownchat:local`. For Compose, set `OWNCHAT_IMAGE=ownchat:local` in a local `.env` and run `docker compose up -d --pull never`. Rebuild locally for updates.

## Four steps to your first answer

The sidebar shows saved progress. On mobile, tap **Setup progress** to see all seven sections. Only four are required. Reload to resume at the next step. Unsaved edits may be lost.

### 1. Create your administrator

Open [Admin](http://localhost:3000/admin). For version 0.2.0, use the matching command in the table. In guided setup, choose **Docker Run** or **Docker Compose**, click **Copy command** and run it in Terminal or PowerShell on the Docker host. If copying fails, select the matching command below.

| Method | Show only the setup code |
| --- | --- |
| Docker Run | `docker exec ownchat cat /app/data/setup-code` |
| Compose, in your project folder | `docker compose exec -T ownchat cat /app/data/setup-code` |

Paste the result under **Setup code**. Enter your email and a password of at least eight characters, then create your account. The code survives restarts and expires when the first administrator signs up. Keep it private, including any startup logs containing it.

**No code?** Wait until Admin loads, then retry. Check `docker ps` for a different container name or `docker compose ps` for the service. If you supplied `OWNCHAT_SETUP_CODE`, use its value directly. A manual code takes precedence and generates no new file. Existing installations show sign-in.

### Version 0.1.0

This version requires a manual code. For any version, you can supply your own before startup. Save `OWNCHAT_SETUP_CODE=` followed by a long unique value from a password manager in a private `.env`. Keep it out of Git. Compose reads it beside the Compose file. For Docker Run, insert `--env-file .env` before the image name. Recreate the container with the same volume to apply changes.

### 2. Set up AI models

Select **AI models**. The chat model writes replies. The embedding model helps find relevant passages. You need both. For the shortest path, select **Google Gemini**, create a key and paste it into both API key fields. Test and save each model separately. Keys stay on the server and are hidden after saving.

### Choose a model

Check eligibility, privacy terms and billing before sending documents. Free plans and models vary by account, project and region. To keep model processing local, run both models locally.

| Option | How to start | Allowance |
| --- | --- | --- |
| Gemini · one key for both roles | In [Google AI Studio](https://aistudio.google.com/apikey), choose **Create API key**, then select or create a project. Use `gemini-3.5-flash-lite` and `gemini-embedding-001`. | Eligible projects get a [free tier](https://aistudio.google.com/docs/pricing). [Daily requests](https://aistudio.google.com/docs/rate-limits) reset at midnight Pacific time. |
| Groq · fast chat | Sign in to [Groq Console](https://console.groq.com/keys), select **Create API Key**, name it and confirm. Use `qwen/qwen3.8-27b`. | [Free limits](https://console.groq.com/docs/rate-limits) vary by model. The `x-ratelimit-reset-requests` header shows the reset countdown. |
| OpenRouter · try different models | In [API Keys](https://openrouter.ai/settings/keys), choose **Create Key**, name it and confirm. `openrouter/free` selects an available free model. | [Per-minute and daily caps](https://openrouter.ai/docs/api_reference/limits) apply. Daily allowances reset at midnight UTC. |
| Ollama · local processing | [Download Ollama](https://ollama.com/download), start it, then run `ollama pull llama3.2` and `ollama pull nomic-embed-text` on the host. | Uses your hardware without a cloud key or hosted quota. Check that the container can reach `http://host.docker.internal:11434`. |

Groq and OpenRouter configure chat only. Paste the key under **Chat model** and choose a separate embedding provider such as Gemini or Ollama. With a custom [OpenAI-compatible endpoint](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/), supply the provider's base URL, model ID and credentials.

**Advanced settings** are optional. Drag a slider or type an exact value. Lower temperature for more consistent replies, limit output tokens for shorter answers, or increase the timeout in seconds for slow connections. Change embedding dimensions only if supported. Restore defaults to let the provider choose.

**Connection failed?** Check the model ID, key, base URL and remaining quota. For Ollama, check that the server is running, both models are installed and Docker can reach the host. Retry each test before saving.

Connection tests, indexing, preset generation, and live questions call the configured providers. For hosted models, the provider receives the text needed for those operations. Check provider privacy terms and usage limits before uploading private material. OwnChat's live question limits apply independently of provider billing.

### 3. Build your Knowledge Base

Choose **Knowledge Base**, select `hours.txt` and click **Add file**. For a webpage, enter its URL and click **Add webpage**. Replace or delete draft sources here.

Upload text-based PDF, DOCX, Markdown, TXT or CSV, or add a public HTTP or HTTPS webpage that serves HTML. OwnChat extracts selectable text from PDFs. Use UTF-8 for plain-text uploads. Each file or downloaded webpage is limited to 10 MiB. The draft supports up to 100 sources and 50 MiB of stored draft inputs. Large extracted documents or indexes can also hit processing limits.

### 4. Activate AI

Select **Activate AI** and **Start setup**. Watch the progress bar while OwnChat tests the models, indexes sources and generates preset answers. At 4/4 the sidebar collapses. Open [Chat](http://localhost:3000/chat) and ask your test question. Expand **Setup progress** again to manage any step.

Adding, replacing or deleting a source edits the draft. Click **Update Knowledge Base** to publish changes. The wizard tests the saved model configurations, builds and tests the candidate Knowledge Base, generates the saved Preset Answers, and publishes them together. The previous active version stays available during the update and after a failure. Use **Retry setup** after correcting the problem. Run another successful setup to apply new model configurations to the published Knowledge Base.

## Optional settings

### Personalization

Choose a name, avatar, introduction, welcome message and personality. **Knowledge Base only** asks the AI to stick to your sources. **Mixed answers** allows general knowledge. You can also show or hide source names.

**Site language** controls the interface. A visitor's saved English or Traditional Chinese choice takes priority, then your site default, then their browser language. **Answer language** controls AI replies separately. The top bar remembers the language and appearance in this browser. Choose Light, Dark or System.

### Preset questions

Start with three questions or save up to 20. Enable **Limited public chat** to offer guests only these buttons. Activate again after changing draft questions. The shared answer cache lives in the persistent volume. Editing a published answer takes effect immediately and clears its source list.

An administrator can edit a published Preset Answer without calling a model. The next successful setup regenerates answers from the saved draft and current assistant settings, replacing any manual edits. Opening an already generated answer as a visitor uses the stored answer and does not spend a live question or call the provider. Each visitor can open a given answer once per published version.

### Access and live question limits

| Chat mode | What visitors can do |
| --- | --- |
| **Public chat** | Guests and signed-in visitors can ask live questions and open available presets. |
| **Limited public chat** | Guests can open presets. Sign-in unlocks live questions. |
| **Login required** | Visitors must sign in before using chat or presets. |

Registration is a separate setting. **Public registration** allows account creation with a password or configured Google sign-in. **Restricted registration** requires an allowed, verified Google email or domain for new accounts. **Closed registration** blocks new accounts. Existing accounts can still sign in.

Live question limits default to 10 per visitor and 100 across all visitors each day. They reset at midnight UTC. Set either limit to zero to block live questions at that level. Signed-in usage is tied to the account. Guest usage is tied to a signed browser cookie, so switching browsers or clearing cookies can reset an individual guest's allowance. The shared limit still applies.

Guest preset usage also depends on the browser cookie. The default combination of **Login required** and **Closed registration** limits a new installation to the administrator. Change these separately under **Access & registration**.

## Share and maintain your site

### Optional sign-in and HTTPS settings

Set `OWNCHAT_GOOGLE_CLIENT_ID` in `.env` to a Google OAuth Web client ID if you want Google sign-in. Add your app's browser origin to the client's **Authorized JavaScript origins**. For local setup, add `http://localhost` and `http://localhost:3000`. [Google client setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid)

When serving OwnChat over HTTPS, set `OWNCHAT_SECURE_COOKIE=true` in `.env` so browsers send session and visitor cookies only over HTTPS. Leave the default for the local HTTP quickstart. After changing environment variables, run `docker compose up -d` to apply them. The default port is bound to localhost. To share externally, configure an HTTPS reverse proxy on the host and review visitor access first.

### Back up and update

The volume at `/app/data` holds accounts, provider credentials, uploaded files and the Knowledge Base. Docker Run uses `ownchat-data`. Compose normally prefixes that name with the project name. Keep the same directory and project name, and avoid `docker compose down -v`, which deletes the volume.

Stop OwnChat before backing up. In Docker Desktop, export the matching volume from **Volumes** and keep it private. Alternatively, in a POSIX shell, use the following commands for Compose. The archive is created in the current directory. For Docker Run, replace the first two lines with `docker stop ownchat` and `id=ownchat`.

```sh
docker compose stop ownchat
id=$(docker compose ps -aq ownchat)
(umask 077; docker run --rm --volumes-from "$id":ro alpine tar -czf - -C /app/data . > "ownchat-$(date +%Y%m%d-%H%M%S).tar.gz")
```

Verify the backup before replacing a container. For Compose, use `docker compose pull` followed by `docker compose up -d`. For Docker Run, use `docker pull ghcr.io/pong1013/ownchat:latest`, then `docker rm ownchat` and repeat the original run command with the same volume and any custom settings.

For an older ArticleMind installation, start with a fresh OwnChat volume and reimport your original documents from the new administrator page.

## Verify locally

Use Node.js 20 or newer, pnpm and Python 3.11 or newer. Run these checks from the repository root.

```sh
(cd chatbot-gui && pnpm install --frozen-lockfile)
python3 -c 'from pathlib import Path; paths = list(Path("chatbot-server").rglob("*.py")); assert paths; [compile(p.read_bytes(), str(p), "exec") for p in paths]; print(f"Compiled {len(paths)} Python files")'
(cd chatbot-gui && CI=true pnpm --config.verify-deps-before-run=false test --watchAll=false --runInBand && pnpm --config.verify-deps-before-run=false run build)
```

The end-to-end smoke test requires Docker and Python 3. It builds an isolated OwnChat image by default and exercises a fresh installation against a controlled local model endpoint. To reuse an existing local image, pass its tag with `--image`.

```sh
python3 verification/issue-9/smoke.py
```

## Publish a release image

Maintainers publish a GitHub Release tagged `vMAJOR.MINOR.PATCH`. GitHub Actions builds and smoke-tests AMD64 and ARM64 separately, then publishes a multi-platform image to GHCR. After the first push, check the package visibility and make it public before recommending anonymous pulls.

A stable `v1.2.3` produces `1.2.3` and advances `1.2`, `1` and `latest` when no newer stable version occupies those channels. Prereleases such as `v1.2.3-rc.1` publish only the exact version. Use a specific version in `OWNCHAT_IMAGE` to control when Compose upgrades.

To backfill an existing published release, choose **Actions → Publish OwnChat image → Run workflow** on the default branch and enter its tag, for example `v0.1.0`. This builds the tagged source and leaves the release downloads intact.
