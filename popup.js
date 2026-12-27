import { addChannel, removeChannel } from './lib.js';

const $ = (id) => document.getElementById(id);
const LABELS = { live: 'Live', offline: 'Offline', unknown: 'Niet gevonden' };
let formError = '';

function el(tag, props) {
  return Object.assign(document.createElement(tag), props);
}

async function render() {
  const { channels = [], status = {}, points = {}, error, checkedAt } = await chrome.storage.local.get(null);
  const rows = channels.map((login) => {
    const state = status[login];
    const li = el('li', { className: state ?? '' });
    const remove = el('button', { type: 'button', textContent: '×', ariaLabel: `Verwijder ${login}` });
    remove.onclick = () => removeChannel(login);
    li.append(
      el('span', { className: 'dot' }),
      el('a', { href: `https://www.twitch.tv/${login}`, target: '_blank', textContent: login }),
      el('span', { className: 'state', textContent: LABELS[state] ?? 'Controleren…' }),
      remove,
    );
    const earned = points[login];
    if (earned) {
      const n = (v) => v.toLocaleString('nl-BE');
      li.append(el('small', { className: 'points', textContent: `+${n(earned.gained)} punten · saldo ${n(earned.balance)}` }));
    }
    return li;
  });
  $('list').replaceChildren(...rows.length ? rows : [el('li', { className: 'empty', textContent: 'Nog geen kanalen' })]);
  $('error').textContent = formError || (error ? `Controle mislukt: ${error}` : '');
  $('checked').textContent = checkedAt ? `Gecontroleerd ${new Date(checkedAt).toLocaleTimeString('nl-BE')}` : '';
}

$('form').onsubmit = async (e) => {
  e.preventDefault();
  const ok = await addChannel($('name').value);
  formError = ok ? '' : 'Geen geldige Twitch-kanaalnaam.';
  if (ok) $('name').value = '';
  render();
};

chrome.storage.onChanged.addListener(render);
render();
