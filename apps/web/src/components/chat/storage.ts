/** Last visited conversation per organization (where /chat lands). */
const LAST_CHANNEL_KEY = 'nx-chat-last';

export function rememberChannel(orgId: string, channelId: string | null): void {
  try {
    if (channelId) localStorage.setItem(`${LAST_CHANNEL_KEY}:${orgId}`, channelId);
    else localStorage.removeItem(`${LAST_CHANNEL_KEY}:${orgId}`);
  } catch {
    /* storage unavailable */
  }
}

export function lastChannel(orgId: string): string | null {
  try {
    return localStorage.getItem(`${LAST_CHANNEL_KEY}:${orgId}`);
  } catch {
    return null;
  }
}
