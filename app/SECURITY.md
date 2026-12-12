# Security notes

- Electron context isolation, disabled renderer Node.js integration, a sandboxed renderer, and a narrow preload IPC API are enabled.
- API keys are encrypted using Electron `safeStorage`; if OS-backed encryption is unavailable, saving/decrypting fails rather than falling back to plaintext.
- Cloud providers receive the conversation text when selected. Ollama is expected to be local, but its configured URL is user-editable; only point it to a service you trust.
- This first build has no remote-control listener and does not execute shell commands or control calls/phones.
- Do not commit key files, API keys, Manus account tokens, or private conversation data. Revoke any key that is accidentally exposed.
- This prototype has not had an independent security audit. Avoid entering highly sensitive information until it has been reviewed.
