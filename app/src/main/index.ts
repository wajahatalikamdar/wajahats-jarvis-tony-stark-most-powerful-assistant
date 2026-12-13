import { app, BrowserWindow, dialog, ipcMain, safeStorage } from 'electron';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { connectMcpServer, validateMcpEndpoint, type McpConnection, type McpToolInfo } from './mcp-client';
import { PC_TOOL_DEFINITIONS, executePcTool } from './pc-tools';
import { searchWeb } from './web-search';

type Provider = 'ollama' | 'openjarvis' | 'anthropic' | 'manus';
type PublicSettings = {
  provider: Provider;
  ollamaUrl: string;
  ollamaModel: string;
  openjarvisUrl: string;
  openjarvisModel: string;
  anthropicModel: string;
  voiceOutput: boolean;
  hasAnthropicKey: boolean;
  hasManusKey: boolean;
  mcpServers: { id: string; name: string; endpoint: string; connected: boolean; tools: string[] }[];
};
type StoredMcpServer = { id: string; name: string; endpoint: string; bearerToken?: string };
type StoredSettings = {
  provider?: Provider;
  ollamaUrl?: string;
  ollamaModel?: string;
  openjarvisUrl?: string;
  openjarvisModel?: string;
  anthropicModel?: string;
  voiceOutput?: boolean;
  secrets?: Record<string, string>;
  mcpServers?: StoredMcpServer[];
};

type ChatMessage = { role: 'user' | 'assistant'; content: string };
const APP_ORIGIN = 'http://localhost:5173';
const SYSTEM_PROMPT = 'You are Jarvis, Wajahat Ali Kamdar’s personal AI assistant. Be natural, clear, warm, and concise.';
let mainWindow: BrowserWindow | null = null;
const mcpConnections = new Map<string, { connection: McpConnection; tools: McpToolInfo[] }>();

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
  const mcpServers = await Promise.all((saved.mcpServers ?? []).map(async server => ({
    id: server.id, name: server.name, endpoint: server.endpoint,
    connected: mcpConnections.has(server.id),
    tools: mcpConnections.get(server.id)?.tools.map(tool => tool.name) ?? [],
  })));
  return {
    provider: saved.provider ?? 'ollama',
    ollamaUrl: saved.ollamaUrl ?? 'http://127.0.0.1:11434',
    ollamaModel: saved.ollamaModel ?? 'llama3.2',
    openjarvisUrl: saved.openjarvisUrl ?? 'http://127.0.0.1:8000',
    openjarvisModel: saved.openjarvisModel ?? '',
    anthropicModel: saved.anthropicModel ?? 'claude-sonnet-4-5',
    voiceOutput: saved.voiceOutput ?? true,
    hasAnthropicKey: Boolean(saved.secrets?.anthropic),
    hasManusKey: Boolean(saved.secrets?.manus),
    mcpServers,
  };
}

