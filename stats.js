export const counts = (sec, dur) => sec >= 30 || (dur > 0 && sec >= dur / 2);
const day = t => new Date(t).toLocaleDateString('sv');
export function top(list, key, n = 10) {
  const m = new Map();
  for (const r of list) {
    const k = key(r), v = m.get(k) || { name: k, title: r.title, artist: r.artist, plays: 0, sec: 0 };
    v.plays++; v.sec += r.sec; m.set(k, v);
  }
  return [...m.values()].sort((a, b) => b.plays - a.plays || b.sec - a.sec).slice(0, n);
}
export function summary(list) {
  const l = [...list].sort((a, b) => a.ts - b.ts);
  const days = [...new Set(l.map(r => day(r.ts)))];
  let streak = 0, run = 0, prev = 0;
  for (const d of days) {
    const n = Date.parse(d);
    run = n - prev === 864e5 ? run + 1 : 1;
    prev = n; streak = Math.max(streak, run);
  }
  let sessions = 0, end = -Infinity;
  const hours = Array(24).fill(0), week = Array(7).fill(0), months = Array(12).fill(0);
  for (const r of l) {
    if (r.ts - end > 18e5) sessions++;
    end = r.ts + r.sec * 1000;
    const d = new Date(r.ts), m = r.sec / 60;
    hours[d.getHours()] += m; week[(d.getDay() + 6) % 7] += m; months[d.getMonth()] += m;
  }
  const sec = l.reduce((s, r) => s + r.sec, 0);
  return { sec, plays: l.length, streak, hours, week, months,
    tracks: new Set(l.map(r => r.vid)).size,
    artists: new Set(l.map(r => r.artist)).size,
    daily: days.length ? sec / days.length : 0,
    session: sessions ? sec / sessions : 0,
    songs: top(l, r => r.vid), topArtists: top(l, r => r.artist) };
}
// Periodo: 1 gennaio - 30 novembre, visibile dal 1 dicembre.
export function wrapped(all, year, now = Date.now()) {
  if (now < new Date(year, 11, 1).getTime()) return null;
  const start = new Date(year, 0, 1).getTime(), end = new Date(year, 11, 1).getTime();
  const l = all.filter(r => r.ts >= start && r.ts < end);
  if (!l.length) return null;
  const s = summary(l);
  const known = new Set(all.filter(r => r.ts < start).map(r => r.artist));
  s.discovery = top(l.filter(r => !known.has(r.artist)), r => r.artist, 1)[0];
  s.best = s.months.indexOf(Math.max(...s.months));
  const night = s.hours.reduce((a, m, h) => a + (h < 6 || h >= 22 ? m : 0), 0);
  s.profile = night > s.sec / 60 * 0.4 ? 'Ascoltatore notturno'
    : s.tracks < s.plays / 3 ? 'Fedele ai tuoi brani'
    : s.artists > s.plays / 2 ? 'Esploratore' : 'Equilibrato';
  return s;
}
