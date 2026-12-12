import { useEffect, useMemo, useRef, useState } from "react";
import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import ProviderVault from "@/components/ProviderVault";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  Bell,
  BrainCircuit,
  Check,
  ChevronRight,
  CircleUserRound,
  Command,
  Download,
  Headphones,
  Laptop,
  LogOut,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Send,
  Settings2,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from "lucide-react";

type PersonaState = "idle" | "listening" | "thinking" | "speaking" | "command";
type Device = { id: string; name: string; meta: string; status: "online" | "away"; kind: "pc" | "phone" };
type ActivityItem = { id: string; label: string; detail: string; time: string; status: "completed" | "pending" | "blocked" };
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const defaultDevices: Device[] = [
  { id: "studio", name: "Studio PC", meta: "This device · Windows", status: "online", kind: "pc" },
  { id: "office", name: "Office PC", meta: "Last seen 8 min ago", status: "away", kind: "pc" },
];

const initialActivity: ActivityItem[] = [
  { id: "a1", label: "Ambient mode enabled", detail: "Local preference", time: "Now", status: "completed" },
  { id: "a2", label: "Memory vault ready", detail: "3 preferences remembered", time: "2m", status: "completed" },
  { id: "a3", label: "Remote action boundary", detail: "Confirmation required", time: "Today", status: "blocked" },
];

function formatTime() {
  return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(new Date());
}

function useAmbientMusic(enabled: boolean, volume: number) {
  const audioRef = useRef<{ context: AudioContext; nodes: OscillatorNode[]; gain: GainNode } | null>(null);
  useEffect(() => {
    if (!enabled) {
      audioRef.current?.context.suspend();
      return;
    }
    const AudioCtx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioRef.current) {
      const context = new AudioCtx();
      const gain = context.createGain();
      gain.gain.value = Math.max(0.005, volume * 0.018);
      gain.connect(context.destination);
      const nodes = [174.61, 220, 261.63].map((frequency, index) => {
        const oscillator = context.createOscillator();
        oscillator.type = index === 1 ? "sine" : "triangle";
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index * 4;
        oscillator.connect(gain);
        oscillator.start();
        return oscillator;
      });
      audioRef.current = { context, nodes, gain };
    }
    audioRef.current.gain.gain.value = Math.max(0.005, volume * 0.018);
    audioRef.current.context.resume().catch(() => undefined);
    return () => {
      audioRef.current?.context.suspend();
    };
  }, [enabled, volume]);
}

function StateOrb({ state }: { state: PersonaState }) {
  return (
    <div className={`orb-stage state-${state}`} aria-label={`Jarvis is ${state}`}>
      <div className="constellation constellation-one" />
      <div className="constellation constellation-two" />
      <div className="orbit orbit-one" />
      <div className="orbit orbit-two" />
      <div className="orb-core"><div className="orb-eye" /><div className="orb-eye" /></div>
      <span className="orb-label">{state === "idle" ? "READY" : state.toUpperCase()}</span>
    </div>
  );
}

