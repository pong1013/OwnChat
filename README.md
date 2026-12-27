# OwnChat

English · [繁體中文](README.zh-TW.md) · [User guide](docs/user-guide.md)

**Give your résumé, portfolio or product docs a chat page.**

Upload your files, choose an AI and share `/chat`. Let visitors ask their own questions or offer three preset answers. OwnChat generates each answer once during setup, so opening it costs no model tokens.

## Quick start

Start the latest published release with Docker. Once [Admin](http://localhost:3000/admin) loads, run the second command to see only your private setup code.

```sh
docker run -d --name ownchat --restart unless-stopped -p 127.0.0.1:3000:3035 -v ownchat-data:/app/data --add-host host.docker.internal:host-gateway ghcr.io/pong1013/ownchat:latest
docker exec ownchat cat /app/data/setup-code
```

1. Paste the code into **Admin** and create your account.
2. Try [Gemini](https://aistudio.google.com/apikey) for both models. Eligible projects get a free tier. [Compare Groq, OpenRouter and local Ollama](docs/user-guide.md#choose-a-model).
3. Add a document, run setup and [ask your first question](http://localhost:3000/chat).

This starts a local site with sign-in required. See the guide for [sharing, Compose and updates](docs/user-guide.md). Version 0.2.0 uses the earlier interface. [Build this checkout](docs/user-guide.md#build-from-source) to try guided setup before release.
