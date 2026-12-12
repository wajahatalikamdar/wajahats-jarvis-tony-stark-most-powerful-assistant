import { useMemo, useState } from "react";
import { Check, KeyRound, Plus, Save, Server, Trash2, X } from "lucide-react";
import { trpc } from "@/lib/trpc";

const providerTypes = [
  { id: "gemini", label: "Google Gemini", kind: "Online", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/" },
  { id: "openrouter", label: "OpenRouter", kind: "Online", baseUrl: "https://openrouter.ai/api/v1" },
  { id: "openai-compatible", label: "OpenAI-compatible Cloud", kind: "Cloud", baseUrl: "" },
  { id: "claude", label: "Anthropic Claude", kind: "Online", baseUrl: "https://api.anthropic.com" },
  { id: "personal", label: "Personal AI", kind: "Custom", baseUrl: "" },
  { id: "ollama", label: "Ollama", kind: "Offline", baseUrl: "http://localhost:11434/v1" },
  { id: "lmstudio", label: "LM Studio", kind: "Offline", baseUrl: "http://localhost:1234/v1" },
  { id: "offline-custom", label: "Custom Offline Endpoint", kind: "Offline", baseUrl: "" },
] as const;
const tasks = ["chat", "coding", "voice", "video"] as const;

type Props = { onClose: () => void; authenticated: boolean };

export default function ProviderVault({ onClose, authenticated }: Props) {
  const utils = trpc.useUtils();
  const list = trpc.providers.list.useQuery(undefined, { enabled: authenticated });
  const save = trpc.providers.save.useMutation({ onSuccess: () => utils.providers.list.invalidate() });
  const remove = trpc.providers.remove.useMutation({ onSuccess: () => utils.providers.list.invalidate() });
  const [providerId, setProviderId] = useState<(typeof providerTypes)[number]["id"]>("gemini");
  const [label, setLabel] = useState("Google Gemini");
  const [baseUrl, setBaseUrl] = useState<string>(providerTypes[0].baseUrl);
  const [model, setModel] = useState("gemini-2.5-flash");
  const [apiKey, setApiKey] = useState("");
  const [priority, setPriority] = useState(10);
  const [selectedTasks, setSelectedTasks] = useState<string[]>(["chat", "coding"]);
  const selected = useMemo(() => providerTypes.find((item) => item.id === providerId)!, [providerId]);

  const chooseProvider = (id: (typeof providerTypes)[number]["id"]) => {
    const next = providerTypes.find((item) => item.id === id)!;
    setProviderId(id); setLabel(next.label); setBaseUrl(next.baseUrl);
    setModel(id === "ollama" ? "llama3.2" : id === "lmstudio" ? "local-model" : id === "claude" ? "claude-3-7-sonnet-latest" : id === "openrouter" ? "openai/gpt-4o-mini" : id === "gemini" ? "gemini-2.5-flash" : "");
    setApiKey("");
  };
  const toggleTask = (task: string) => setSelectedTasks((current) => current.includes(task) ? current.filter((item) => item !== task) : [...current, task]);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!authenticated || !selectedTasks.length) return;
    save.mutate({ provider: providerId, label, baseUrl, model, apiKey: apiKey || undefined, taskTypes: selectedTasks as (typeof tasks)[number][], priority, enabled: true });
    setApiKey("");
  };

  return <div className="modal-backdrop"><div className="provider-modal panel-glass"><button className="close-modal" onClick={onClose}><X size={17} /></button><div className="provider-header"><span className="modal-orb"><KeyRound size={18} /></span><div><p className="eyebrow">AI PROVIDER VAULT</p><h2>One brain, every route.</h2></div></div><p className="provider-intro">Add online, custom, and offline backends. Jarvis will use the lowest-priority-number provider configured for the task type. Keys are sent to the server and never returned to the browser.</p>{!authenticated ? <div className="provider-login"><Server size={18} /><span>Sign in to store provider keys securely with your account.</span></div> : <><div className="provider-type-grid">{providerTypes.map((item) => <button key={item.id} className={providerId === item.id ? "provider-type selected" : "provider-type"} onClick={() => chooseProvider(item.id)}><b>{item.label}</b><small>{item.kind}</small></button>)}</div><form className="provider-form" onSubmit={submit}><label>Display name<input value={label} onChange={(event) => setLabel(event.target.value)} /></label><label>Base URL<input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder={selected.baseUrl || "https://your-endpoint.example/v1"} /></label><label>Model<input value={model} onChange={(event) => setModel(event.target.value)} placeholder="Model name" /></label><label>API key <span className="label-note">{selected.kind === "Offline" ? "optional for local endpoints" : "encrypted server-side"}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Leave blank to keep an existing key" autoComplete="new-password" /></label><div><span className="field-label">Use for</span><div className="task-pills">{tasks.map((task) => <button type="button" key={task} className={selectedTasks.includes(task) ? "task-pill selected" : "task-pill"} onClick={() => toggleTask(task)}>{selectedTasks.includes(task) && <Check size={12} />}{task}</button>)}</div></div><label>Priority <span className="label-note">1 is selected first</span><input type="number" min="1" max="999" value={priority} onChange={(event) => setPriority(Number(event.target.value))} /></label><button className="primary-button full" disabled={save.isPending}><Save size={16} /> {save.isPending ? "Saving securely…" : "Save provider"}</button></form><div className="saved-providers"><div className="section-heading"><span className="field-label">Saved providers</span><span className="tiny-label">{list.data?.length ?? 0}</span></div>{list.data?.map((item) => <div className="saved-provider" key={item.id}><span><b>{item.label}</b><small>{item.provider} · {item.taskTypes.join(", ")} · priority {item.priority}</small></span><span className="saved-actions"><span className="key-status"><KeyRound size={12} /> {item.hasApiKey ? "key saved" : "no key"}</span><button className="plain-icon" onClick={() => remove.mutate({ id: item.id })}><Trash2 size={14} /></button></span></div>)}{!list.data?.length && <p className="empty-provider">No provider saved yet.</p>}</div></>}</div></div>;
}
