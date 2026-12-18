/**
 * Private browser-local storage for creator scenario edit tokens.
 * Tokens are never placed in URLs, query parameters, staged exports, or public payloads.
 */

const TOKEN_STORAGE_KEY = "cloudwise.creator_edit_tokens.v1";

function readTokenMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // Ignore storage access errors
  }
  return {};
}

export function saveCreatorEditToken(scenarioId: string, editToken: string): void {
  if (typeof window === "undefined" || !scenarioId || !editToken) return;
  try {
    const current = readTokenMap();
    current[scenarioId] = editToken;
    window.localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCreatorEditToken(scenarioId: string): string | null {
  const map = readTokenMap();
  return map[scenarioId] || null;
}

export function removeCreatorEditToken(scenarioId: string): void {
  if (typeof window === "undefined" || !scenarioId) return;
  try {
    const current = readTokenMap();
    delete current[scenarioId];
    window.localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}
