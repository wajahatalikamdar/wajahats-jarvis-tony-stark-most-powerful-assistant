export {};

type McpServer = { id: string; name: string; endpoint: string; connected: boolean; tools: string[] };

declare global {
  interface Window {
    jarvis: {
      getSettings(): Promise<{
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
      }>;
      saveSettings(settings: {
        provider?: 'ollama' | 'openjarvis' | 'anthropic' | 'manus';
        ollamaUrl?: string;
        ollamaModel?: string;
        openjarvisUrl?: string;
        openjarvisModel?: string;
        anthropicModel?: string;
        voiceOutput?: boolean;
        anthropicKey?: string;
        manusKey?: string;
      }): Promise<{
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
      }>;
      send(messages: Array<{ role: 'user' | 'assistant'; content: string }>): Promise<string>;
      listMcp(): Promise<McpServer[]>;
      addMcp(input: { name: string; endpoint: string; bearerToken?: string }): Promise<McpServer>;
      connectMcp(id: string): Promise<McpServer>;
      disconnectMcp(id: string): Promise<void>;
      removeMcp(id: string): Promise<void>;
    };
  }
}
