export {};

declare global {
  interface Window {
    jarvis: {
      getSettings(): Promise<{
        provider: 'ollama' | 'anthropic' | 'manus';
        ollamaUrl: string;
        ollamaModel: string;
        anthropicModel: string;
        voiceOutput: boolean;
        hasAnthropicKey: boolean;
        hasManusKey: boolean;
      }>;
      saveSettings(settings: {
        provider?: 'ollama' | 'anthropic' | 'manus';
        ollamaUrl?: string;
        ollamaModel?: string;
        anthropicModel?: string;
        voiceOutput?: boolean;
        anthropicKey?: string;
        manusKey?: string;
      }): Promise<{
        provider: 'ollama' | 'anthropic' | 'manus';
        ollamaUrl: string;
        ollamaModel: string;
        anthropicModel: string;
        voiceOutput: boolean;
        hasAnthropicKey: boolean;
        hasManusKey: boolean;
      }>;
      send(messages: Array<{ role: 'user' | 'assistant'; content: string }>): Promise<string>;
    };
  }
}
