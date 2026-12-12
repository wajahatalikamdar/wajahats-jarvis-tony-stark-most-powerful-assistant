<div align="center">

# Ania AI — Multimodal Desktop Companion

**An expressive, local-first AI desktop companion combining a WebGL visual persona, dual-stream voice interaction, autonomous OS automation, biometric FaceLock, and persistent dual-layer memory.**

[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/rajpoot-8047/Stonic-AI-Cracked/releases/latest)
[![Framework](https://img.shields.io/badge/Framework-Electron-47848F?style=for-the-badge&logo=electron&logoColor=white)](#system-architecture)
[![Runtime](https://img.shields.io/badge/AI-Local%20First-6E40C9?style=for-the-badge)](#key-features)
[![Release](https://img.shields.io/badge/Version-v3.1.24-2EA44F?style=for-the-badge)](https://github.com/rajpoot-8047/Stonic-AI-Cracked/releases/latest)

<br />

[![Download Installer](https://img.shields.io/badge/Download%20Windows%20Installer-Ania--Setup--3.1.24.exe-2563EB?style=for-the-badge&logo=github&logoColor=white)](https://github.com/rajpoot-8047/Stonic-AI-Cracked/releases/latest)

<br /><br />

<img src="./assets/ania-ui-main.jpg" alt="Ania AI — Desktop Companion Interface" width="820" />

</div>

---

> **Distribution Notice:** The application source code is kept private to protect proprietary implementation details. Compiled, ready-to-run Windows x64 builds (`Ania-Setup-3.1.24.exe`) are published via [GitHub Releases](https://github.com/rajpoot-8047/Stonic-AI-Cracked/releases/latest).

---

## Visual Gallery

| | |
| :---: | :---: |
| <img src="./assets/ania-ui-1.jpg" alt="Ania AI Screenshot 1" width="420" /> | <img src="./assets/ania-ui-2.jpg" alt="Ania AI Screenshot 2" width="420" /> |
| <img src="./assets/ania-ui-3.jpg" alt="Ania AI Screenshot 3" width="420" /> | <img src="./assets/ania-ui-4.jpg" alt="Ania AI Screenshot 4" width="420" /> |
| <img src="./assets/ania-ui-5.jpg" alt="Ania AI Screenshot 5" width="420" /> | <img src="./assets/ania-ui-6.jpg" alt="Ania AI Screenshot 6" width="420" /> |
| <img src="./assets/ania-ui-7.jpg" alt="Ania AI Screenshot 7" width="420" /> | <img src="./assets/ania-ui-8.jpg" alt="Ania AI Screenshot 8" width="420" /> |

---

## Key Features

### Hinata / Ania Visual Persona & WebGL Canvas
- **Expressive Desktop Presence:** Custom Hinata/Ania visual identity across application icons, system tray, and interactive UI avatars.
- **Dynamic WebGL Canvas:** Smooth, continuous animations with idle motion loops and responsive visual feedback synchronized to listening, thinking, and speaking states.

### Autonomous Desktop Automation
- **OS-Level Control:** Autonomous mouse movement, clicking, keyboard input, and window management on Windows.
- **Screen Perception & Multi-Step Execution:** Captures display context to locate UI elements, run terminal commands, launch applications, and complete multi-step desktop workflows.

### Dual-Stream Voice Engine
- **Hands-Free Wake-Word Detection:** Low-overhead background wake-word listener for instant voice activation.
- **Emotion-Aware Streaming Speech:** Real-time conversational voice pipeline with expressive tone modulation and multilingual fluency (English, Urdu, Hindi, and Roman Urdu).

### Persistent Dual Memory Vault + SQLite
- **Human-Readable Markdown Vault:** Maintains structured persona blueprints (`SOUL.md`) and chronological interaction logs (`MEMORY.md`) locally in the user's `Documents/Ania Data/` directory.
- **SQLite Semantic Retrieval:** Embedded SQLite engine (`better-sqlite3`) indexes entities, facts, and conversation digests for fast long-term recall.

### Local Biometric FaceLock
- **On-Device Vision Authentication:** Fast, local camera-based face detection powered by MediaPipe vision pipelines—zero cloud image uploads.
- **Privacy Protection:** Automatically secures personal memory logs, chat history, and desktop automation capabilities when an unrecognized user is detected.

### Context & Spatial Awareness
- **Active Window & Focus Tracking:** Understands current desktop context to provide relevant, timely assistance.
- **Presence & Idle Sensing:** Detects when you step away or return for natural, context-aware greetings and power-conscious idle behavior.

---

## System Architecture

Ania AI bridges a modern React/WebGL desktop interface with an Electron core, isolated IPC security boundary, and dedicated local Python & native runtimes.

```mermaid
flowchart TD
    subgraph RENDERER["1. Frontend Presentation Layer (Renderer Process)"]
        UI["React 18 SPA + Vite"]
        CANVAS["Hinata / Ania Persona & WebGL Canvas"]
        AUDIO_W["Audio Worklet (16kHz PCM)"]
        CAM_V["MediaPipe Vision Stream"]
    end

    subgraph PRELOAD["2. Security & Bridge Layer"]
        BRIDGE["Electron Preload ContextBridge"]
        IPC_GUARD["Allowlisted IPC Channels"]
    end

    subgraph MAIN["3. Electron Main Process Core"]
        ROUTER["IPC Domain Router & Bootstrap"]
        subgraph SERVICES["Core Backend Services"]
            MEM_SQL["SQLite Semantic Memory"]
            MEM_VAULT["Markdown Memory Vault"]
            VOICE_MGR["Voice Pipeline Orchestrator"]
            COMP_MGR["Computer Action Supervisor"]
            AWARE_MGR["Context & Awareness Tracker"]
            FACE_MGR["Biometric FaceLock Manager"]
        end
    end

    subgraph RUNTIMES["4. Native & Sidecar Python Runtimes"]
        VOICE_RT["Voice Runtime (Wake Word, STT/TTS)"]
        COMP_RT["Computer Runtime (Screen Perception & OS Input)"]
        PY_ENV["Embedded Python 3.11 Runtime"]
    end

    subgraph STORAGE["5. Local Persistent Storage"]
        SQLITE[("Local SQLite Database")]
        DOCS["User Vault (SOUL.md & MEMORY.md)"]
        MODELS["Local Acoustic & Vision Models"]
    end

    RENDERER <-->|Context Isolation| PRELOAD
    PRELOAD <-->|Filtered IPC| ROUTER
    ROUTER --> SERVICES

    VOICE_MGR <-->|WebSocket / IPC| VOICE_RT
    COMP_MGR <-->|Subprocess RPC| COMP_RT
    SERVICES --> PY_ENV

    MEM_SQL <--> SQLITE
    MEM_VAULT <--> DOCS
    VOICE_RT -.-> MODELS
    FACE_MGR -.-> CAM_V
```

---

## Installation & System Requirements

### System Requirements
- **Operating System:** Windows 10 or Windows 11 (64-bit / x64)
- **Memory:** 8 GB RAM minimum (16 GB recommended for concurrent local voice & vision pipelines)
- **Storage:** ~2.5 GB free disk space for embedded runtimes and local models
- **Peripherals (Optional):** Microphone for hands-free voice interaction; Webcam for Biometric FaceLock

### Quick Start
1. Navigate to the [**GitHub Releases**](https://github.com/rajpoot-8047/Stonic-AI-Cracked/releases/latest) page.
2. Download **`Ania-Setup-3.1.24.exe`**.
3. Run the installer and follow the on-screen setup wizard.
4. Launch **Ania** from the Start Menu or Desktop shortcut.

---

## License & Ownership

- Showcase documentation and repository metadata are provided under the [MIT License](./LICENSE).
- **Ania AI** application binaries and proprietary source code remain closed-source and are distributed solely as compiled Windows releases.
