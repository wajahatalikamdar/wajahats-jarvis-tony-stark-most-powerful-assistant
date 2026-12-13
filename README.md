# Wajahat's Jarvis / Tony Stark / Most Powerful Assistant

Jarvis is a Windows desktop assistant being developed in this fork. It is a new implementation, **not** the original Ania application: the upstream Ania repository did not publish its application source. The original showcase README is preserved in [`ANIA_SHOWCASE.md`](ANIA_SHOWCASE.md).

## Start the app

The current desktop app is in [`app/`](app/README.md). Install Windows, Node.js 20+, and npm. For local chat, install [Ollama](https://ollama.com/download), start it, and pull a model such as `llama3.2`.

```powershell
cd app
npm install
npm run dev
```

Build a Windows installer on Windows with `npm run build:win`; output is written to `app/release/`. Code signing is not configured. See the [app README](app/README.md) for provider and MCP configuration details.

## Current capabilities and limits

The app supports chat through Ollama or Anthropic tool/function-call loops, user-configured MCP servers over Streamable HTTP (optional encrypted bearer tokens), and these Windows actions: launch Notepad, Calculator, File Explorer, or Paint; retrieve limited system information; and open HTTP/HTTPS URLs. Connected MCP server tools are exposed to the assistant. A native app confirmation is required before a PC or MCP tool executes.

It does not support arbitrary shell or filesystem operations, mouse or keyboard control, phone control, calls, remote phone control, or MCP over SSE/stdio. It is not broad Manus feature parity. Do not put API keys or bearer tokens in source code or commit them.

## Web companion

[`jarvis-web/`](jarvis-web/README.md) is a separate responsive web/PWA companion. Its pairing and remote-action flows are demo UI; they do not operate the desktop or phone or handle calls. It is a separate prototype and does not provide remote phone control. See its README and [`requirements.md`](jarvis-web/requirements.md) for its setup and scope.

## OpenJarvis

OpenJarvis is included as a pinned Apache-2.0 Git submodule at `vendor/OpenJarvis`; it is not yet wired into the UI. To fetch its source after cloning:

```bash
git submodule update --init --recursive
```

See [`OPENJARVIS.md`](OPENJARVIS.md) for provenance and integration notes.