ipcMain.handle('settings:get', async () => publicSettings());
ipcMain.handle('mcp:list', async () => (await publicSettings()).mcpServers);
ipcMain.handle('mcp:add', async (_event, input: unknown) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid MCP server settings.');
  const value = input as Record<string, unknown>;
  if (typeof value.name !== 'string' || value.name.trim().length < 1 || value.name.trim().length > 80) throw new Error('Server name must be 1–80 characters.');
  if (typeof value.endpoint !== 'string' || value.endpoint.length > 2048) throw new Error('Endpoint must be at most 2048 characters.');
  const endpoint = validateMcpEndpoint(value.endpoint);
  if (value.bearerToken !== undefined && (typeof value.bearerToken !== 'string' || value.bearerToken.length > 4096)) throw new Error('Bearer token must be at most 4096 characters.');
  const settings = await readStored();
  const servers = settings.mcpServers ?? [];
  if (servers.length >= 20) throw new Error('At most 20 MCP servers may be configured.');
  const bearerToken = typeof value.bearerToken === 'string' && value.bearerToken ? encryptSecret(value.bearerToken) : undefined;
  const id = randomUUID();
  servers.push({ id, name: value.name.trim(), endpoint, ...(bearerToken ? { bearerToken } : {}) });
  await writeStored({ ...settings, mcpServers: servers });
  return (await publicSettings()).mcpServers.find(item => item.id === id)!;
});
ipcMain.handle('mcp:connect', async (_event, id: unknown) => {
  if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid MCP server ID.');
  const server = (await readStored()).mcpServers?.find(item => item.id === id);
  if (!server) throw new Error('MCP server not found.');
  const prior = mcpConnections.get(id);
  if (prior) { await prior.connection.close().catch(() => undefined); mcpConnections.delete(id); }
  const connection = await connectMcpServer(server.endpoint, revealSecret(server.bearerToken));
  try {
    const tools = await connection.tools();
    if (tools.length > 200) throw new Error('MCP server exposes too many tools.');
    const totalTools = [...mcpConnections.entries()].filter(([serverId]) => serverId !== id).reduce((sum, [, active]) => sum + active.tools.length, 0) + tools.length;
    if (totalTools > 100) throw new Error('Connected MCP servers may expose at most 100 tools in total.');
    for (const tool of tools) {
      if (!validToolName(tool.name) || !tool.inputSchema || typeof tool.inputSchema !== 'object' || Array.isArray(tool.inputSchema)) throw new Error('MCP server returned an invalid tool definition.');
      if (JSON.stringify(tool.inputSchema).length > 32_768 || (tool.description?.length ?? 0) > 2_000) throw new Error(`MCP tool ${tool.name} has an oversized definition.`);
    }
    mcpConnections.set(id, { connection, tools });
  } catch (error) { await connection.close().catch(() => undefined); throw error; }
  return (await publicSettings()).mcpServers.find(item => item.id === id)!;
});
ipcMain.handle('mcp:disconnect', async (_event, id: unknown) => {
  if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid MCP server ID.');
  const active = mcpConnections.get(id);
  if (active) { mcpConnections.delete(id); await active.connection.close(); }
});
ipcMain.handle('mcp:remove', async (_event, id: unknown) => {
  if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid MCP server ID.');
  const active = mcpConnections.get(id);
  if (active) { mcpConnections.delete(id); await active.connection.close(); }
  const settings = await readStored();
  await writeStored({ ...settings, mcpServers: (settings.mcpServers ?? []).filter(server => server.id !== id) });
});

function validToolName(value: unknown): value is string { return typeof value === 'string' && /^[A-Za-z0-9_.-]{1,128}$/.test(value); }
function activeTools() {
  return [
    ...PC_TOOL_DEFINITIONS.map(tool => ({ key: `pc__${tool.name}`, providerName: `pc__${tool.name}`, serverId: '', name: tool.name, description: tool.description, schema: tool.inputSchema })),
    { key: 'web__search', providerName: 'web_search', serverId: '', name: 'web_search', description: 'Search the live web and return a few current results with source URLs and snippets.', schema: { type: 'object', properties: { query: { type: 'string', minLength: 2, maxLength: 400 }, max_results: { type: 'integer', minimum: 1, maximum: 8 } }, required: ['query'], additionalProperties: false } },
    ...[...mcpConnections.entries()].flatMap(([serverId, active]) => active.tools.map(tool => ({
      key: `mcp__${serverId}__${tool.name}`, providerName: `mcp__${serverId}__${tool.name}`, serverId, name: tool.name,
      description: tool.description ?? '', schema: tool.inputSchema,
    }))),
  ];
}
function validateToolArgs(args: unknown): Record<string, unknown> {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Tool arguments must be a JSON object.');
  const encoded = JSON.stringify(args);
  if (encoded.length > 32_768) throw new Error('Tool arguments exceed the 32 KB limit.');
  return JSON.parse(encoded) as Record<string, unknown>;
}
function resultText(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return (text ?? 'Tool returned no result.').slice(0, 12_000);
}
async function runTool(tool: ReturnType<typeof activeTools>[number], args: Record<string, unknown>): Promise<string> {
  if (tool.name === 'web_search') {
    if (typeof args.query !== 'string') throw new Error('Search query must be a string.');
    const maxResults = args.max_results === undefined ? 5 : args.max_results;
    if (typeof maxResults !== 'number') throw new Error('max_results must be a number.');
    return resultText(await searchWeb(args.query, maxResults));
  }
  const window = mainWindow;
  if (!window) return 'Not executed: no application window is available to request confirmation.';
  const display = JSON.stringify(args, null, 2);
  const choice = await dialog.showMessageBox(window, {
    type: 'warning', title: 'Confirm tool execution',
    message: `Allow tool: ${tool.name}?`, detail: `Arguments:\n${display}`,
    buttons: ['Allow', 'Deny'], defaultId: 1, cancelId: 1, noLink: true,
  });
  if (choice.response !== 0) return 'Not executed: the user declined this tool call.';
  if (tool.serverId) {
    const active = mcpConnections.get(tool.serverId);
    if (!active || !active.tools.some(item => item.name === tool.name)) return 'Not executed: MCP tool is no longer connected or allowed.';
    const response = await active.connection.callTool(tool.name, args);
    return resultText(response.content.map(part => part && typeof part === 'object' && 'text' in part ? (part as { text: unknown }).text : part));
  }
  return resultText(await executePcTool(tool.name, args));
}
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
    openjarvisUrl: input.openjarvisUrl?.trim() || current.openjarvisUrl,
    openjarvisModel: input.openjarvisModel?.trim() ?? current.openjarvisModel,
    anthropicModel: input.anthropicModel?.trim() || current.anthropicModel,
    voiceOutput: input.voiceOutput ?? current.voiceOutput,
    secrets,
  };
  await writeStored(next);
  return publicSettings();
});

