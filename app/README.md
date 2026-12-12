# Jarvis — Wajahat Ali

A Windows-first personal desktop assistant being built in the public `jarvis-wajahat-ali` fork. This is a new implementation; it is not the closed-source Ania application. Current scope is an early foundation, not a complete Manus replacement.

## Current build

- Electron + React desktop shell with an isolated renderer and a narrow IPC bridge.
- Local-first Ollama chat (`http://127.0.0.1:11434` by default).
- Optional Anthropic Messages API provider.
- Optional Manus API task creation provider. This starts a Manus task; result retrieval/streaming is not implemented yet.
- API keys are encrypted through Electron `safeStorage` on this device and are not included in chat history or sent to the renderer.
- Speech playback using installed system voices, and optional microphone recognition when supported by the operating system/runtime.
- No arbitrary shell, mouse, keyboard, phone, or call controls are enabled in this build.

## Development

Requires Node.js 20+ and npm. For local/offline answers, install [Ollama](https://ollama.com/download) and pull a model, for example `ollama pull llama3.2`.

```powershell
cd app
npm install
npm run dev
```

To produce a Windows installer on Windows:

```powershell
cd app
npm install
npm run build:win
```

The installer output will be in `app/release/`. Code signing is not configured yet. Do not run untrusted builds as Administrator.

## Providers and keys

- **Ollama** is local, but the model must already be installed and the PC must have enough memory/compute. This mode can work offline.
- **Anthropic** requires the user’s own API key and internet access. Enter it in Settings; the app stores it via OS-backed encryption. Never put a key in source code or GitHub.
- **Manus API** requires a user-created Manus API key. It creates a task using the official v2 API; Manus may use configured connectors in the user's account. API usage may consume Manus credits. The key grants broad account access, so treat it as highly sensitive.

Voice input may rely on online speech services, depending on the runtime. Voice output uses installed Windows voices. This is not yet a neural-quality voice engine.

## OpenJarvis relationship

OpenJarvis is an independent Apache-2.0 project. It is tracked as a pinned submodule at `vendor/OpenJarvis` to preserve its upstream history and license. Initialize after cloning with:

```bash
git submodule update --init --recursive
```

Its agent runtime is not yet wired into this desktop interface; that is a later integration step. See [`OPENJARVIS.md`](../OPENJARVIS.md) and [`ROADMAP.md`](../ROADMAP.md).
