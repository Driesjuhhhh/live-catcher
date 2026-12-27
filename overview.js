import { addChannel, removeChannel } from './lib.js';

const n = (v) => v.toLocaleString('nl-BE');
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

async function render() {
  const { channels = [], points = {}, status = {} } = await chrome.storage.local.get(['channels', 'points', 'status']);
  // Removed channels lose their card, but their points stay in the total.
  const logins = [...channels]
    .sort((a, b) => (points[b]?.gained ?? 0) - (points[a]?.gained ?? 0));
  const isLive = (login) => status[login] === 'live';
  const cards = logins.map((login) => el('li', { className: isLive(login) ? 'live' : '' },
    el('h2', {},
      el('span', { className: 'dot', title: isLive(login) ? 'Live' : 'Niet live' }),
      el('a', { href: `https://www.twitch.tv/${login}`, target: '_blank', textContent: login }),
      el('button', { type: 'button', className: 'remove', textContent: '×', ariaLabel: `Verwijder ${login}`, onclick: () => removeChannel(login) })),
    el('p', { className: 'gained', textContent: points[login] ? `+${n(points[login].gained)}` : '–' }),
    el('p', { className: 'balance', textContent: points[login] ? `saldo ${n(points[login].balance)}` : 'nog niets gemeten' })));
  document.getElementById('cards').replaceChildren(...cards.length ? cards : [el('li', { className: 'empty', textContent: 'Voeg hierboven je eerste kanaal toe.' })]);
  document.getElementById('total').textContent = `+${n(Object.values(points).reduce((sum, p) => sum + p.gained, 0))}`;
  document.getElementById('live').textContent = logins.filter(isLive).length;
  document.getElementById('count').textContent = channels.length;
}

document.getElementById('form').onsubmit = async (e) => {
  e.preventDefault();
  const input = document.getElementById('name');
  const ok = await addChannel(input.value);
  document.getElementById('error').textContent = ok ? '' : 'Geen geldige Twitch-kanaalnaam.';
  if (ok) input.value = '';
};

chrome.storage.onChanged.addListener(render);
render();
