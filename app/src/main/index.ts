import { app, BrowserWindow, ipcMain, safeStorage } from 'electron';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Provider = 'ollama' | 'anthropic' | 'manus';
type PublicSettings = {
  provider: Provider;
  ollamaUrl: string;
  ollamaModel: string;
  anthropicModel: string;
  voiceOutput: boolean;
  hasAnthropicKey: boolean;
  hasManusKey: boolean;
};
type StoredSettings = {
  provider?: Provider;
  ollamaUrl?: string;
  ollamaModel?: string;
  anthropicModel?: string;
  voiceOutput?: boolean;
  secrets?: Record<string, string>;
};

type ChatMessage = { role: 'user' | 'assistant'; content: string };
const APP_ORIGIN = 'http://localhost:5173';
const SYSTEM_PROMPT = `You are Jarvis, Wajahat Ali Kamdar’s personal AI assistant. Be natural, clear, warm, and concise.

Safety guidance:
- Help with lawful education, research, history, science, news, ethics, safety, prevention, and compliance, including sensitive subjects when discussed in a non-operational way.
- Do not provide instructions, code, tactics, or plans that materially facilitate crimes, harm to people, unauthorized access, fraud, evasion of law enforcement, or bypassing safety protections.
- Educational intent does not make harmful operational instructions safe. When a request crosses that line, briefly refuse that part and offer a lawful educational, defensive, or prevention-focused alternative.
- Do not refuse a benign educational question only because it mentions a sensitive or illegal subject. If the intended use is unclear, ask briefly or keep the answer high-level and safety-focused.

Do not claim to perform actions you did not actually perform. Ask before any external, destructive, financial, or privacy-sensitive action.`;
let mainWindow: BrowserWindow | null = null;

function settingsPath() {
  return join(app.getPath('userData'), 'jarvis-settings.json');
}
async function readStored(): Promise<StoredSettings> {
  try { return JSON.parse(await readFile(settingsPath(), 'utf8')) as StoredSettings; }
  catch { return {}; }
}
async function writeStored(settings: StoredSettings) {
  await mkdir(app.getPath('userData'), { recursive: true });
  await writeFile(settingsPath(), JSON.stringify(settings, null, 2), { mode: 0o600 });
}
function requireSecureStorage(action: string) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error(`Secure OS credential storage is unavailable; keys were not ${action}.`);
  if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
    throw new Error(`A secure desktop keyring is unavailable; keys were not ${action}.`);
  }
}
function revealSecret(value?: string) {
  if (!value) return '';
  requireSecureStorage('decrypted');
  return safeStorage.decryptString(Buffer.from(value, 'base64'));
}
function encryptSecret(value: string) {
  if (!value) return '';
  requireSecureStorage('saved');
  return safeStorage.encryptString(value).toString('base64');
}

async function publicSettings(): Promise<PublicSettings> {
  const saved = await readStored();
  return {
    provider: saved.provider ?? 'ollama',
    ollamaUrl: saved.ollamaUrl ?? 'http://127.0.0.1:11434',
    ollamaModel: saved.ollamaModel ?? 'llama3.2',
    anthropicModel: saved.anthropicModel ?? 'claude-sonnet-4-5',
    voiceOutput: saved.voiceOutput ?? true,
    hasAnthropicKey: Boolean(saved.secrets?.anthropic),
    hasManusKey: Boolean(saved.secrets?.manus),
  };
}

ipcMain.handle('settings:get', async () => publicSettings());
ipcMain.handle('settings:save', async (_event, input: Partial<PublicSettings> & { anthropicKey?: string; manusKey?: string }) => {
  const current = await readStored();
  const secrets = { ...(current.secrets ?? {}) };
  if (input.anthropicKey?.trim()) secrets.anthropic = encryptSecret(input.anthropicKey.trim());
  if (input.manusKey?.trim()) secrets.manus = encryptSecret(input.manusKey.trim());
  const next: StoredSettings = {
    ...current,
    provider: input.provider ?? current.provider,
    ollamaUrl: input.ollamaUrl?.trim() || current.ollamaUrl,
    ollamaModel: input.ollamaModel?.trim() || current.ollamaModel,
    anthropicModel: input.anthropicModel?.trim() || current.anthropicModel,
    voiceOutput: input.voiceOutput ?? current.voiceOutput,
    secrets,
  };
  await writeStored(next);
  return publicSettings();
});

async function chatWithOllama(messages: ChatMessage[], settings: StoredSettings) {
  const base = (settings.ollamaUrl ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
  const response = await fetch(`${base}/api/chat`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: settings.ollamaModel ?? 'llama3.2', stream: false, messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages] }),
    signal: AbortSignal.timeout(120_000),
  });
  const body = await response.json().catch(() => ({})) as { message?: { content?: string }; error?: string };
  if (!response.ok) throw new Error(body.error ?? `Ollama returned HTTP ${response.status}. Is Ollama running locally?`);
  return body.message?.content ?? 'The local model returned an empty response.';
}

async function chatWithAnthropic(messages: ChatMessage[], settings: StoredSettings) {
  const key = revealSecret(settings.secrets?.anthropic);
  if (!key) throw new Error('Add an Anthropic API key in Settings first.');
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: settings.anthropicModel ?? 'claude-sonnet-4-5', max_tokens: 1200, system: SYSTEM_PROMPT, messages: messages.map(({ role, content }) => ({ role, content })) }),
    signal: AbortSignal.timeout(90_000),
  });
  const body = await response.json().catch(() => ({})) as { content?: Array<{ type: string; text?: string }>; error?: { message?: string } };
  if (!response.ok) throw new Error(body.error?.message ?? `Anthropic returned HTTP ${response.status}.`);
  return body.content?.filter(part => part.type === 'text').map(part => part.text ?? '').join('') || 'Anthropic returned an empty response.';
}

