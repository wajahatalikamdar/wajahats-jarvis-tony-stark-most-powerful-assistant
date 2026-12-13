# Wajahat's Jarvis / Tony Stark / Most Powerful Assistant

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

The desktop foundation has a secure Electron shell, local Ollama chat, optional Anthropic chat, optional Manus API task execution with bounded result polling, OS-backed encrypted credential storage, and basic system speech input/output when supported. Its default chat guidance supports lawful educational discussion while declining actionable help for crime or harm; this is prompt-based guidance, not guaranteed moderation or an exact copy of Manus’s policies. It never auto-confirms a Manus action; pending tasks are sent back to the user for review. Speech recognition and voice quality depend on system services and installed voices.

## Web companion

[`jarvis-web/`](jarvis-web/README.md) is a separate responsive web/PWA companion already present on the remote branch. It includes a phone-friendly control-room interface, provider settings, voice controls, onboarding, and pairing/confirmation screens. Its pairing and remote-action flows are a **demo UI**; they do not currently operate the desktop or phone or handle calls. The companion needs its own platform-specific setup; see its README and [`requirements.md`](jarvis-web/requirements.md).

This repository therefore has two distinct prototypes: the Electron desktop app in `app/` and the PWA/web companion in `jarvis-web/`. Neither is full Manus feature parity. The desktop app does not yet control the PC, phone, or calls, and there is no production MCP connector, browser automation, scheduled-task engine, or complete document/media creation suite. The web companion has some local preferences and simulated actions, not a real remote-control agent. The staged plan is in [`ROADMAP.md`](ROADMAP.md). Do not add API keys to source code or commit them.

## OpenJarvis

OpenJarvis is included as a pinned Apache-2.0 Git submodule at `vendor/OpenJarvis`; it is not yet wired into the UI. To fetch its source after cloning:

```bash
git submodule update --init --recursive
```

See [`OPENJARVIS.md`](OPENJARVIS.md) for provenance and integration notes.
