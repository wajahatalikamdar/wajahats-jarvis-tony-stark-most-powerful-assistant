const SEARCH_URL = 'https://api.you.com/v1/agents/search';
const SEARCH_USER_AGENT = 'openjarvis/desktop-integration open-jarvis/OpenJarvis';

type SearchItem = { title?: string; url?: string; snippets?: string[]; description?: string };

/** Search the web through the same keyless You.com route used by OpenJarvis. */
export async function searchWeb(query: string, maxResults = 5): Promise<string> {
  if (typeof query !== 'string' || query.trim().length < 2 || query.length > 400) {
    throw new Error('Search query must be between 2 and 400 characters.');
  }
  if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > 8) {
    throw new Error('max_results must be an integer from 1 to 8.');
  }

  const url = new URL(SEARCH_URL);
  url.searchParams.set('query', query.trim());
  url.searchParams.set('count', String(maxResults));
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': SEARCH_USER_AGENT },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    if (response.status === 402 || response.status === 429) {
      throw new Error('Web search service is rate-limited. Try again later or configure a search provider key.');
    }
    throw new Error(`Web search returned HTTP ${response.status}.`);
  }

  const payload = await response.json().catch(() => ({})) as {
    results?: { web?: SearchItem[]; news?: SearchItem[] };
  };
  const results = [...(payload.results?.web ?? []), ...(payload.results?.news ?? [])].slice(0, maxResults);
  if (results.length === 0) return 'No web results found.';
  return results.map((item, index) => {
    const title = (item.title || 'Untitled result').slice(0, 240);
    const href = typeof item.url === 'string' && /^https?:\/\//i.test(item.url) ? item.url.slice(0, 2048) : '';
    const summary = (item.snippets?.join(' ') || item.description || '').replace(/\s+/g, ' ').slice(0, 800);
    return `${index + 1}. ${title}${href ? `\nSource: ${href}` : ''}${summary ? `\n${summary}` : ''}`;
  }).join('\n\n').slice(0, 8_000);
}