async function chatWithOllama(messages: ChatMessage[], settings: StoredSettings) {
  const base = (settings.ollamaUrl ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
  const tools = activeTools();
  const history: Array<Record<string, unknown>> = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages.map(message => ({ ...message }))];
  for (let round = 0; round < 5; round++) {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: settings.ollamaModel ?? 'llama3.2', stream: false, messages: history, ...(tools.length ? { tools: tools.map(tool => ({ type: 'function', function: { name: tool.providerName, description: tool.description, parameters: tool.schema } })) } : {}) }),
      signal: AbortSignal.timeout(120_000),
    });
    const body = await response.json().catch(() => ({})) as { message?: { role?: string; content?: string; tool_calls?: Array<{ function?: { name?: string; arguments?: unknown } }> }; error?: string };
    if (!response.ok) throw new Error(body.error ?? `Ollama returned HTTP ${response.status}. Is Ollama running locally?`);
    const assistant = body.message;
    if (!assistant) return 'The local model returned an empty response.';
    if (!assistant.tool_calls?.length) return assistant.content ?? 'The local model returned an empty response.';
    history.push({ role: 'assistant', content: assistant.content ?? '', tool_calls: assistant.tool_calls });
    for (const call of assistant.tool_calls) {
      try {
        const name = call.function?.name;
        const tool = tools.find(candidate => candidate.providerName === name);
        if (!tool) throw new Error('Unknown or unavailable tool name.');
        let raw = call.function?.arguments;
        if (typeof raw === 'string') raw = JSON.parse(raw);
        const args = validateToolArgs(raw);
        history.push({ role: 'tool', content: await runTool(tool, args) });
      } catch (error) { history.push({ role: 'tool', content: `Tool call failed: ${error instanceof Error ? error.message.slice(0, 1000) : 'invalid call'}` }); }
    }
  }
  return 'The model reached the five-round tool limit without a final response.';
}

