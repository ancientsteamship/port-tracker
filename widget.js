(() => {
const $ = i => document.getElementById(i), DAY = 864e5;
const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');

// Which parts to show: ?show=ships,search,ports (the default), ?show=strip, or the charts: queue, matarbari, mongla
const PARTS = ['ships', 'search', 'ports', 'queue', 'matarbari', 'mongla', 'strip'];
const asked = (new URLSearchParams(location.search).get('show') || '').split(',').filter(p => PARTS.includes(p));
const show = asked.length ? asked : ['ships', 'search', 'ports'];
document.querySelectorAll('[data-part]').forEach(e => e.classList.toggle('on', show.includes(e.dataset.part)));

// Tell the page that holds the widget how tall it is, so that it never needs its own scroll bar.
if (parent !== window) {
  const send = () => parent.postMessage({ asclWidget: 'height', height: Math.ceil($('root').getBoundingClientRect().height) }, '*');
  new ResizeObserver(send).observe($('root'));
  addEventListener('load', send);
}

const D = s => Date.parse(s + 'T00:00Z');
const f = (s, y) => s ? new Date(D(s)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...(y ? { year: 'numeric' } : {}) }) : '';
const num = n => n.toLocaleString('en-GB'), days = n => n + (n == 1 ? ' day' : ' days');
// Today in Bangladesh (UTC+6)
const NOW = Math.floor((Date.now() + 6 * 36e5) / DAY) * DAY;
const MAIL = '<a href="mailto:info@asclbd.com">info@asclbd.com</a>';
const cargo = s => { const q = s.qty == null ? '' : num(s.qty) + (s.unit == 't' ? ' t' : ' ' + s.unit); return s.unit == 'vehicles' ? q || s.cargo : [s.cargo, q].filter(Boolean).join(', '); };
const berth = s => s.berth == 'Not seen' ? 'Berth not listed' : s.berth;
const over = s => s.status != 'Left' && !!s.leaves && D(s.leaves) < NOW;
const state = s => over(s) ? `Was due to sail ${f(s.leaves)}, awaiting confirmation`
  : s.leaves && D(s.leaves) == NOW ? `Due to sail ${f(s.leaves)}` : s.status == 'Ready to sail' ? 'Listed as ready to sail' : s.status;

let ships = null, listed;

// Old information is hidden, judged by the visitor's own date, so it works even if the figures stop being updated.
const SHIP_DAYS = 3, LIST_DAYS = 7;
// A port's current figures: hidden once its latest list is more than 7 days old
const stale = date => NOW - D(date) > LIST_DAYS * DAY;
// A ship: no longer shown as in port 3 days after its planned sailing date, unless a newer list still has it
const lapsed = s => s.status != 'Left' && (stale(listed(s)) || !!s.leaves && NOW - Math.max(D(s.leaves), D(listed(s))) >= SHIP_DAYS * DAY);

function shipCard(s) {
  const a = D(s.arrived), z = s.leaves ? D(s.leaves) : 0;
  const p = z > a && !over(s) ? Math.max(4, Math.min(100, (D(listed(s)) - a) / (z - a) * 100)) : 0;
  return `<article><h3>${E(s.name)}</h3><span class="st${over(s) ? ' od' : ''}">${E(state(s))}</span><p class="small">As of ${E(s.port)}'s list of ${f(listed(s))}</p>
<p>${E(s.port)}, ${E(berth(s))}</p><p>${E(cargo(s))}</p>${p ? `<div class="bar"><i style="width:${p}%"></i></div>` : ''}
<p>Arrived ${f(s.arrived)}${over(s) ? '' : s.leaves ? ', due out ' + f(s.leaves) : s.berthed ? ', no sailing date yet' : ', no berth date yet'}</p>${s.note && !over(s) ? `<p class="small">${E(s.note)}</p>` : ''}</article>`;
}

// Ships that have left or are expected: no dates for the ones that left, as the exact day is not always known
const sailedCard = s => `<article class="gone"><h3>${E(s.name)}</h3><span class="st">Sailed</span><p>${E(s.port)}</p><p>${E(cargo(s))}</p></article>`;
const expectedCard = e => `<article><h3>${E(e[0])}</h3><span class="st">Expected</span><p>${E(e[3])}</p><p>${E(e[1])}</p><p>${E(e[2])}</p></article>`;
const CARDS = 4;

function foundCard(s) {
  const left = s.status == 'Left', gone = lapsed(s), late = over(s) && !gone, w = s.berthed && s.port == 'Chittagong' ? Math.round((D(s.berthed) - D(s.arrived)) / DAY) : null;
  const rows = [['Earlier name', (s.was || []).join(', ')], ['Port', s.port],
    [s.berth == 'Anchorage' ? 'Worked at' : 'Berth', s.berth == 'Not seen' ? 'Not listed' : s.berth],
    ['Cargo', cargo(s)], ['Arrived', f(s.arrived, 1)], ['Berthed', f(s.berthed, 1)],
    ['Wait for berth', w == null ? '' : w == 0 ? 'Same day' : days(w)],
    [left && (s.berth == 'Anchorage' || s.berth == 'Not seen') ? 'Last listed' : 'Planned sailing', f(s.leaves, 1) || (left ? 'Not listed' : 'Not yet set')]].filter(r => r[1]);
  const st = left ? 'Last call with us: ' + new Date(D(s.arrived)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : gone ? `Last listed at ${s.port} on ${f(listed(s), 1)}` : state(s);
  return `<article><h3>${E(s.name)}</h3><span class="st${late ? ' od' : ''}">${E(st)}</span>${left || gone ? '' : `<p class="small">As of ${E(s.port)}'s list of ${f(listed(s))}</p>`}<dl class="facts">${rows.map(r => `<dt>${r[0]}</dt><dd>${E(r[1])}</dd>`).join('')}</dl></article>`;
}

const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function search() {
  const q = norm($('q').value).replace(/^(imo|m ?v|m ?t) (?=.)/, ''), flat = q.replace(/ /g, ''), digits = /^[\d ]+$/.test(q);
  const say = (m, r = []) => { $('tn').innerHTML = m; $('rs').innerHTML = r.map(foundCard).join(''); };
  if (!q) return say("Type at least three letters of the ship's name, or its full IMO number.");
  if (digits ? flat.length < 7 : flat.length < 3) return say(digits ? 'Type all seven digits of the IMO number.' : "Type at least three letters of the ship's name.");
  if (!ships) return say('Loading the latest port lists…');
  const hit = x => { const n = norm(x); return (' ' + n).includes(' ' + q) || n.replace(/ /g, '').startsWith(flat); };
  const m = ships.filter(s => digits ? s.imo == flat : [s.name, ...(s.was || [])].some(hit));
  if (!m.length) return say(`Not in our online records, which have some gaps. Please ask us at ${MAIL}.`);
  say((m.length > 3 ? 'Several ships match. Type more of the name to find yours. ' : '') + "Sailing dates are the port's plan, not confirmed sailings.", m.slice(0, 3));
}
$('q').addEventListener('input', search);

const how = (v, a) => v > a * 1.25 ? 'busier than usual' : v < a * .75 ? 'quieter than usual' : 'about normal';
const figs = a => `<dl class="fig">${a.map(x => `<div><dt>${E(x[0])}</dt><dd>${E(x[1])}</dd></div>`).join('')}</dl>`;

const bars = (rows, max) => rows.map(r => `<div class="hb"><span>${E(r[0])}</span><div><i style="width:${r[1] / max * 100}%"></i></div><span>${E(r[2])}</span></div>`).join('');

// One line for last year (grey) and one for this year, over a January to December axis. pts: [[date, ships], ...]
function chart(id, pts, year, isOld) {
  const el = $(id), at = (s, y) => D(year + s.slice(4)) || D(year + '-02-28');
  const split = y => pts.filter(p => +p[0].slice(0, 4) == y).map(p => [at(p[0]), p[1]]);
  const old = split(year - 1), now = split(year), x0 = Date.UTC(year, 0, 1), x1 = Date.UTC(year, 11, 31);
  const paint = () => {
    const W = el.clientWidth, H = el.clientHeight, L = 30, R = 34, B = 24;
    if (!W) return;
    const max = Math.ceil(Math.max(...pts.map(p => p[1])) / 20) * 20 || 20;
    const X = t => L + (t - x0) / (x1 - x0) * (W - L - R), Y = v => 8 + (1 - v / max) * (H - B - 8);
    let o = '';
    for (let k = 0; k <= 4; k++) o += `<path d="M${L} ${Y(max * k / 4)}H${W - R}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(max * k / 4) + 4}" text-anchor="end">${max * k / 4}</text>`;
    for (let m = 0; m < 12; m += W > 520 ? 1 : 2) o += `<text x="${X(Date.UTC(year, m, 1))}" y="${H - 4}">${new Date(Date.UTC(year, m, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}</text>`;
    // Break the line where more than three weeks have no list
    const path = (p, c, w) => p.length ? `<path d="${p.map((q, i) => (i && q[0] - p[i - 1][0] < 21 * DAY ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>` : '';
    o += path(old, 'var(--last)', 2) + path(now, 'var(--sea)', 2.5);
    const e = now.at(-1);
    if (e && !isOld) o += `<circle cx="${X(e[0])}" cy="${Y(e[1])}" r="4" fill="var(--sea)"/><text x="${X(e[0]) + 8}" y="${Y(e[1]) + 5}" style="font-weight:700;fill:var(--ink)">${e[1]}</text>`;
    el.innerHTML = o;
  };
  new ResizeObserver(paint).observe(el);
}

// No chart is better than an empty one, if the figures are missing or older than this code
const hideCharts = () => ['queue', 'matarbari', 'mongla'].forEach(p => document.querySelector(`[data-part=${p}]`).classList.remove('on'));

function drawCharts(s, files) {
  document.querySelectorAll('.lg').forEach(e => e.innerHTML = `<b style="color:var(--sea)">${s.year}</b> against <b style="color:var(--lastt)">${s.year - 1}</b>.`);
  const c = stale(files.chittagong), m0 = stale(files.mongla);
  chart('cq', s.queue, s.year, c); chart('ck', s.kutubdia, s.year, c); chart('cm', s.mongla, s.year, m0);
  const m = s.coal.map(r => [new Date(D(r[0] + '-01')).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) + ` (${r[1]})`, r[1] ? r[2] / r[1] : 0]);
  $('mw').innerHTML = bars(m.map(r => [...r, r[1].toFixed(1)]), Math.max(...m.map(r => r[1])) || 1);
}

function draw(d) {
  ships = d.ships; listed = s => d.files[s.port == 'Mongla' ? 'mongla' : 'chittagong'];
  $('as').innerHTML = `Not live. Latest lists: Chittagong ${f(d.files.chittagong, 1)}, Mongla ${f(d.files.mongla, 1)}. For the latest on your ship, email ${MAIL}.`;
  // In port first, then expected (until a week after the date), then the latest to sail, up to four cards. All ships in port are shown.
  const picked = (d.cards || []).map(i => ships.find(s => s.imo == i)).filter(Boolean);
  const live = picked.filter(s => s.status != 'Left' && !lapsed(s));
  const due = d.expected.filter(e => e[4] && NOW - D(e[4]) <= 7 * DAY && !stale(listed({ port: e[3] })));
  const cards = [...live.map(shipCard), ...due.map(expectedCard)];
  const sailed = picked.filter(s => s.status == 'Left').slice(0, Math.max(0, CARDS - cards.length));
  if (due.length) $('as').innerHTML += ' Expected ships come from the port lists or our own office, and their dates can change.';
  $('now').innerHTML = [...cards, ...sailed.map(sailedCard)].join('') || '<p>None of our ships is in the latest lists.</p>';

  // Lists come out Sunday to Thursday. Warn once two of those days have passed with no list.
  const missed = x => { let n = 0; for (let t = D(x) + DAY; t < NOW; t += DAY) { const w = new Date(t).getUTCDay(); if (w != 5 && w != 6) n++; } return n; };
  const old = [['Chittagong', d.files.chittagong], ['Mongla', d.files.mongla]].filter(x => missed(x[1]) >= 2 || stale(x[1]));
  if (old.length && show.some(p => p == 'ships' || p == 'ports')) {
    $('old').hidden = false;
    const gone = old.filter(x => stale(x[1])), late = old.filter(x => !stale(x[1]));
    $('old').textContent = [...gone.map(x => `We have no recent list from ${x[0]}, so its current figures are not shown. The latest here is from ${f(x[1], 1)}.`),
      ...late.map(x => `The latest ${x[0]} list here is from ${f(x[1])}, ${Math.round((NOW - D(x[1])) / DAY)} days ago. Ships may have moved since.`),
      late.length ? 'Please check with us before relying on these details.' : 'Please ask us for the latest.'].join(' ');
  }

  const c = d.chittagong, m = d.mongla, t = d.tides, cOld = stale(d.files.chittagong), mOld = stale(d.files.mongla);
  const none = (h, port, date) => `<article><h3>${h}</h3><p class="small">No recent list from ${port}. The latest here is from ${f(date, 1)}, so its current figures are not shown.</p></article>`;
  $('nw').innerHTML = cOld ? '' : `Chittagong's berth queue is <b>${how(c.queue, c.queue_avg)}</b>: ${c.queue} ships, against an average of ${c.queue_avg} over the past 12 months. The anchorages are <b>${how(c.anchorages, c.anchorages_avg)}</b>: ${c.anchorages} ships, against ${c.anchorages_avg}.`;
  const jetty = d.matarbari.at_jetty.map(x => `${x.name}, ${x.cargo.toLowerCase()}, berthed ${f(x.berthed)}${x.leaves ? ', due out ' + f(x.leaves) : ''}`).join('; ');
  const tile = (h, date, rows, more = '') => `<article><h3>${h}</h3><p class="small">Port list of ${f(date, 1)}</p>${figs(rows)}${more}</article>`;
  $('pt').innerHTML = (cOld ? none('Chittagong', 'Chittagong', d.files.chittagong) + none('Matarbari', 'Chittagong, which covers Matarbari', d.files.chittagong)
    : tile('Chittagong', c.date, [['Ships in the queue for a berth', c.queue], ['Ships at berth', c.berths], ['Ships at the anchorages', c.anchorages], ['Ships due in the coming weeks', c.due]])
    + tile('Matarbari', c.date, [['Ships at Kutubdia and Matarbari anchorage', c.kutubdia]], `<p class="small">${jetty ? 'At the jetties: ' + E(jetty) + '.' : 'No ship was at the jetties in the latest list.'}</p>`))
    + (mOld ? none('Mongla', 'Mongla', d.files.mongla) : tile('Mongla', m.date, [['Ships inside the port limits', m.port_limit], ['Arrivals this month', m.month]]))
    + (cOld ? '' : `<article><h3>Chittagong tides</h3><p class="small">For ${f(t.date, 1)}, Bangladesh time</p><div class="tide">${bars(t.rows.map(r => [`${r[0]} ${r[1].toLowerCase()}`, r[2], r[2].toFixed(2) + ' m']), Math.max(...t.rows.map(r => r[2])))}</div><p class="small">Ships may enter at up to ${d.draught.inward.toFixed(1)} m draught in fresh water, and leave at up to ${d.draught.outward.toFixed(1)} m.</p></article>`);

  const next = t.rows.find(r => r[1] == 'High' && Date.parse(`${t.date}T${r[0]}:00+06:00`) > Date.now());
  $('strip').innerHTML = `<span class="t">Chittagong port</span>${cOld ? '<span>No recent port list</span>' : `<span>Ships in the queue for a berth: <b>${c.queue}</b></span><span>Ships at berth: <b>${c.berths}</b></span>`}${next ? `<span>Next high tide: <b>${next[0]}</b> on ${f(t.date)}, ${next[2].toFixed(2)} m</span>` : ''}<span class="small">${cOld ? 'Latest port' : 'Port'} list of ${f(c.date)}${next ? '. Tide in Bangladesh time' : ''}</span>`;
  search();
  if (d.series) drawCharts(d.series, d.files); else hideCharts();
}

// Read the newest figures straight from the repository, as a new site build can take hours. The copy beside this page is the fallback.
const LATEST = 'https://raw.githubusercontent.com/ancientsteamship/port-tracker/gh-pages/widget.json';
const get = (url, ms = 20000) => fetch(url, { signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw r.status; return r.json(); });
get(LATEST, 6000).catch(() => get('widget.json')).then(draw).catch(e => {
  $('as').innerHTML = $('tn').innerHTML = $('nw').innerHTML = `The port lists could not be loaded. Please refresh the page, or ask us at ${MAIL}.`;
  document.querySelector('.strip').classList.remove('on');
  hideCharts();
  console.error(e);
});
})();
