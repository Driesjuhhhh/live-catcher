import { isStreamTab, pointsGain } from './lib.js';

// shortcut: Twitch's undocumented web API with its public web client id (no setup needed);
// switch to the official Helix API with your own app credentials if this stops working.
const CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';
// shortcut: one request for all channels; batch if you ever follow more than 100.
const QUERY = 'query($logins:[String!]!){users(logins:$logins){login stream{id}}}';

const SHOW_MS = 5000;

async function fetchUsers(logins) {
  const res = await fetch('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-ID': CLIENT_ID, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { logins } }),
    credentials: 'omit',
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Twitch antwoordde met ${res.status}`);
  const { data, errors } = await res.json();
  if (errors || !data?.users) throw new Error(errors?.[0]?.message ?? 'Onverwacht antwoord van Twitch');
  return data.users;
}

async function openStream(login) {
  const url = `https://www.twitch.tv/${login}`;
  const [existing] = await chrome.tabs.query({ url: [url, `${url}?*`] });
  const tab = existing ?? await chrome.tabs.create({ url, active: false });
  await chrome.tabs.update(tab.id, { autoDiscardable: false });
  await addToGroup(tab).catch((e) => console.warn('group:', e.message));
  if (!existing) await showOnce(tab);
  // Also for a tab that was already open. Failure (e.g. DevTools attached) must not stop the tab opening.
  await unmute(tab.id).catch((e) => console.warn('unmute:', e.message));
  return tab.id;
}

async function addToGroup(tab) {
  const [group] = await chrome.tabGroups.query({ title: 'Twitch', windowId: tab.windowId });
  const groupId = await chrome.tabs.group(group
    ? { tabIds: tab.id, groupId: group.id }
    : { tabIds: tab.id, createProperties: { windowId: tab.windowId } });
  await chrome.tabGroups.update(groupId, { title: 'Twitch', color: 'purple' });
}

// Runs inside the Twitch page. The visible balance is rounded ("248,9K"), React's props hold the exact number.
// shortcut: relies on Twitch internals; if the popup stops showing points, check this selector first.
function exactBalance() {
  const el = document.querySelector('[data-test-selector=copo-balance-string]');
  let fiber = el?.[Object.keys(el).find((k) => k.startsWith('__reactFiber'))];
  for (let i = 0; fiber && i < 40; i++, fiber = fiber.return) {
    if (typeof fiber.memoizedProps?.balance === 'number') return fiber.memoizedProps.balance;
  }
  return null;
}

// Counts what the balance of an opened tab went up by since the previous check.
async function trackPoints(login, entry) {
  const tab = await chrome.tabs.get(entry.tabId).catch(() => null);
  // Not after a raid or navigating away: that balance belongs to another channel.
  if (!tab?.url || new URL(tab.url).pathname !== `/${login}`) return;
  const [{ result } = {}] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: exactBalance });
  if (typeof result !== 'number') return;
  const { points = {} } = await chrome.storage.local.get('points');
  points[login] = { gained: (points[login]?.gained ?? 0) + pointsGain(entry.balance, result), balance: result };
  entry.balance = result;
  await chrome.storage.local.set({ points });
}

// Without a user click Chrome blocks sound and Twitch falls back to muted. A debugger-sent click counts as one.
const UNMUTE = `(async () => {
  const button = () => document.querySelector('[data-a-target=player-mute-unmute-button]');
  for (let i = 0; i < 40 && !document.querySelector('video')?.currentTime; i++) await new Promise((r) => setTimeout(r, 500));
  const video = document.querySelector('video');
  if (video?.muted) button()?.click();
})()`;

async function unmute(tabId) {
  const target = { tabId };
  // The click must land on the final page, not the blank one a new tab starts with.
  for (let i = 0; i < 40 && (await chrome.tabs.get(tabId)).status !== 'complete'; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await chrome.debugger.attach(target, '1.3');
  try {
    await chrome.debugger.sendCommand(target, 'Runtime.evaluate', { expression: UNMUTE, awaitPromise: true, userGesture: true });
  } finally {
    await chrome.debugger.detach(target).catch(() => {});
  }
}

async function closeStream(login, opened) {
  const { tabId } = opened[login];
  // A raid can land on another followed channel that now owns this same tab.
  if (Object.entries(opened).some(([other, o]) => other !== login && o.tabId === tabId)) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null); // null: already closed by hand
  if (isStreamTab(tab?.url, login)) await chrome.tabs.remove(tabId);
}

// Chrome doesn't load video in a tab that has never been visible: show it briefly, then switch back.
async function showOnce(tab) {
  const [previous] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
  if (!previous || previous.id === tab.id) return;
  await chrome.tabs.update(tab.id, { active: true });
  await new Promise((resolve) => setTimeout(resolve, SHOW_MS));
  // Leave the user alone if they switched or closed tabs in the meantime.
  const [current] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
  if (current?.id === tab.id) await chrome.tabs.update(previous.id, { active: true }).catch(() => {});
}

async function check() {
  const { channels = [] } = await chrome.storage.local.get('channels');
  // session storage: forgotten on browser restart, so live streams reopen then.
  const { opened = {} } = await chrome.storage.session.get('opened');
  const status = {};
  let error = '';
  try {
    const users = channels.length ? await fetchUsers(channels) : [];
    for (const login of channels) {
      const user = users.find((u) => u?.login === login);
      status[login] = !user ? 'unknown' : user.stream ? 'live' : 'offline';
      // Once per broadcast: a tab you close yourself stays closed.
      const id = user?.stream?.id;
      if (id && opened[login]?.id !== id) {
        opened[login] = { id, tabId: await openStream(login) };
      } else if (id) {
        delete opened[login].offline;
        await trackPoints(login, opened[login]).catch((e) => console.warn('points:', e.message));
      } else if (user && opened[login]) {
        // Close only after two offline checks in a row, so a short hiccup keeps the tab.
        if (opened[login].offline) {
          await closeStream(login, opened);
          delete opened[login];
        } else {
          opened[login].offline = true;
        }
      }
      await chrome.storage.session.set({ opened });
    }
    await chrome.storage.local.set({ status });
  } catch (e) {
    error = e.message;
  }
  await chrome.storage.local.set({ error, checkedAt: Date.now() });
  const live = Object.values(status).filter((s) => s === 'live').length;
  if (!error) {
    await chrome.action.setBadgeBackgroundColor({ color: '#22d3ee' });
    await chrome.action.setBadgeText({ text: live ? String(live) : '' });
  }
}

// Serialised so an alarm and a popup change can't open the same tab twice.
let queue = Promise.resolve();
const run = () => (queue = queue.then(check).catch(console.error));

async function ensureAlarm() {
  if (!await chrome.alarms.get('check')) await chrome.alarms.create('check', { periodInMinutes: 1 });
}

chrome.alarms.onAlarm.addListener(run);
chrome.runtime.onInstalled.addListener(() => {
  // Allows sound for Twitch; in testing this did not reliably unblock autoplay with sound.
  chrome.contentSettings.sound.set({ primaryPattern: 'https://www.twitch.tv/*', setting: 'allow' });
  run();
});
chrome.runtime.onStartup.addListener(run);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.channels) run();
});
ensureAlarm();
