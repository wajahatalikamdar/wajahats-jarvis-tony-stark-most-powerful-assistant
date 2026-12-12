import { contextBridge, ipcRenderer } from 'electron';

type Settings = {
  provider: 'ollama' | 'anthropic' | 'manus';
  ollamaUrl: string;
  ollamaModel: string;
  anthropicModel: string;
  voiceOutput: boolean;
  hasAnthropicKey: boolean;
  hasManusKey: boolean;
};
type Message = { role: 'user' | 'assistant'; content: string };

contextBridge.exposeInMainWorld('jarvis', {
  getSettings: (): Promise<Settings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings: Partial<Settings> & { anthropicKey?: string; manusKey?: string }): Promise<Settings> => ipcRenderer.invoke('settings:save', settings),
  send: (messages: Message[]): Promise<string> => ipcRenderer.invoke('assistant:send', messages),
});
