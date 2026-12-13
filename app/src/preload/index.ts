import { contextBridge, ipcRenderer } from 'electron';

type McpServer = { id: string; name: string; endpoint: string; connected: boolean; tools: string[] };
type Settings = {
  provider: 'ollama' | 'openjarvis' | 'anthropic' | 'manus';
  ollamaUrl: string;
  ollamaModel: string;
  openjarvisUrl: string;
  openjarvisModel: string;
  anthropicModel: string;
  voiceOutput: boolean;
  hasAnthropicKey: boolean;
  hasManusKey: boolean;
  mcpServers: McpServer[];
};
type Message = { role: 'user' | 'assistant'; content: string };

contextBridge.exposeInMainWorld('jarvis', {
  getSettings: (): Promise<Settings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings: Partial<Omit<Settings, 'mcpServers'>> & { anthropicKey?: string; manusKey?: string }): Promise<Settings> => ipcRenderer.invoke('settings:save', settings),
  send: (messages: Message[]): Promise<string> => ipcRenderer.invoke('assistant:send', messages),
  listMcp: (): Promise<McpServer[]> => ipcRenderer.invoke('mcp:list'),
  addMcp: (input: { name: string; endpoint: string; bearerToken?: string }): Promise<McpServer> => ipcRenderer.invoke('mcp:add', input),
  connectMcp: (id: string): Promise<McpServer> => ipcRenderer.invoke('mcp:connect', id),
  disconnectMcp: (id: string): Promise<void> => ipcRenderer.invoke('mcp:disconnect', id),
  removeMcp: (id: string): Promise<void> => ipcRenderer.invoke('mcp:remove', id),
});
