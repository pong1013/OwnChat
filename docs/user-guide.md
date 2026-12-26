# OwnChat user guide

## Run OwnChat

Use [Docker Run](../README.md#quick-start) or Docker Compose v2 on an Intel/AMD x64 or ARM64 computer. Both methods start a local server on port 3000. Use the same method for updates so you keep the same data volume.

### Docker Compose

Save [docker-compose.yml](../docker-compose.yml) in a dedicated directory. Open a terminal there and run the following commands. You only need the Compose file and Docker.

```sh
docker compose up -d
docker compose logs -f ownchat
```

Copy the **Setup Code** from the startup logs. Press Ctrl+C to stop following the logs. Open [Admin](http://localhost:3000/admin) and enter the code to create your administrator account. The code survives restarts until the first administrator signs up. After that, even a code still visible in old logs cannot claim the account again.

Keep logs private. If other people can read them, set a long random `OWNCHAT_SETUP_CODE` in a private `.env` file before starting Compose. For Docker Run pass `--env-file .env` before the image name. A supplied code takes precedence and is never printed.

### Version 0.1.0

The original 0.1.0 image does not generate a code. This also applies while `latest` points to 0.1.0. Before starting, create a private `.env` containing `OWNCHAT_SETUP_CODE=` followed by a unique random value from a password manager. With Compose, set `OWNCHAT_IMAGE=ghcr.io/pong1013/ownchat:0.1.0` on a separate line to pin this version. With Docker Run, add `--env-file .env` before the image name. If you already started without a code, recreate the container with this setting and the same volume. Use the value from the file on the admin page.

### Configure your AI

1. In **AI model configuration**, choose a recommended configuration or select a provider yourself. Enter any required API keys. Test and save **both** the chat and embedding models.
2. In **Personalize your AI**, choose how the assistant answers, who can use it, and how many live questions it can accept. Save your settings.
3. In **Knowledge Base**, add at least one source. Review the three default **Preset questions and answers** and save any draft changes.
4. In **Setup Wizard**, click **Start setup**. Wait for an active version, then try **Test active Knowledge Base** or open [the chat page](http://localhost:3000/chat). Visitors sign in by default. To share with guests, select **Public chat** or **Limited public chat**.

### Back up and update

The volume at `/app/data` holds accounts, provider credentials, uploaded files and the Knowledge Base. Docker Run uses `ownchat-data`. Compose normally prefixes that name with the project name. Keep the same directory and project name, and avoid `docker compose down -v`, which deletes the volume.

Stop OwnChat before backing up. In Docker Desktop, export the matching volume from **Volumes** and keep it private. Alternatively, in a POSIX shell, use the following commands for Compose. The archive is created in the current directory. For Docker Run, replace the first two lines with `docker stop ownchat` and `id=ownchat`.

```sh
docker compose stop ownchat
id=$(docker compose ps -aq ownchat)
(umask 077; docker run --rm --volumes-from "$id":ro alpine tar -czf - -C /app/data . > "ownchat-$(date +%Y%m%d-%H%M%S).tar.gz")
```

Verify the backup before replacing a container. For Compose, use `docker compose pull` followed by `docker compose up -d`. For Docker Run, use `docker pull ghcr.io/pong1013/ownchat:latest`, then `docker rm ownchat` and repeat the original run command with the same volume and any custom settings.

To build from a source checkout, run `docker build -t ownchat:local .` in the repository root. Set `OWNCHAT_IMAGE=ownchat:local` in `.env` and run `docker compose up -d --pull never`. Rebuild locally for updates.

For an older ArticleMind installation, start with a fresh OwnChat volume and reimport your original documents from the new administrator page.

### Optional sign-in and HTTPS settings

Set `OWNCHAT_GOOGLE_CLIENT_ID` in `.env` to a Google OAuth Web client ID if you want Google sign-in. Add your app's browser origin to the client's **Authorized JavaScript origins**. For local setup, add `http://localhost` and `http://localhost:3000`. [Google client setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid)

When serving OwnChat over HTTPS, set `OWNCHAT_SECURE_COOKIE=true` in `.env` so browsers send session and visitor cookies only over HTTPS. Leave the default for the local HTTP quickstart. After changing environment variables, run `docker compose up -d` to apply them. The default port is bound to localhost. To share externally, configure an HTTPS reverse proxy on the host and review visitor access first.

## Choose a model

The chat model writes replies. The embedding model makes the Knowledge Base searchable. You can use different providers for each.

Free-tier information was checked on **2026-12-24**. Model access and limits can vary by account, project, region, and provider policy. Confirm eligibility in the provider dashboard before uploading content or enabling billing.

| Configuration | Model IDs | Free allowance and reset |
| --- | --- | --- |
| **Google Gemini free-tier starter** | Chat `gemini-3.5-flash-lite`, embedding `gemini-embedding-001` | Both have a free tier for eligible projects. Daily request limits reset at midnight Pacific time. Google lists free-tier input as eligible for use to improve its products. [Pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [Embedding pricing](https://aistudio.google.com/docs/pricing#gemini-embedding) · [Rate limits](https://aistudio.google.com/docs/rate-limits) |
| **Groq fast chat** | Chat `qwen/qwen3.8-27b` | The listed Free plan has 10 requests/minute, 100 requests/day, 8,000 tokens/minute and 200,000 tokens/day for this model. The `x-ratelimit-reset-requests` response header gives the daily request reset countdown. Pair it with a separate embedding model. [Model](https://console.groq.com/docs/model/qwen/qwen3.8-27b) · [Rate limits](https://console.groq.com/docs/rate-limits) |
| **OpenRouter free model router** | Chat `openrouter/free` | Routes to available free models. The standard allowance is 20 requests/minute and 50 per UTC day, with a higher daily allowance for qualifying credit purchases. Pair it with a separate embedding model. [Free models](https://openrouter.ai/collections/free-models) · [Rate limits](https://openrouter.ai/docs/api_reference/limits) |
| **Cloudflare Workers AI** (custom endpoint) | Chat `@cf/google/gemma-4-26b-a4b-it` | Select **OpenAI-compatible API** and use the Cloudflare API token and base URL `https://api.cloudflare.com/client/v4/accounts/<account_id>/ai/v1`. Workers Free includes 10,000 Neurons per day, reset at 00:00 UTC. Paid plans can bill for extra usage. Test the connection and select a separate embedding model. [Model](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) · [Endpoint](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/) · [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| **Ollama on your machine** | Chat `llama3.2`, embedding `nomic-embed-text` | Local inference runs on your hardware without a hosted API quota. Pull both models with Ollama and make the Ollama server reachable from the container. The template uses `http://host.docker.internal:11434`. [Chat model](https://ollama.com/library/llama3.2) · [Embedding model](https://ollama.com/library/nomic-embed-text) |

Connection tests, indexing, preset generation, and live questions call the configured providers. For hosted models, the provider receives the text needed for those operations. Check provider privacy terms and usage limits before uploading private material. OwnChat's live question limits apply independently of provider billing.

## Sources and updates

Upload text-based PDF, DOCX, Markdown, TXT or CSV, or add a public HTTP or HTTPS webpage that serves HTML. OwnChat extracts selectable text from PDFs. Use UTF-8 for plain-text uploads. Each file or downloaded webpage is limited to 10 MiB. The draft supports up to 100 sources and 50 MiB of stored draft inputs. Large extracted documents or indexes can also hit processing limits.

Adding, replacing or deleting a source edits the draft. Click **Update Knowledge Base** to publish changes. The wizard tests the saved model configurations, builds and tests the candidate Knowledge Base, generates the saved Preset Answers, and publishes them together. The previous active version stays available during the update and after a failure. Use **Retry setup** after correcting the problem. Run another successful setup to apply new model configurations to the published Knowledge Base.

An administrator can edit a published Preset Answer without calling a model. The next successful setup regenerates answers from the saved draft and current assistant settings, replacing any manual edits. Opening an already generated answer as a visitor uses the stored answer and does not spend a live question or call the provider. Each visitor can open a given answer once per published version.

## Access and live question limits

| Chat mode | What visitors can do |
| --- | --- |
| **Public chat** | Guests and signed-in visitors can ask live questions and open available presets. |
| **Limited public chat** | Guests can open presets. Sign-in unlocks live questions. |
| **Login required** | Visitors must sign in before using chat or presets. |

Registration is a separate setting. **Public registration** allows account creation with a password or configured Google sign-in. **Restricted registration** requires an allowed, verified Google email or domain for new accounts. **Closed registration** blocks new accounts. Existing accounts can still sign in.

Live question limits default to 10 per visitor and 100 across all visitors each day. They reset at midnight UTC. Set either limit to zero to block live questions at that level. Signed-in usage is tied to the account. Guest usage is tied to a signed browser cookie, so switching browsers or clearing cookies can reset an individual guest's allowance. The shared limit still applies.

## Verify locally

With Node.js 20 or newer, pnpm, and Python 3.11 or newer, run the repository's verification from its root:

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
