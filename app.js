import { counts, summary, wrapped } from './stats.js';

const $ = s => document.querySelector(s);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('geoid.' + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem('geoid.' + k, JSON.stringify(v)); } catch { alert('Spazio pieno: esporta e cancella la cronologia.'); } };
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids); return e;
}
const button = (text, onclick) => el('button', { textContent: text, onclick });
const time = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min` : `${Math.round(s / 60)} min`;
const MONTHS = 'Gennaio Febbraio Marzo Aprile Maggio Giugno Luglio Agosto Settembre Ottobre Novembre Dicembre'.split(' ');

let player, ready = false, queue = [], pos = -1, listen = null, last = Date.now(), results = [], range = 30;
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('yt', { playerVars: { playsinline: 1 }, events: {
    onReady: () => { ready = true; },
    onError: () => { $('#now').textContent = 'Questo video non si può riprodurre qui. Prova un altro.'; },
    onStateChange: e => {
      $('#play').textContent = e.data === 1 ? 'Pausa' : 'Riproduci';
      if (e.data === 1) fill();
      if (e.data === 0) { flush(); listen = null; step(1); }
    } } });
};
if (window.YT?.Player) window.onYouTubeIframeAPIReady();

function fill() {
  const t = queue[pos], d = player.getVideoData();
  if (t && !t.title) { t.title = d.title; t.artist = d.author.replace(/ - Topic$/, ''); show(); }
}
function show() {
  const t = queue[pos];
  $('#now').textContent = t?.title ? `${t.title}, ${t.artist}` : 'Caricamento…';
  $('#queue').replaceChildren(...queue.map((q, i) => row(q, () => start(i), i === pos ? 'In ascolto' : 'Vai')));
}
function start(i) {
  if (!ready) return alert('Il player di YouTube non è ancora pronto.');
  flush(); pos = i; listen = null; player.loadVideoById(queue[i].vid); show();
}
const step = n => queue[pos + n] && start(pos + n);
function add(t) { queue.push(t); if (pos < 0 || player?.getPlayerState() === 0) start(queue.length - 1); else show(); }

function flush() {
  if (!listen?.saved) return;
  const h = read('history', []), i = h.findIndex(r => r.id === listen.id);
  const { saved, ...rec } = listen;
  i < 0 ? h.push(rec) : h[i] = rec;
  write('history', h);
}
setInterval(() => {
  const now = Date.now(), delta = Math.min((now - last) / 1000, 2); last = now;
  if (!ready || player.getPlayerState() !== 1 || !queue[pos]?.title) return;
  listen ??= { ...queue[pos], id: crypto.randomUUID(), ts: now, sec: 0 };
  listen.sec += delta;
  if (counts(listen.sec, player.getDuration())) {
    const first = !listen.saved; listen.saved = true;
    if (first || Math.floor(listen.sec) % 5 === 0) flush();
  }
}, 1000);
addEventListener('pagehide', flush);

$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
$('#play').onclick = () => { if (queue[pos]) player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); };
$('#save').onclick = () => {
  const t = queue[pos], lib = read('library', []);
  if (t?.title && !lib.some(x => x.vid === t.vid)) { write('library', [...lib, t]); render(); }
};

function row(t, action, label = 'Aggiungi') {
  return el('li', {}, el('img', { src: `https://i.ytimg.com/vi/${t.vid}/default.jpg`, alt: '' }),
    el('span', {}, t.title || t.vid, el('small', { textContent: t.artist || '' })), button(label, action));
}
const decode = s => new DOMParser().parseFromString(s, 'text/html').body.textContent;
async function search(q, status) {
  const link = q.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/);
  if (link) return add({ vid: link[1], title: '', artist: '' });
  const key = read('key', '');
  if (!key) return status.textContent = 'Incolla un link di YouTube, oppure inserisci la chiave API nelle Impostazioni.';
  status.textContent = 'Ricerca in corso…';
  try {
    const res = await fetch('https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({ part: 'snippet', type: 'video', videoCategoryId: '10', videoEmbeddable: 'true', maxResults: 15, q, key }));
    const data = await res.json();
    if (!res.ok) throw Error(data.error.message);
    results = data.items.map(i => ({ vid: i.id.videoId, title: decode(i.snippet.title), artist: decode(i.snippet.channelTitle).replace(/ - Topic$/, '') }));
    write('searches', [q, ...read('searches', []).filter(x => x !== q)].slice(0, 6));
    render();
  } catch (e) { status.textContent = 'Ricerca non riuscita: ' + decode(e.message); }
}