export default function Home() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const providerCompletion = trpc.providers.complete.useMutation();
  const [state, setState] = useState<PersonaState>("idle");
  const [musicOn, setMusicOn] = useState(true);
  const [musicVolume, setMusicVolume] = useState(42);
  const [muted, setMuted] = useState(false);
  const [remote, setRemote] = useState(false);
  const [query, setQuery] = useState("");
  const [reply, setReply] = useState("Good evening. I’m here, attentive and ready.");
  const [devices, setDevices] = useState<Device[]>(defaultDevices);
  const [activeDevice, setActiveDevice] = useState("studio");
  const [activity, setActivity] = useState<ActivityItem[]>(initialActivity);
  const [showOnboarding, setShowOnboarding] = useState(() => !localStorage.getItem("jarvis-onboarding-done"));
  const [showProviders, setShowProviders] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [profileName, setProfileName] = useState(() => localStorage.getItem("jarvis-name") || "");
  const [language, setLanguage] = useState("English");
  const [tone, setTone] = useState("Warm and precise");
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  useAmbientMusic(musicOn && !muted, musicVolume);

  const active = useMemo(() => devices.find((device) => device.id === activeDevice) ?? devices[0], [devices, activeDevice]);
  const displayName = user?.name?.split(" ")[0] || profileName || "there";

  useEffect(() => {
    const timer = window.setTimeout(() => setState("idle"), state === "idle" ? 0 : 2800);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const captureInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
  }, []);

  const speak = (text: string) => {
    setReply(text);
    setState("speaking");
    if (!muted && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.93;
      utterance.pitch = 1.08;
      utterance.volume = 0.82;
      window.speechSynthesis.speak(utterance);
    }
  };

  const runIntent = (intent: string) => {
    setState("thinking");
    window.setTimeout(async () => {
      if (intent.toLowerCase().includes("music")) {
        setMusicOn(true);
        speak("Ambient mode is on. I’ll keep the room calm.");
        return;
      }
      if (intent.toLowerCase().includes("remote") || intent.toLowerCase().includes("office")) {
        setRemote(true);
        speak(`Remote view is ready for ${active?.name || "your active device"}.`);
        return;
      }
      if (isAuthenticated) {
        try {
          const result = await providerCompletion.mutateAsync({
            task: "chat",
            messages: [
              { role: "system", content: `You are Jarvis, a calm and expressive personal assistant. Be helpful, concise, and lightly playful when appropriate. The user's preferred tone is ${tone}.` },
              { role: "user", content: intent },
            ],
          });
          speak(result.text);
          return;
        } catch {
          // No configured provider or provider failure: keep the local fallback usable.
        }
      }
      speak(`I heard “${intent}”. I can help with memory, music, device status, or a safe remote action.`);
    }, 620);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    const text = query.trim();
    setQuery("");
    runIntent(text);
  };

  const addDevice = () => {
    if (devices.length >= 3) return;
    const next: Device = { id: `pc-${devices.length + 1}`, name: `PC ${devices.length + 1}`, meta: "Pairing code required", status: "online", kind: "pc" };
    setDevices((current) => [...current, next]);
    setActivity((current) => [{ id: `pair-${Date.now()}`, label: `${next.name} paired`, detail: "Safe pairing flow", time: "Now", status: "completed" }, ...current]);
  };

  const submitRemoteAction = () => {
    const item = { id: `cmd-${Date.now()}`, label: "Remote action queued", detail: `${active?.name || "Active device"} · confirmation recorded`, time: formatTime(), status: "pending" as const };
    setActivity((current) => [item, ...current]);
    setState("command");
    window.setTimeout(() => setActivity((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "completed", time: "Just now" } : entry)), 1100);
    speak("The safe demo action completed. Nothing outside this workspace was changed.");
  };

  const finishOnboarding = () => {
    localStorage.setItem("jarvis-onboarding-done", "true");
    if (profileName) localStorage.setItem("jarvis-name", profileName);
    setShowOnboarding(false);
    speak(`It’s good to meet you, ${profileName || displayName}. I’ll use a ${tone.toLowerCase()} voice in ${language}.`);
  };

  const installOrShare = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
      return;
    }
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: "Jarvis AI Companion", text: "Open Jarvis on your phone and sign in with the same account.", url }).catch(() => undefined);
    } else {
      try {
        await navigator.clipboard?.writeText(url);
      } catch {
        // Some browsers do not expose Clipboard API outside a secure context.
      }
      speak("I copied the Jarvis link. Open it on your phone, install it, and sign in with the same account.");
    }
  };

  if (loading) return <div className="boot-screen"><Sparkles size={18} /> Waking Jarvis…</div>;

  return (
    <main className="jarvis-shell">
      <aside className="side-rail">
        <div className="brand-mark"><span className="eclipse" /><span>JARVIS</span></div>
        <nav>
          <button className="rail-link active"><Radio size={18} /><span>Control room</span></button>
          <button className="rail-link" onClick={() => setRemote(true)}><Smartphone size={18} /><span>Remote view</span></button>
          <button className="rail-link" onClick={() => document.getElementById("memory")?.scrollIntoView({ behavior: "smooth" })}><BrainCircuit size={18} /><span>Memory vault</span></button>
          <button className="rail-link" onClick={() => document.getElementById("activity")?.scrollIntoView({ behavior: "smooth" })}><Activity size={18} /><span>Activity log</span></button>
        </nav>
        <div className="rail-bottom">
          <button className="rail-link" onClick={() => setShowProviders(true)}><Settings2 size={18} /><span>Preferences</span></button>
          {isAuthenticated ? <button className="rail-link" onClick={() => logout()}><LogOut size={18} /><span>Sign out</span></button> : <button className="rail-link" onClick={() => startLogin()}><CircleUserRound size={18} /><span>Sign in</span></button>}
        </div>
      </aside>

      <section className="control-room">
        <header className="topbar"><div><p className="eyebrow">MIDNIGHT OBSERVATORY · {active?.name || "UNPAIRED"}</p><h1>Good evening, {displayName}.</h1></div><div className="top-actions"><span className="presence"><span className="dot" /> {isAuthenticated ? "Account connected" : "Preview mode"}</span><button className="icon-button" aria-label="Notifications"><Bell size={18} /></button><button className="profile-pill" onClick={() => setShowOnboarding(true)}><span>{(displayName[0] || "J").toUpperCase()}</span><ChevronRight size={14} /></button></div></header>

        <div className="room-grid">
          <section className="persona-panel panel-glass">
            <div className="panel-kicker"><span className="status-chip"><span className="dot" /> {state === "idle" ? "Standing by" : `Jarvis is ${state}`}</span><span className="time-mark">{formatTime()}</span></div>
            <StateOrb state={state} />
            <div className="persona-copy"><p className="eyebrow">YOUR COMPANION</p><h2>Attentive by design.</h2><p>{reply}</p></div>
            <div className="persona-actions"><button className="primary-button" onClick={() => { setState("listening"); speak("I’m listening. What would you like to do?"); }}><Mic size={17} /> Talk to Jarvis</button><button className="secondary-button" onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />} {muted ? "Muted" : "Voice on"}</button></div>
            <form className="command-bar" onSubmit={handleSubmit}><Command size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ask about your devices, memory, or music…" /><button aria-label="Send command"><Send size={16} /></button></form>
          </section>

          <aside className="intelligence-rail">
            <section className="mini-card panel-glass"><div className="card-heading"><span><Music2 size={16} /> Atmosphere</span><button className="toggle" onClick={() => setMusicOn(!musicOn)}><span className={musicOn ? "toggle-knob on" : "toggle-knob"} /></button></div><p className="card-title">Peaceful focus</p><div className="music-control"><button className="round-button" onClick={() => setMusicOn(!musicOn)}>{musicOn ? <Pause size={15} /> : <Play size={15} />}</button><div className="track-lines"><span>Night garden · ambient</span><small>{musicOn ? "Playing softly" : "Paused"}</small></div><button className="plain-icon" onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button></div><input className="volume-slider" type="range" min="0" max="100" value={musicVolume} onChange={(event) => setMusicVolume(Number(event.target.value))} aria-label="Music volume" /></section>
            <section className="mini-card panel-glass" id="memory"><div className="card-heading"><span><BrainCircuit size={16} /> Memory vault</span><span className="tiny-label">LOCAL</span></div><p className="card-title">I remember the important parts.</p><div className="memory-list"><span>Preferred tone <b>{tone}</b></span><span>Working language <b>{language}</b></span><span>Stored preferences <b>03</b></span></div><button className="text-button" onClick={() => setShowOnboarding(true)}>Review memory <ChevronRight size={14} /></button></section>
            <section className="mini-card panel-glass"><div className="card-heading"><span><Laptop size={16} /> Paired devices</span><span className="tiny-label">{devices.length}/3</span></div><div className="device-list">{devices.map((device) => <button key={device.id} className={`device-row ${activeDevice === device.id ? "selected" : ""}`} onClick={() => setActiveDevice(device.id)}><span className="device-icon">{device.kind === "phone" ? <Smartphone size={15} /> : <Laptop size={15} />}</span><span className="device-name"><b>{device.name}</b><small>{device.meta}</small></span><span className={`device-status ${device.status}`} /></button>)}</div><button className="text-button" onClick={addDevice} disabled={devices.length >= 3}><RefreshCw size={14} /> {devices.length >= 3 ? "Three-PC limit reached" : "Pair another PC"}</button></section>
          </aside>
        </div>

        <section className="lower-grid"><section className="activity-card panel-glass" id="activity"><div className="section-heading"><div><p className="eyebrow">SAFETY-FIRST LOG</p><h3>What Jarvis has done</h3></div><span className="secure-badge"><Check size={13} /> Confirmation gated</span></div><div className="activity-list">{activity.map((item) => <div className="activity-row" key={item.id}><span className={`activity-icon ${item.status}`}>{item.status === "completed" ? <Check size={15} /> : item.status === "pending" ? <RefreshCw size={15} /> : <X size={15} />}</span><span className="activity-text"><b>{item.label}</b><small>{item.detail}</small></span><span className="activity-time">{item.time}</span></div>)}</div></section><section className="remote-card panel-glass"><div className="section-heading"><div><p className="eyebrow">PHONE REMOTE</p><h3>Reach your active PC.</h3></div><button className="icon-button" onClick={() => setRemote(!remote)}><Smartphone size={17} /></button></div><p className="remote-copy">Install this same Jarvis app on your phone, sign in with the same account, and use it to monitor {active?.name || "a paired PC"}. Sensitive desktop actions stay confirmation-gated.</p><div className="remote-state"><Wifi size={15} /><span>{remote ? "Remote mode active" : "Ready to connect"}</span><b>{active?.name || "No device"}</b></div><button className="primary-button full" onClick={installOrShare}><Download size={16} /> {installPrompt ? "Install Jarvis on this device" : "Connect mobile / share link"}</button><button className="secondary-button full" onClick={() => setRemote(!remote)}><Smartphone size={16} /> {remote ? "Close remote view" : "Open phone remote"}</button>{remote && <button className="primary-button full" onClick={submitRemoteAction}><Sparkles size={16} /> Send safe demo action</button>}</section></section>
        <footer className="footer-note"><span><Headphones size={14} /> Expressive voice · browser ready</span><span>Nothing runs without confirmation.</span></footer>
      </section>

      {showProviders && <ProviderVault onClose={() => setShowProviders(false)} authenticated={isAuthenticated} />}
      {showOnboarding && <div className="modal-backdrop"><div className="onboarding-modal panel-glass"><button className="close-modal" onClick={() => setShowOnboarding(false)}><X size={17} /></button><span className="modal-orb"><Sparkles size={19} /></span><p className="eyebrow">A SMALL INTRODUCTION · 0{onboardingStep + 1}/03</p>{onboardingStep === 0 && <><h2>Let’s make this yours.</h2><p>After sign-in, Jarvis remembers the details that make the conversation feel natural.</p><label>Your name<input autoFocus value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="How should Jarvis address you?" /></label></>}{onboardingStep === 1 && <><h2>How should we speak?</h2><p>Choose the language you want to hear and use most often.</p><label>Working language<select value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Hindi</option><option>Urdu</option><option>Roman Urdu</option></select></label></>}{onboardingStep === 2 && <><h2>Set the emotional register.</h2><p>You can change this any time from Preferences.</p><div className="tone-options">{["Warm and precise", "Calm and concise", "Playful and expressive"].map((option) => <button className={tone === option ? "tone-option selected" : "tone-option"} key={option} onClick={() => setTone(option)}><span>{option}</span>{tone === option && <Check size={15} />}</button>)}</div></>}<button className="primary-button full" onClick={() => onboardingStep < 2 ? setOnboardingStep(onboardingStep + 1) : finishOnboarding()}>{onboardingStep < 2 ? "Continue" : "Save preferences"}<ChevronRight size={16} /></button><p className="modal-footnote">{isAuthenticated ? "Your secure account is connected." : "Sign in first to sync across your three PCs."}</p>{!isAuthenticated && <button className="login-link" onClick={() => startLogin()}>Continue with secure account <ChevronRight size={14} /></button>}</div></div>}
    </main>
  );
}
