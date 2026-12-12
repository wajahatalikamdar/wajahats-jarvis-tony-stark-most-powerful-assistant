import crypto from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "./db";
import { providerCredentials } from "../drizzle/schema";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

function encryptionKey() {
  const source = process.env.MANUS_JWT_SECRET || process.env.SESSION_SECRET || "jarvis-development-key";
  return crypto.createHash("sha256").update(source).digest();
}

function encrypt(value: string) {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decrypt(value: string) {
  const [iv, tag, encrypted] = value.split(".");
  const decipher = crypto.createDecipheriv(ALGORITHM, encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
}

export async function listProviderConfigs(ownerOpenId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(providerCredentials).where(eq(providerCredentials.ownerOpenId, ownerOpenId)).orderBy(asc(providerCredentials.priority), desc(providerCredentials.updatedAt));
  return rows.map(({ encryptedApiKey, ...row }) => ({ ...row, hasApiKey: Boolean(encryptedApiKey), taskTypes: JSON.parse(row.taskTypes) as string[] }));
}

export async function saveProviderConfig(input: {
  ownerOpenId: string;
  id?: number;
  provider: string;
  label: string;
  baseUrl?: string;
  model?: string;
  apiKey?: string;
  taskTypes: string[];
  priority: number;
  enabled: boolean;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const existing = input.id
    ? await db.select().from(providerCredentials).where(and(eq(providerCredentials.id, input.id), eq(providerCredentials.ownerOpenId, input.ownerOpenId))).limit(1)
    : [];
  const encryptedApiKey = input.apiKey ? encrypt(input.apiKey) : existing[0]?.encryptedApiKey;
  const values = {
    ownerOpenId: input.ownerOpenId,
    provider: input.provider,
    label: input.label,
    baseUrl: input.baseUrl || null,
    model: input.model || null,
    encryptedApiKey: encryptedApiKey || null,
    taskTypes: JSON.stringify(input.taskTypes),
    priority: input.priority,
    enabled: input.enabled ? 1 : 0,
  };
  if (existing[0]) {
    await db.update(providerCredentials).set(values).where(eq(providerCredentials.id, existing[0].id));
    return existing[0].id;
  }
  const result = await db.insert(providerCredentials).values(values);
  return Number(result[0].insertId);
}

export async function deleteProviderConfig(ownerOpenId: string, id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.delete(providerCredentials).where(and(eq(providerCredentials.id, id), eq(providerCredentials.ownerOpenId, ownerOpenId)));
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

async function providerForTask(ownerOpenId: string, task: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(providerCredentials).where(eq(providerCredentials.ownerOpenId, ownerOpenId)).orderBy(asc(providerCredentials.priority), desc(providerCredentials.updatedAt));
  return rows.find(row => row.enabled === 1 && (JSON.parse(row.taskTypes) as string[]).includes(task));
}

function endpoint(baseUrl: string | null, suffix: string) {
  const base = (baseUrl || "").replace(/\/$/, "");
  if (base.endsWith(suffix)) return base;
  return `${base}${suffix}`;
}

export async function completeWithProvider(input: { ownerOpenId: string; task: "chat" | "coding"; messages: ChatMessage[] }) {
  const provider = await providerForTask(input.ownerOpenId, input.task);
  if (!provider) throw new Error(`No provider configured for ${input.task}`);
  const apiKey = provider.encryptedApiKey ? decrypt(provider.encryptedApiKey) : undefined;
  const isClaude = provider.provider === "claude";
  const url = isClaude ? endpoint(provider.baseUrl, "/v1/messages") : endpoint(provider.baseUrl, "/chat/completions");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (isClaude) {
    if (apiKey) headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
  } else if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const body = isClaude
    ? { model: provider.model || "claude-3-7-sonnet-latest", max_tokens: 1200, messages: input.messages.filter(message => message.role !== "system"), system: input.messages.find(message => message.role === "system")?.content }
    : { model: provider.model || "local-model", messages: input.messages, temperature: 0.7 };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: controller.signal });
    const payload = await response.json().catch(() => ({})) as any;
    if (!response.ok) throw new Error(payload?.error?.message || payload?.message || `Provider returned ${response.status}`);
    const text = isClaude ? payload?.content?.[0]?.text : payload?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) throw new Error("Provider returned no assistant text");
    return { text, provider: provider.provider, label: provider.label, model: provider.model };
  } finally {
    clearTimeout(timeout);
  }
}