const ranking = list => el('ol', {}, ...list.map((x, i) => el('li', {}, `${i + 1}.`, el('span', {}, x.title && x.name !== x.artist ? x.title : x.name), `${x.plays} ascolti`)));
const bars = (values, labels) => el('div', {},
  el('div', { className: 'bars' }, ...values.map((v, i) => el('i', { title: `${labels[i]}: ${Math.round(v)} min`, style: `height:${v / Math.max(1, ...values) * 100}%` }))),
  el('div', { className: 'axis' }, el('span', { textContent: labels[0] }), el('span', { textContent: labels.at(-1) })));

const views = {
  cerca() {
    const input = el('input', { placeholder: 'Titolo, artista o link YouTube', ariaLabel: 'Cerca musica' });
    const status = el('p');
    const go = () => input.value.trim() && search(input.value.trim(), status);
    input.onkeydown = e => e.key === 'Enter' && go();
    return ['Cerca', el('div', { className: 'row' }, input, button('Cerca', go)), status,
      el('div', { className: 'row' }, ...read('searches', []).map(q => button(q, () => search(q, status)))),
      el('ul', {}, ...results.map(t => row(t, () => add(t))))];
  },
  libreria() {
    const lib = read('library', []);
    return ['Libreria', lib.length ? el('ul', {}, ...lib.map(t => {
      const li = row(t, () => add(t));
      li.append(button('Rimuovi', () => { write('library', lib.filter(x => x.vid !== t.vid)); render(); }));
      return li;
    })) : el('p', { textContent: 'Premi Salva nel player per aggiungere un brano.' })];
  },
  statistiche() {
    const all = read('history', []), span = range * 864e5, now = Date.now();
    const list = range ? all.filter(r => r.ts > now - span) : all;
    const select = el('select', { ariaLabel: 'Periodo', onchange: e => { range = +e.target.value; render(); } },
      ...[[7, 'Settimana'], [30, 'Mese'], [365, 'Anno'], [0, 'Sempre']].map(([v, t]) => new Option(t, v, false, v === range)));
    if (!list.length) return ['Statistiche', select, el('p', { textContent: 'Nessun ascolto in questo periodo. Un brano conta dopo 30 secondi o metà durata.' })];
    const s = summary(list);
    const before = summary(all.filter(r => r.ts > now - 2 * span && r.ts <= now - span)).sec;
    const fig = (v, t) => el('div', {}, el('b', { textContent: v }), t);
    return ['Statistiche', select,
      el('div', { className: 'figures' }, fig(time(s.sec), 'di ascolto'), fig(s.plays, 'ascolti'), fig(s.tracks, 'brani diversi'), fig(s.artists, 'artisti'), fig(time(s.daily), 'al giorno attivo'), fig(time(s.session), 'per sessione'), fig(s.streak, 'giorni di fila')),
      el('p', { textContent: range && before ? `Periodo precedente: ${time(before)}` : '' }),
      el('h2', { textContent: 'Per ora del giorno' }), bars(s.hours, s.hours.map((_, h) => h + ':00')),
      el('h2', { textContent: 'Per giorno' }), bars(s.week, ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']),
      el('h2', { textContent: 'Per mese' }), bars(s.months, MONTHS),
      el('h2', { textContent: 'Brani più ascoltati' }), ranking(s.songs),
      el('h2', { textContent: 'Artisti più ascoltati' }), ranking(s.topArtists)];
  },
  wrapped() {
    const all = read('history', []), years = [...new Set(all.map(r => new Date(r.ts).getFullYear()))];
    const ok = years.filter(y => wrapped(all, y));
    return ['Wrapped', el('p', { textContent: 'Ogni Wrapped copre dal 1 gennaio al 30 novembre ed esce il 1 dicembre.' }),
      ok.length ? el('div', { className: 'row' }, ...ok.map(y => button(`Wrapped ${y}`, () => story(y, wrapped(all, y))))) : el('p', { textContent: 'Non ci sono ancora Wrapped disponibili.' })];
  },
  impostazioni() {
    const key = el('input', { type: 'password', value: read('key', ''), ariaLabel: 'Chiave API YouTube' });
    return ['Impostazioni', el('h2', { textContent: 'Chiave YouTube Data API v3' }),
      el('div', { className: 'row' }, key, button('Salva chiave', () => { write('key', key.value.trim()); alert('Chiave salvata in questo browser.'); })),
      el('h2', { textContent: 'Cronologia di ascolto' }),
      el('div', { className: 'row' },
        button('Esporta', () => el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(read('history', []))], { type: 'application/json' })), download: 'geoid-cronologia.json' }).click()),
        button('Cancella', () => { if (confirm('Cancellare tutta la cronologia e i Wrapped?')) { listen = null; write('history', []); } }))];
  }
};
function render() {
  const name = location.hash.slice(1) in views ? location.hash.slice(1) : 'cerca';
  const [title, ...body] = views[name]();
  $('#view').replaceChildren(el('h1', { textContent: title }), ...body);
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
addEventListener('hashchange', render);
render();

function story(year, s) {
  const names = (l, n, f) => el('ol', {}, ...l.slice(0, n).map((x, i) => el('li', { textContent: `${i + 1}. ${f(x)}` })));
  const slides = [
    [`${Math.round(s.sec / 60)} minuti`, `di musica nel ${year}`],
    [`${s.plays} ascolti`, `${s.tracks} brani diversi`],
    ['I tuoi artisti', names(s.topArtists, 5, x => x.name)],
    ['Le tue canzoni', names(s.songs, 10, x => x.title)],
    [s.songs[0].title, `Il brano più ripetuto: ${s.songs[0].plays} volte`],
    [MONTHS[s.best], 'Il tuo mese più musicale', bars(s.months.slice(0, 11), MONTHS.slice(0, 11))],
    [`${s.streak} giorni`, 'La serie di ascolto più lunga'],
    [s.discovery?.name ?? 'Nessuna', 'La tua scoperta dell’anno'],
    [s.profile, 'Il tuo profilo di ascolto']
  ];
  const box = $('#story'); let i = 0;
  const draw = () => {
    const [title, ...body] = slides[i];
    box.replaceChildren(el('h1', { textContent: title }), ...body.map(b => typeof b === 'string' ? el('h2', { textContent: b }) : b),
      el('div', { className: 'row' }, button('Indietro', () => { i = Math.max(0, i - 1); draw(); }),
        button(`Avanti (${i + 1}/${slides.length})`, () => { i = (i + 1) % slides.length; draw(); }),
        button('Scarica immagine', () => card(year, s)), button('Chiudi', () => box.close())));
  };
  draw(); box.showModal();
}
function card(year, s) {
  const c = el('canvas', { width: 1080, height: 1920 }), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1080, 1920);
  const text = (t, y, size, color = '#fff') => { g.fillStyle = color; g.font = `bold ${size}px system-ui`; g.fillText(t, 80, y, 920); };
  text(`Geoid Wrapped ${year}`, 180, 76, '#b6ff3b');
  text(`${Math.round(s.sec / 60)} minuti`, 360, 120);
  text('Artisti', 520, 56, '#ff3b4e'); s.topArtists.slice(0, 5).forEach((x, i) => text(`${i + 1}. ${x.name}`, 610 + i * 80, 48));
  text('Canzoni', 1100, 56, '#ff3b4e'); s.songs.slice(0, 5).forEach((x, i) => text(`${i + 1}. ${x.title}`, 1190 + i * 80, 48));
  el('a', { href: c.toDataURL(), download: `geoid-wrapped-${year}.png` }).click();
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
