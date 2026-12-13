import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

type Message = { role: 'user' | 'assistant'; content: string };
type Settings = Awaited<ReturnType<typeof window.jarvis.getSettings>>;
type McpServer = Settings['mcpServers'][number];

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognition;
    webkitSpeechRecognition?: new () => SpeechRecognition;
  }
  interface SpeechRecognition extends EventTarget {
    lang: string; interimResults: boolean; continuous: boolean;
    onresult: ((event: SpeechRecognitionEvent) => void) | null;
    onerror: ((event: Event) => void) | null;
    onend: (() => void) | null;
    start(): void; stop(): void;
  }
  interface SpeechRecognitionEvent extends Event { results: SpeechRecognitionResultList }
}

const initialMessages: Message[] = [{ role: 'assistant', content: 'Hello, Wajahat. I’m Jarvis. I can chat with a local Ollama model offline, or use Anthropic or Manus when you configure their keys. What would you like to work on?' }];
const providerLabel: Record<Settings['provider'], string> = { ollama: 'Local · Ollama', anthropic: 'Anthropic', manus: 'Manus Tasks' };
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [connectorError, setConnectorError] = useState('');
  const [connectorBusy, setConnectorBusy] = useState<string | null>(null);
  const [connectorLoading, setConnectorLoading] = useState(false);
  const [localKey, setLocalKey] = useState('');
  const [manusKey, setManusKey] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    void window.jarvis.getSettings().then(setSettings).catch(() => setNotice('Unable to load settings.'));
  }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  async function refreshConnectors() {
    setConnectorLoading(true);
    try {
      const mcpServers = await window.jarvis.listMcp();
      setSettings(current => current ? { ...current, mcpServers } : current);
      setConnectorError('');
    } catch (error) { setConnectorError(`Could not load connectors: ${errorText(error)}`); }
    finally { setConnectorLoading(false); }
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const next = [...messages, { role: 'user' as const, content: text }];
    setMessages(next); setDraft(''); setBusy(true); setNotice('');
    try {
      const answer = await window.jarvis.send(next.slice(-20));
      const response: Message = { role: 'assistant', content: answer };
      setMessages(current => [...current, response]);
      if (settings?.voiceOutput && settings.provider !== 'manus' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(answer);
        utterance.rate = 0.96; utterance.pitch = 0.94;
        const voices = window.speechSynthesis.getVoices();
        utterance.voice = voices.find(voice => voice.lang.startsWith('en') && /natural|neural|premium/i.test(voice.name)) ?? voices.find(voice => voice.lang.startsWith('en')) ?? null;
        window.speechSynthesis.speak(utterance);
      }
    } catch (error) {
      setMessages(current => [...current, { role: 'assistant', content: `I couldn’t complete that: ${errorText(error)}` }]);
    } finally { setBusy(false); }
  }

  function toggleListening() {
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) { setNotice('Speech recognition is not available in this build. You can still use the keyboard.'); return; }
    const recognition = new Recognition();
    recognition.lang = 'en-US'; recognition.interimResults = true; recognition.continuous = false;
    recognition.onresult = event => {
      const transcript = Array.from(event.results).map(result => result[0]?.transcript ?? '').join('');
      setDraft(transcript);
      if (event.results[event.results.length - 1]?.isFinal) setListening(false);
    };
    recognition.onerror = () => { setListening(false); setNotice('Microphone input failed or was denied. Check Windows microphone permissions.'); };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); setNotice(''); }
    catch { setNotice('Could not start microphone input.'); }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const updated = await window.jarvis.saveSettings({
        provider: form.get('provider') as Settings['provider'],
        ollamaUrl: String(form.get('ollamaUrl') ?? ''),
        ollamaModel: String(form.get('ollamaModel') ?? ''),
        anthropicModel: String(form.get('anthropicModel') ?? ''),
        voiceOutput: form.get('voiceOutput') === 'on',
        anthropicKey: localKey,
        manusKey,
      });
      setSettings(updated); setLocalKey(''); setManusKey(''); setSettingsOpen(false);
      setNotice('Settings saved. API keys are stored encrypted with your operating system’s secure storage.');
    } catch (error) { setNotice(errorText(error)); }
  }

  async function addConnector(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get('name') ?? '').trim();
    const endpoint = String(form.get('endpoint') ?? '').trim();
    const bearerToken = String(form.get('bearerToken') ?? '').trim();
    setConnectorBusy('add'); setConnectorError('');
    try {
      const added = await window.jarvis.addMcp({ name, endpoint, ...(bearerToken ? { bearerToken } : {}) });
      setSettings(current => current ? { ...current, mcpServers: [...current.mcpServers.filter(item => item.id !== added.id), added] } : current);
      formElement.reset();
    } catch (error) { setConnectorError(`Could not add connector: ${errorText(error)}`); }
    finally { setConnectorBusy(null); }
  }

  async function changeConnector(server: McpServer, action: 'connect' | 'disconnect' | 'remove') {
    setConnectorBusy(server.id); setConnectorError('');
    try {
      if (action === 'connect') {
        const updated = await window.jarvis.connectMcp(server.id);
        setSettings(current => current ? { ...current, mcpServers: current.mcpServers.map(item => item.id === updated.id ? updated : item) } : current);
      } else if (action === 'disconnect') {
        await window.jarvis.disconnectMcp(server.id);
        setSettings(current => current ? { ...current, mcpServers: current.mcpServers.map(item => item.id === server.id ? { ...item, connected: false, tools: [] } : item) } : current);
      } else {
        await window.jarvis.removeMcp(server.id);
        setSettings(current => current ? { ...current, mcpServers: current.mcpServers.filter(item => item.id !== server.id) } : current);
      }
    } catch (error) { setConnectorError(`Could not ${action} ${server.name}: ${errorText(error)}`); }
    finally { setConnectorBusy(null); }
  }

  const servers = settings?.mcpServers ?? [];
  const toolCount = servers.filter(server => server.connected).reduce((total, server) => total + server.tools.length, 0);

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><span>J</span><i /></div><div><b>JARVIS</b><small>WAJAHAT ALI KAMDAR’S AI</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="nav-item active"><span className="nav-icon">◉</span> Conversation</button>
      <button className="nav-item" onClick={() => setNotice('Task workflows are planned for a later build.')}><span className="nav-icon">⌘</span> Tasks <span className="soon">SOON</span></button>
      <button className="nav-item" onClick={() => { setConnectorsOpen(true); setConnectorError(''); void refreshConnectors(); }}><span className="nav-icon">⎇</span> Connectors <span className="connector-count">{servers.length}</span></button>
      <div className="sidebar-bottom">
        <div className="connection-card"><span className="status-dot"/><div><b>{settings ? providerLabel[settings.provider] : 'Loading provider'}</b><small>{settings?.provider === 'ollama' ? settings.ollamaModel : 'Ready when configured'}</small></div></div>
        <button className="nav-item" onClick={() => setSettingsOpen(true)}><span className="nav-icon">⚙</span> Settings</button>
        <div className="user-profile"><div className="avatar">WAK</div><div><b>Wajahat Ali Kamdar</b><small>Personal assistant</small></div><span className="menu-dots">•••</span></div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar"><div><div className="eyebrow">PERSONAL AI · LOCAL-FIRST</div><h1>Conversation</h1></div><div className="top-actions"><span className="secure-pill"><span className="status-dot"/> Private by default</span><button className="icon-button" title="Settings" onClick={() => setSettingsOpen(true)}>⚙</button></div></header>
      <section className="chat-area" aria-label="Conversation">
        <div className="welcome-row"><div className="orb"><div className="orb-core"/><span className="orb-ring ring-one"/><span className="orb-ring ring-two"/></div><div><span className="eyebrow">JARVIS · ONLINE</span><h2>Ready when you are.</h2><p>Ask a question or tell me what you want to figure out.</p></div></div>
        <div className="capability-card"><b>Available on this PC</b><span>Windows app launching: Notepad, Calculator, File Explorer and Paint · system information · open http(s) URLs.</span><span>{toolCount ? `${toolCount} MCP tool${toolCount === 1 ? '' : 's'} available from connected Streamable HTTP connectors.` : 'Connectors add their listed tools when connected.'} Full phone, call and remote-phone control is not implemented.</span></div>
        <div className="messages">{messages.map((message, index) => <div className={`message ${message.role}`} key={`${index}-${message.role}`}>
          <div className="message-avatar">{message.role === 'assistant' ? <span>J</span> : 'WAK'}</div>
          <div className="message-body"><div className="message-author">{message.role === 'assistant' ? 'Jarvis' : 'You'} <time>{message.role === 'assistant' ? 'ASSISTANT' : 'YOU'}</time></div><div className="message-text">{message.content.split('\n').map((line, i) => <React.Fragment key={i}>{line}{i < message.content.split('\n').length - 1 && <br/>}</React.Fragment>)}</div></div>
        </div>)}{busy && <div className="message assistant"><div className="message-avatar"><span>J</span></div><div className="message-body"><div className="message-author">Jarvis <time>THINKING</time></div><div className="typing"><i/><i/><i/></div></div></div>}<div ref={bottomRef}/></div>
      </section>
      <div className="composer-wrap">
        {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
        <form className="composer" onSubmit={submit}><textarea aria-label="Message Jarvis" placeholder="Message Jarvis…" value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submit(); } }} rows={1}/><div className="composer-footer"><span className="composer-hint"><kbd>↵</kbd> to send <span>·</span> <kbd>⇧ ↵</kbd> for new line</span><div className="composer-actions"><button className={`mic-button ${listening ? 'listening' : ''}`} type="button" onClick={toggleListening} title={listening ? 'Stop listening' : 'Speak to Jarvis'}>◉</button><button className="send-button" type="submit" disabled={busy || !draft.trim()} aria-label="Send message">{busy ? '…' : '↑'}</button></div></div></form>
        <div className="disclaimer">{settings?.provider === 'ollama' ? 'Local model · Messages stay on this PC unless you choose another provider' : 'Cloud provider selected · Messages are sent to the provider you configured'}</div>
      </div>
    </main>

    {connectorsOpen && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setConnectorsOpen(false); }}><section className="settings-modal connector-modal" role="dialog" aria-modal="true" aria-labelledby="connectors-title"><div className="modal-head"><div><span className="eyebrow">INTEGRATIONS</span><h2 id="connectors-title">Connectors</h2></div><button className="icon-button" onClick={() => setConnectorsOpen(false)} aria-label="Close connectors">×</button></div>
      <div className="scope-box"><b>Supported capabilities</b><p>Windows app launching for Notepad, Calculator, File Explorer and Paint; system information; and opening http(s) URLs. Connected MCP Streamable HTTP connectors contribute their listed tools.</p><p>Full phone, call and remote-phone control is not implemented.</p></div>
      {connectorError && <div className="connector-error" role="alert">{connectorError}</div>}
      <div className="connector-list-head"><div className="settings-divider">YOUR MCP CONNECTORS</div><button type="button" className="text-button" onClick={() => void refreshConnectors()} disabled={connectorLoading}>{connectorLoading ? 'Refreshing…' : 'Refresh'}</button></div>
      {connectorLoading && !servers.length ? <p className="field-help">Loading connectors…</p> : servers.length ? <div className="connector-list">{servers.map(server => <article className="connector-card" key={server.id}><div className="connector-card-head"><div><b>{server.name}</b><span className="connector-endpoint">{server.endpoint}</span></div><span className={`connector-status ${server.connected ? 'connected' : ''}`}><i/>{server.connected ? 'Connected' : 'Disconnected'}</span></div>
        {server.connected && <div className="tool-list"><b>Tools ({server.tools.length})</b>{server.tools.length ? <ul>{server.tools.map((tool, index) => <li key={`${tool}-${index}`}>{tool}</li>)}</ul> : <span className="field-help">No tools reported by this connector.</span>}</div>}
        <div className="connector-actions">{server.connected ? <button type="button" className="secondary-button" disabled={connectorBusy === server.id} onClick={() => void changeConnector(server, 'disconnect')}>{connectorBusy === server.id ? 'Working…' : 'Disconnect'}</button> : <button type="button" className="primary-button" disabled={connectorBusy === server.id} onClick={() => void changeConnector(server, 'connect')}>{connectorBusy === server.id ? 'Connecting…' : 'Connect'}</button>}<button type="button" className="remove-button" disabled={connectorBusy === server.id} onClick={() => void changeConnector(server, 'remove')}>Remove</button></div>
      </article>)}</div> : !connectorLoading && <p className="empty-connectors">No connectors yet. Add a Streamable HTTP endpoint below.</p>}
      <form className="add-connector-form" onSubmit={addConnector}><div className="settings-divider">ADD A CONNECTOR</div><label>Connector name<input name="name" required placeholder="My MCP server"/></label><label>Streamable HTTP endpoint<input name="endpoint" type="url" required placeholder="https://example.com/mcp"/></label><label>Bearer token <span className="optional-label">optional</span><input name="bearerToken" type="password" autoComplete="new-password" placeholder="Token is sent securely and never shown again"/></label><p className="field-help">The token is only sent during setup and is not reflected in the interface.</p><div className="modal-actions"><button type="submit" className="primary-button" disabled={connectorBusy === 'add'}>{connectorBusy === 'add' ? 'Adding…' : 'Add connector'}</button></div></form>
    </section></div>}

    {settingsOpen && settings && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false); }}><section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div className="modal-head"><div><span className="eyebrow">CONFIGURATION</span><h2 id="settings-title">Assistant settings</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings">×</button></div><form onSubmit={saveSettings}>
      <label>AI provider<select name="provider" defaultValue={settings.provider}><option value="ollama">Ollama · local/offline</option><option value="anthropic">Anthropic · cloud</option><option value="manus">Manus API · task execution</option></select></label>
      <div className="settings-divider">LOCAL MODEL</div><div className="field-grid"><label>Ollama address<input name="ollamaUrl" defaultValue={settings.ollamaUrl}/></label><label>Model tag<input name="ollamaModel" defaultValue={settings.ollamaModel}/></label></div><p className="field-help">Install Ollama and download a model first. Offline answers use your PC’s local model.</p>
      <div className="settings-divider">CLOUD PROVIDERS</div><label>Anthropic model<input name="anthropicModel" defaultValue={settings.anthropicModel}/></label><label>Anthropic API key<input type="password" autoComplete="new-password" placeholder={settings.hasAnthropicKey ? 'Saved securely · enter new key to replace' : 'Paste key here'} value={localKey} onChange={event => setLocalKey(event.target.value)}/></label><label>Manus API key<input type="password" autoComplete="new-password" placeholder={settings.hasManusKey ? 'Saved securely · enter new key to replace' : 'Paste key here'} value={manusKey} onChange={event => setManusKey(event.target.value)}/></label>
      <div className="settings-divider">VOICE</div><label className="check-row"><input type="checkbox" name="voiceOutput" defaultChecked={settings.voiceOutput}/> Speak assistant replies using an installed system voice</label><p className="field-help">Speech recognition uses available system/browser speech services and may require an internet connection. Voice quality depends on installed Windows voices.</p>
      <div className="capability-settings"><b>What this build can do</b><p>Windows app launching for Notepad, Calculator, File Explorer and Paint; system information; opening http(s) URLs; and the tools listed by connected MCP Streamable HTTP connectors.</p><p>Full phone, call and remote-phone control is not implemented.</p></div>
      <div className="warning-box">API keys are stored using Electron safeStorage backed by your operating system. Keys are never included in chat history or sent to the renderer. Do not paste keys into GitHub or commit them.</div>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setSettingsOpen(false)}>Cancel</button><button type="submit" className="primary-button">Save settings</button></div>
    </form></section></div>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
