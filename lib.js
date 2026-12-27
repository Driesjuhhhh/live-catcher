// Accepts "naam", "@naam" or a twitch.tv URL; returns the lowercase login or null.
export function parseChannel(input) {
  const name = input.trim().toLowerCase()
    .replace(/^(https?:\/\/)?(www\.|m\.)?twitch\.tv\//, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0];
  return /^[a-z0-9_]{1,25}$/.test(name) ? name : null;
}

const getChannels = async () => (await chrome.storage.local.get('channels')).channels ?? [];

// Returns false when the input is not a channel name.
export async function addChannel(input) {
  const login = parseChannel(input);
  if (!login) return false;
  const channels = await getChannels();
  if (!channels.includes(login)) await chrome.storage.local.set({ channels: [...channels, login] });
  return true;
}

export async function removeChannel(login) {
  await chrome.storage.local.set({ channels: (await getChannels()).filter((c) => c !== login) });
}

// Spending points lowers the balance; that is not counted against what was gained.
export function pointsGain(previous, balance) {
  return previous === undefined ? 0 : Math.max(0, balance - previous);
}

// True while a tab still shows this channel, or was moved elsewhere by a raid when the stream ended.
export function isStreamTab(url, login) {
  if (!url) return false;
  const { hostname, pathname, searchParams } = new URL(url);
  return hostname === 'www.twitch.tv' && (pathname === `/${login}` || searchParams.get('referrer') === 'raid');
}