async function createManusTask(messages: ChatMessage[], settings: StoredSettings) {
  const key = revealSecret(settings.secrets?.manus);
  if (!key) throw new Error('Add a Manus API key in Settings first.');
  const lastUser = [...messages].reverse().find(message => message.role === 'user')?.content;
  if (!lastUser) throw new Error('Enter a task for Manus first.');
  const response = await fetch('https://api.manus.ai/v2/task.create', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-manus-api-key': key },
    body: JSON.stringify({ message: { content: lastUser }, interactive_mode: true, share_visibility: 'private' }),
    signal: AbortSignal.timeout(90_000),
  });
  const body = await response.json().catch(() => ({})) as { task_id?: string; task_url?: string; ok?: boolean; error?: { message?: string } };
  if (!response.ok || body.ok === false) throw new Error(body.error?.message ?? `Manus returned HTTP ${response.status}.`);
  if (!body.task_id) throw new Error('Manus accepted the request but did not return a task ID.');
  const taskId = body.task_id;
  const taskUrl = body.task_url ?? `https://manus.im/app/${encodeURIComponent(taskId)}`;
  const deadline = Date.now() + 90_000;
  let latestAnswer = '';
  let latestStatus = 'running';

  while (Date.now() < deadline) {
    const query = new URLSearchParams({ task_id: taskId, order: 'desc', limit: '30' });
    const [messagesResponse, detailResponse] = await Promise.all([
      fetch(`https://api.manus.ai/v2/task.listMessages?${query}`, {
        headers: { 'x-manus-api-key': key }, signal: AbortSignal.timeout(25_000),
      }),
      fetch(`https://api.manus.ai/v2/task.detail?task_id=${encodeURIComponent(taskId)}`, {
        headers: { 'x-manus-api-key': key }, signal: AbortSignal.timeout(25_000),
      }),
    ]);
    const eventsBody = await messagesResponse.json().catch(() => ({})) as {
      ok?: boolean; messages?: Array<{ type?: string; assistant_message?: { content?: string }; status_update?: { agent_status?: string; brief?: string; status_detail?: { waiting_description?: string } }; error_message?: { content?: string } }>;
      error?: { message?: string };
    };
    const detailBody = await detailResponse.json().catch(() => ({})) as {
      ok?: boolean; task?: { status?: string; has_running_background_jobs?: boolean; task_url?: string }; error?: { message?: string };
    };
    if (!messagesResponse.ok || eventsBody.ok === false) throw new Error(eventsBody.error?.message ?? `Could not read Manus task messages (HTTP ${messagesResponse.status}).`);
    if (!detailResponse.ok || detailBody.ok === false) throw new Error(detailBody.error?.message ?? `Could not read Manus task status (HTTP ${detailResponse.status}).`);

    const events = eventsBody.messages ?? [];
    const answerEvent = events.find(event => event.type === 'assistant_message' && event.assistant_message?.content?.trim());
    if (answerEvent?.assistant_message?.content) latestAnswer = answerEvent.assistant_message.content;
    const statusEvent = events.find(event => event.type === 'status_update')?.status_update;
    latestStatus = detailBody.task?.status ?? statusEvent?.agent_status ?? latestStatus;

    if (latestStatus === 'error') {
      const errorText = events.find(event => event.type === 'error_message')?.error_message?.content;
      throw new Error(errorText || 'The Manus task failed.');
    }
    if (latestStatus === 'waiting') {
      const why = statusEvent?.status_detail?.waiting_description || statusEvent?.brief || 'Manus needs your input or an action confirmation.';
      return `${why}\nI have not confirmed any action. Continue or review the request in Manus: ${detailBody.task?.task_url ?? taskUrl}`;
    }
    if (latestStatus === 'stopped' && detailBody.task?.has_running_background_jobs === false) {
      return `${latestAnswer || 'Manus finished the task.'}\n\nOpen task: ${detailBody.task.task_url ?? taskUrl}`;
    }
    await new Promise(resolve => setTimeout(resolve, 2_500));
  }

  const progress = latestAnswer ? `\nLatest update: ${latestAnswer}` : '';
  return `Manus is still working, or its completion state is unknown. Open the task to review its progress: ${taskUrl}${progress}`;
}

ipcMain.handle('assistant:send', async (_event, messages: ChatMessage[]) => {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) throw new Error('Invalid chat history.');
  const sanitized = messages.map(message => {
    if (!['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') throw new Error('Invalid chat message.');
    return { role: message.role, content: message.content.slice(0, 12_000) } as ChatMessage;
  });
  const settings = await readStored();
  switch (settings.provider ?? 'ollama') {
    case 'ollama': return chatWithOllama(sanitized, settings);
    case 'anthropic': return chatWithAnthropic(sanitized, settings);
    case 'manus': return createManusTask(sanitized, settings);
    default: throw new Error('Unknown model provider.');
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200, height: 800, minWidth: 800, minHeight: 600,
    backgroundColor: '#0a0d14', title: 'Jarvis — Wajahat Ali Kamdar',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (!app.isPackaged) void mainWindow.loadURL(APP_ORIGIN);
  else void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', (navigationEvent, url) => {
      const allowed = app.isPackaged ? url.startsWith('file://') : url.startsWith(APP_ORIGIN);
      if (!allowed) navigationEvent.preventDefault();
    });
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