async function chatWithOpenJarvis(messages: ChatMessage[], settings: StoredSettings) {
  const base = (settings.openjarvisUrl ?? 'http://127.0.0.1:8000').replace(/\/$/, '');
  let model = settings.openjarvisModel?.trim() ?? '';
  if (!model) {
    const modelsResponse = await fetch(`${base}/v1/models`, { signal: AbortSignal.timeout(10_000) });
    const modelsBody = await modelsResponse.json().catch(() => ({})) as { data?: Array<{ id?: string }> };
    if (!modelsResponse.ok) throw new Error(`OpenJarvis model discovery returned HTTP ${modelsResponse.status}. Start its local API server or enter a model ID in Settings.`);
    model = modelsBody.data?.find(item => typeof item.id === 'string' && item.id.trim())?.id ?? '';
    if (!model) throw new Error('OpenJarvis reported no available models. Pull or configure a model, then retry.');
  }

  const tools = activeTools();
  const history: Array<Record<string, unknown>> = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages.map(message => ({ ...message }))];
  for (let round = 0; round < 5; round++) {
    const response = await fetch(`${base}/v1/chat/completions`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, stream: false, messages: history, ...(tools.length ? { tools: tools.map(tool => ({ type: 'function', function: { name: tool.providerName, description: tool.description, parameters: tool.schema } })) } : {}) }),
      signal: AbortSignal.timeout(120_000),
    });
    const body = await response.json().catch(() => ({})) as { choices?: Array<{ message?: { content?: string; tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: unknown } }> } }>; error?: { message?: string } };
    if (!response.ok) throw new Error(body.error?.message ?? `OpenJarvis returned HTTP ${response.status}. Is its local API server running?`);
    const assistant = body.choices?.[0]?.message;
    if (!assistant) return 'OpenJarvis returned an empty response.';
    if (!assistant.tool_calls?.length) return assistant.content ?? 'OpenJarvis returned an empty response.';
    history.push({ role: 'assistant', content: assistant.content ?? '', tool_calls: assistant.tool_calls });
    for (const call of assistant.tool_calls) {
      try {
        if (typeof call.id !== 'string' || call.id.length > 256) throw new Error('Invalid tool call ID.');
        const tool = tools.find(candidate => candidate.providerName === call.function?.name);
        if (!tool) throw new Error('Unknown or unavailable tool name.');
        let raw = call.function?.arguments;
        if (typeof raw === 'string') raw = JSON.parse(raw);
        const result = await runTool(tool, validateToolArgs(raw));
        history.push({ role: 'tool', tool_call_id: call.id, content: result });
      } catch (error) {
        history.push({ role: 'tool', tool_call_id: typeof call.id === 'string' ? call.id : 'invalid', content: `Tool call failed: ${error instanceof Error ? error.message.slice(0, 1000) : 'invalid call'}` });
      }
    }
  }
  return 'OpenJarvis reached the five-round tool limit without a final response.';
}

async function chatWithAnthropic(messages: ChatMessage[], settings: StoredSettings) {
  const key = revealSecret(settings.secrets?.anthropic);
  if (!key) throw new Error('Add an Anthropic API key in Settings first.');
  const tools = activeTools();
  const history: Array<{ role: 'user' | 'assistant'; content: unknown }> = messages.map(({ role, content }) => ({ role, content }));
  for (let round = 0; round < 5; round++) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: settings.anthropicModel ?? 'claude-sonnet-4-5', max_tokens: 1200, system: SYSTEM_PROMPT, messages: history, ...(tools.length ? { tools: tools.map(tool => ({ name: tool.providerName, description: tool.description, input_schema: tool.schema })) } : {}) }),
      signal: AbortSignal.timeout(90_000),
    });
    const body = await response.json().catch(() => ({})) as { content?: Array<{ type: string; text?: string; id?: string; name?: string; input?: unknown }>; stop_reason?: string; error?: { message?: string } };
    if (!response.ok) throw new Error(body.error?.message ?? `Anthropic returned HTTP ${response.status}.`);
    const content = body.content ?? [];
    const uses = content.filter(part => part.type === 'tool_use');
    if (body.stop_reason !== 'tool_use' || !uses.length) return content.filter(part => part.type === 'text').map(part => part.text ?? '').join('') || 'Anthropic returned an empty response.';
    history.push({ role: 'assistant', content });
    const results: Array<{ type: 'tool_result'; tool_use_id: string; content: string }> = [];
    for (const use of uses) {
      try {
        const tool = tools.find(candidate => candidate.providerName === use.name);
        if (!tool) throw new Error('Unknown or unavailable tool name.');
        if (typeof use.id !== 'string' || use.id.length > 256) throw new Error('Invalid tool call ID.');
        results.push({ type: 'tool_result', tool_use_id: use.id, content: await runTool(tool, validateToolArgs(use.input)) });
      } catch (error) {
        results.push({ type: 'tool_result', tool_use_id: typeof use.id === 'string' ? use.id : 'invalid', content: `Tool call failed: ${error instanceof Error ? error.message.slice(0, 1000) : 'invalid call'}` });
      }
    }
    history.push({ role: 'user', content: results });
  }
  return 'The model reached the five-round tool limit without a final response.';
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
    case 'openjarvis': return chatWithOpenJarvis(sanitized, settings);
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
let closingMcp = false;
app.on('before-quit', event => {
  if (closingMcp || mcpConnections.size === 0) return;
  event.preventDefault();
  closingMcp = true;
  const connections = [...mcpConnections.values()];
  mcpConnections.clear();
  void Promise.all(connections.map(active => active.connection.close().catch(() => undefined))).finally(() => app.quit());
});
