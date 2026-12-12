# Jarvis feature addition

The fork preserves the original public repository at the root and adds a source-available web companion in [`jarvis-web/`](jarvis-web/).

The companion is designed for the requested same-account phone/PC workflow: the same origin can be installed as a PWA on a phone, the user can sign in with the same account, and the control room exposes paired-device and confirmation-gated remote-action surfaces. It also includes the all-in-one AI Provider Vault and task-priority routing.

The fork does not contain the closed source of the compiled Windows binary. Full OS-level desktop control still requires a separately installed, authenticated PC companion agent; the web UI intentionally does not expose an unrestricted remote shell.
