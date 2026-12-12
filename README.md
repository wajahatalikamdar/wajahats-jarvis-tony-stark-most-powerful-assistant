# Jarvis — Wajahat Ali

Jarvis is a new Windows-first personal AI desktop assistant being developed in this fork. It is **not** the original Ania application: the upstream Ania repository did not publish its application source. The original showcase README is preserved in [`ANIA_SHOWCASE.md`](ANIA_SHOWCASE.md).

## Start the app

The current app is in [`app/`](app/README.md). Install Node.js 20+ and, for offline chat, install [Ollama](https://ollama.com/download) and download a local model such as `llama3.2`.

```powershell
cd app
npm install
npm run dev
```

Build a Windows installer on Windows with `npm run build:win`; output is written to `app/release/`. A signed installer is not configured yet.

## Current capabilities and limits

The first foundation has a secure Electron shell, local Ollama chat, optional Anthropic chat, optional Manus API task creation, OS-backed encrypted credential storage, and basic system speech input/output when supported. The Manus provider starts a task but does not yet stream or retrieve its result. Speech recognition and voice quality depend on system services and installed voices.

This is an early prototype, **not full Manus feature parity**. It currently does not control the PC, phone, or calls; does not include MCP connectors, browser automation, scheduling, memory, or creation tools. The staged plan is in [`ROADMAP.md`](ROADMAP.md). Do not add API keys to source code or commit them.

## OpenJarvis

OpenJarvis is included as a pinned Apache-2.0 Git submodule at `vendor/OpenJarvis`; it is not yet wired into the UI. To fetch its source after cloning:

```bash
git submodule update --init --recursive
```

See [`OPENJARVIS.md`](OPENJARVIS.md) for provenance and integration notes.
