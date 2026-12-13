import { spawn } from 'node:child_process';
import { cpus, platform, release, arch, totalmem } from 'node:os';
import { shell } from 'electron';

export type PcToolDefinition = {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required: string[];
    additionalProperties: false;
  };
};

export const PC_TOOL_DEFINITIONS: PcToolDefinition[] = [
  {
    name: 'pc_get_system_info',
    description: 'Read operating system platform, release, architecture, CPU count, and total memory. Does not return user identifiers.',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  {
    name: 'pc_open_app',
    description: 'Open one of the fixed allowlisted Windows applications.',
    inputSchema: {
      type: 'object',
      properties: { app: { type: 'string', enum: ['Notepad', 'Calculator', 'File Explorer', 'Paint'] } },
      required: ['app'],
      additionalProperties: false,
    },
  },
  {
    name: 'pc_open_url',
    description: 'Open a valid HTTP or HTTPS URL in the system browser; embedded credentials are not accepted.',
    inputSchema: {
      type: 'object',
      properties: { url: { type: 'string', minLength: 1, maxLength: 2048 } },
      required: ['url'],
      additionalProperties: false,
    },
  },
  {
    name: 'pc_play_music',
    description: 'Open a music search page for a song, artist, or playlist in YouTube Music or Spotify. The user chooses a result to start playback.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', minLength: 1, maxLength: 300 },
        service: { type: 'string', enum: ['youtube_music', 'spotify'] },
      },
      required: ['query', 'service'],
      additionalProperties: false,
    },
  },
];

const APP_EXECUTABLES: Record<string, string> = {
  Notepad: 'notepad.exe',
  Calculator: 'calc.exe',
  'File Explorer': 'explorer.exe',
  Paint: 'mspaint.exe',
};

function validateArguments(args: unknown, expected: string[]): Record<string, unknown> {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('Arguments must be a JSON object.');
  }
  const value = args as Record<string, unknown>;
  const keys = Object.keys(value);
  if (keys.some(key => !expected.includes(key))) throw new Error('Arguments contain unsupported fields.');
  if (keys.length !== expected.length || expected.some(key => !Object.prototype.hasOwnProperty.call(value, key))) {
    throw new Error(`Arguments must contain exactly: ${expected.join(', ') || 'no fields'}.`);
  }
  return value;
}

export async function executePcTool(name: string, args: unknown): Promise<unknown> {
  if (typeof name !== 'string' || name.length > 64) throw new Error('Tool name must be a string of at most 64 characters.');

  switch (name) {
    case 'pc_get_system_info': {
      validateArguments(args, []);
      return {
        platform: platform(),
        release: release().slice(0, 128),
        arch: arch(),
        cpuCount: cpus().length,
        totalMemoryBytes: totalmem(),
      };
    }
    case 'pc_open_app': {
      const input = validateArguments(args, ['app']);
      if (typeof input.app !== 'string' || !Object.prototype.hasOwnProperty.call(APP_EXECUTABLES, input.app)) {
        throw new Error('App must be one of: Notepad, Calculator, File Explorer, Paint.');
      }
      if (platform() !== 'win32') throw new Error('Opening allowlisted apps is supported on Windows only.');
      const executable = APP_EXECUTABLES[input.app];
      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const child = spawn(executable, [], { shell: false, detached: true, stdio: 'ignore', windowsHide: true });
        child.once('error', error => {
          if (settled) return;
          settled = true;
          reject(new Error(`Could not open ${input.app}: ${error.message}`));
        });
        child.once('spawn', () => {
          if (settled) return;
          settled = true;
          child.unref();
          resolve();
        });
      });
      return { opened: input.app };
    }
    case 'pc_open_url': {
      const input = validateArguments(args, ['url']);
      if (typeof input.url !== 'string' || input.url.length < 1 || input.url.length > 2048) {
        throw new Error('URL must be a string between 1 and 2048 characters.');
      }
      let parsed: URL;
      try { parsed = new URL(input.url); }
      catch { throw new Error('URL must be a valid absolute HTTP or HTTPS URL.'); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Only HTTP and HTTPS URLs are allowed.');
      if (parsed.username || parsed.password) throw new Error('URLs with embedded credentials are not allowed.');
      try {
        await shell.openExternal(parsed.href);
      } catch (error) {
        throw new Error(`Could not open URL: ${error instanceof Error ? error.message : 'unknown error'}`);
      }
      return { opened: parsed.href };
    }
    case 'pc_play_music': {
      const input = validateArguments(args, ['query', 'service']);
      if (typeof input.query !== 'string' || input.query.trim().length < 1 || input.query.length > 300) {
        throw new Error('Music query must be a string between 1 and 300 characters.');
      }
      if (input.service !== 'youtube_music' && input.service !== 'spotify') {
        throw new Error('Music service must be youtube_music or spotify.');
      }
      const query = input.query.trim();
      const href = input.service === 'spotify'
        ? `https://open.spotify.com/search/${encodeURIComponent(query)}`
        : `https://music.youtube.com/search?q=${encodeURIComponent(query)}`;
      try {
        await shell.openExternal(href);
      } catch (error) {
        throw new Error(`Could not open music search: ${error instanceof Error ? error.message : 'unknown error'}`);
      }
      return { opened: href, query, service: input.service, note: 'Select a result in the music app or browser to begin playback.' };
    }
    default:
      throw new Error(`Unknown PC tool: ${name.slice(0, 64)}.`);
  }
}
