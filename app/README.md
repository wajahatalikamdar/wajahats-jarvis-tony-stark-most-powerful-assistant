# Jarvis — Windows desktop assistant

This Electron app is a reconstruction in the existing Ania/Stonic showcase fork, not the original closed-source Ania program or a complete Manus replacement.

## Install and run

Requires Windows, Node.js 20+, and npm. For local chat, install [Ollama](https://ollama.com/download), start it, and download a model (for example, `ollama pull llama3.2`). Anthropic use requires an API key and internet access.

From PowerShell in the repository:

```powershell
cd app
npm install
npm run dev
```

To build a Windows installer on Windows:

```powershell
cd app
npm run build:win
```

The installer is written to `app/release/`. Code signing is not configured; Windows may display a SmartScreen warning. Verify the build source before installing, and do not run untrusted builds as Administrator.

## Providers

Choose one of these providers in Assistant settings:

- **Ollama:** local model service at `http://127.0.0.1:11434`. Install Ollama and pull a model first.
- **OpenJarvis:** connects to its OpenAI-compatible local API at `http://127.0.0.1:8000`. The separate OpenJarvis Python runtime is not included in this Electron installer. Install OpenJarvis and its server extra, then start it on loopback with `jarvis serve --host 127.0.0.1 --port 8000`. Leave Model ID blank to discover an available model from `/v1/models`, or enter a specific model ID. See [`../OPENJARVIS.md`](../OPENJARVIS.md).
- **Anthropic:** requires the user's API key and internet access. Keys are stored with Electron `safeStorage` where secure OS storage is available.
- **Manus API:** creates and polls a Manus task. This API is task-oriented; it is not a general chat-completions model or a direct controller of the local PC.

Ollama, OpenJarvis, and Anthropic can use the app's tool-call loop. The Jarvis identity prompt remains a short identity/tone prompt; it does not import a broader system prompt from this repository.

## Voice, search and music

Microphone input uses the browser/system SpeechRecognition interface and may require internet access or Windows microphone permission. Spoken replies use an installed Windows/system speech voice; voice quality, accent and availability depend on the configured OS voices. This build does not include a bundled human-quality TTS voice model.

Web search calls the same keyless You.com Search API route used by OpenJarvis's web-search integration. It requires internet access and the no-key tier may be rate-limited. Music requests open a search page in YouTube Music or Spotify; the user selects a result to begin playback. Jarvis does not currently control playback or guarantee that either service is installed or signed in.

## MCP connectors and PC actions

You can configure MCP servers that support **Streamable HTTP** by providing a server URL in the app's MCP settings. A bearer token is optional; if supplied, it is stored encrypted using the operating system's secure storage. After a successful connection, that server's tools are exposed to the assistant. MCP over SSE or stdio is not supported.

Available PC actions are launching Notepad, Calculator, File Explorer, or Paint; retrieving limited system information; opening HTTP/HTTPS URLs; and launching a music-search page. A native confirmation appears before a PC or MCP tool executes.

This build does not provide general file/folder operations, arbitrary shell commands, mouse/keyboard control, phone control, calls, or remote phone control. It is not broad Manus feature parity. Do not put API keys or bearer tokens in source code or Git.
