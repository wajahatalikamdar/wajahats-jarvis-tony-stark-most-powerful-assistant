# Jarvis — Windows desktop assistant

A Windows desktop assistant in the `wajahats-jarvis-tony-stark-most-powerful-assistant` fork. This is a new implementation, not the closed-source Ania application or a complete Manus replacement.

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

## Configure providers and MCP

Choose Ollama for local model access, or configure Anthropic with your own API key in the app. Ollama requires a running local service and an installed model. Anthropic requires internet access. Stored credentials use OS-backed encryption where supported; do not put API keys or bearer tokens in source code or Git.

You can configure MCP servers that support **Streamable HTTP** by providing a server URL in the app's MCP settings. A bearer token is optional; if supplied, it is stored encrypted using the operating system's secure storage. After a successful connection, that server's tools are exposed to the assistant. The assistant can use tool/function-call loops through Ollama and Anthropic.

The app displays a native confirmation before executing a PC or MCP tool. Review the requested action and confirm or cancel it. This is an app-level execution confirmation, not a promise that model output is always correct.

## Supported actions and boundaries

The supported PC actions are launching Notepad, Calculator, File Explorer, and Paint; retrieving limited system information; and opening `http://` or `https://` URLs. Availability depends on Windows and the target application or URL handler being present.

This build does not support arbitrary shell commands or filesystem access, mouse or keyboard control, phone control, calls, or remote phone control. MCP support is for user-configured Streamable HTTP servers only; SSE and stdio transports are not supported. This is not broad Manus feature parity.
