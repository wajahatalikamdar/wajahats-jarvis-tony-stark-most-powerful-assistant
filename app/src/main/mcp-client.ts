import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'

export interface McpToolInfo {
  name: string
  description?: string
  inputSchema: Record<string, unknown>
  annotations?: unknown
}

export interface McpCallResult {
  isError?: boolean
  content: Array<unknown>
  structuredContent?: unknown
}

export interface McpConnection {
  tools(): Promise<McpToolInfo[]>
  callTool(name: string, args: Record<string, unknown>): Promise<McpCallResult>
  close(): Promise<void>
}

/** Validate an MCP Streamable HTTP endpoint and return its canonical URL. */
export function validateMcpEndpoint(raw: string): string {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new TypeError('Invalid MCP endpoint URL')
  }

  const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]'])
  const isLoopbackHttp = url.protocol === 'http:' && loopbackHosts.has(url.hostname.toLowerCase())
  if (url.protocol !== 'https:' && !isLoopbackHttp) {
    throw new TypeError('MCP endpoint must use HTTPS (HTTP is allowed only for localhost loopback)')
  }
  if (url.username || url.password || url.hash) {
    throw new TypeError('MCP endpoint must not contain credentials or a fragment')
  }
  return url.toString()
}

/** Connect to an MCP server over Streamable HTTP. The bearer token is never logged. */
export async function connectMcpServer(
  endpoint: string,
  bearerToken?: string,
): Promise<McpConnection> {
  const url = new URL(validateMcpEndpoint(endpoint))
  const transport = new StreamableHTTPClientTransport(url, {
    redirectPolicy: 'same-origin',
    requestInit: { redirect: 'error' },
    ...(bearerToken
      ? { authProvider: { token: async () => bearerToken } }
      : {}),
  })
  const client = new Client({ name: 'ania-inspect', version: '1.0.0' })

  try {
    await client.connect(transport)
  } catch (error) {
    await transport.close().catch(() => undefined)
    throw error
  }

  return {
    async tools(): Promise<McpToolInfo[]> {
      const { tools } = await client.listTools()
      return tools.map((tool) => ({
        name: tool.name,
        ...(tool.description === undefined ? {} : { description: tool.description }),
        inputSchema: tool.inputSchema as Record<string, unknown>,
        ...(tool.annotations === undefined ? {} : { annotations: tool.annotations }),
      }))
    },
    async callTool(name, args): Promise<McpCallResult> {
      const result = await client.callTool({ name, arguments: args })
      return {
        ...(result.isError === undefined ? {} : { isError: result.isError }),
        content: result.content,
        ...(result.structuredContent === undefined
          ? {}
          : { structuredContent: result.structuredContent }),
      }
    },
    async close(): Promise<void> {
      await client.close()
    },
  }
}
