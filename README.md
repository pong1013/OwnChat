# OwnChat

**Turn your documents into an AI you can share.**

Let recruiters ask about your work, give customers answers from your product docs, or make your team's knowledge easier to find. Set up OwnChat in your browser and share a link to your chat.

- **Bring your own knowledge.** Upload PDF, DOCX, Markdown, TXT or CSV files, or add a public webpage.
- **Choose your models.** Start with Gemini's free tier, try Groq or OpenRouter for chat, or run Ollama on your own hardware.
- **Decide who can ask.** Open your chat to guests, require sign-in, or offer preset answers that use zero model tokens when opened.

## Quick start

With Docker running, start OwnChat and read your private, one-time Setup Code.

```sh
docker run -d --name ownchat --restart unless-stopped -p 127.0.0.1:3000:3035 -v ownchat-data:/app/data --add-host host.docker.internal:host-gateway ghcr.io/pong1013/ownchat:latest
docker logs ownchat
```

Open [Admin](http://localhost:3000/admin), enter the code and create your account. Choose your models, add a document and run setup. Then [start chatting](http://localhost:3000/chat).

If the code hasn't appeared yet, retry `docker logs ownchat` after startup. **Version 0.1.0** (including when tagged `latest`) needs a [manually supplied code](docs/user-guide.md#version-010).

[Docker Compose and updates](docs/user-guide.md) · [Free models and quota resets](docs/user-guide.md#choose-a-model)
