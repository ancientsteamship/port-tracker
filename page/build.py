"""Builds tracker-page.html, the WordPress page around the widget (paste into the code editor).
Usage: python3 page/build.py <tracker index.html> <data.json>"""
import json, re, sys, html, pathlib
src, d = open(sys.argv[1], encoding='utf-8').read(), json.load(open(sys.argv[2]))
E = html.escape
days = lambda n: f"{n} day" + ('' if n == 1 else 's')
num = lambda n: f"{n:,}"
H = lambda t, l=2, a='': (f'<!-- wp:heading {{"level":{l}' if l != 2 else '<!-- wp:heading' + (' {' if a else '')) + \
    ((',' if l != 2 else '') + f'"anchor":"{a}"' if a else '') + ('} -->' if l != 2 or a else ' -->') + \
    f'\n<h{l}' + (f' id="{a}"' if a else '') + f'>{t}</h{l}>\n<!-- /wp:heading -->'
P = lambda t, c='': (f'<!-- wp:paragraph {{"className":"{c}"}} -->\n<p class="{c}">' if c else '<!-- wp:paragraph -->\n<p>') + t + '</p>\n<!-- /wp:paragraph -->'
R = lambda t: f'<!-- wp:html -->\n{t}\n<!-- /wp:html -->'

def table(head, rows):
    b = ''.join('<tr>' + ''.join(f'<td data-l="{l}">{c}</td>' for l, c in zip([h[1] for h in head], r)) + '</tr>' for r in rows)
    return '<div class="pvt"><table><thead><tr>' + ''.join(f'<th scope="col">{h[0]}</th>' for h in head) + f'</tr></thead><tbody>{b}</tbody></table></div>'

mp = re.search(r'<div class="map r">.*?</a></div>', src, re.S).group(0).replace('class="map r"', 'class="map"')
mp = re.sub(r'<svg .*?</svg>', lambda m: m.group(0).replace('\n', ''), mp, flags=re.S)
wm = re.search(r'const WM=(\[.*?\n\]);', src, re.S).group(1)
wm = json.dumps(json.loads(wm), separators=(',', ':'))
x, y, m = d['expect'], d['anchorage_guide'], d['matarbari']

CSS = '''<style>
.pvt{font:16px/1.6 Arial,Helvetica,sans-serif;color:#14181f;margin:0 0 28px}.pvt *{box-sizing:border-box}
.pvt table{width:100%;border-collapse:collapse;font-size:15px;background:none}.pvt th{text-align:left;color:#5b6270;font-weight:700;padding:8px 16px 8px 0;border:0;border-bottom:2px solid #1f2a44;vertical-align:bottom}.pvt td{padding:10px 16px 10px 0;border:0;border-bottom:1px solid #dcdfe6;vertical-align:top;font-variant-numeric:tabular-nums}.pvt td small{display:block;color:#5b6270;font-size:13px;font-weight:400}
@media(min-width:701px){.pvt table{table-layout:fixed}.pvt td:not(:first-child){font-size:18px;font-weight:700}}
@media(max-width:700px){.pvt thead{display:none}.pvt tr{display:block;padding:12px 0;border-bottom:1px solid #dcdfe6}.pvt td{display:grid;grid-template-columns:7.5em minmax(0,1fr);border:0;padding:3px 0}.pvt td::before{content:attr(data-l);color:#5b6270;grid-row:1/span 2}.pvt td>*{grid-column:2}}
.content-text h3{font-family:Georgia,serif;color:#1f2a44;font-size:22px;margin:40px 0 10px}.content-text h2+h3{margin-top:0}.pvt .pick label{color:#14181f;font-weight:700}
.content-text p.pvt-note{font-size:15px;color:#5b6270}
.pvt .map{position:relative;max-width:820px;background:#1f2a44;border-radius:6px;overflow:hidden;font-size:16px;line-height:20px}.pvt .map svg{display:block;width:100%;height:auto}.pvt .land{fill:#dde1e9}.pvt .riv{fill:none;stroke:#1f2a44;stroke-width:3.5;stroke-linejoin:round}.pvt .km{fill:none;stroke:#b9c3d6;stroke-width:2}.pvt .map a,.pvt .map span{position:absolute;white-space:nowrap}.pvt .map a{color:#fff;font-weight:700;text-decoration:none;padding:0 18px;transform:translateY(-50%)}.pvt .map a:hover{text-decoration:underline}.pvt .map a.l{transform:translate(-100%,-50%);margin-left:7px;text-shadow:0 0 3px #1f2a44,0 0 4px #1f2a44,0 0 6px #1f2a44}.pvt .map a.r{color:#1f2a44;margin-left:-7px}.pvt .map a::before{content:"";position:absolute;top:50%;width:10px;height:10px;margin-top:-5px;border:2px solid #1f2a44;border-radius:50%;background:#e0ae4e}.pvt .map a.l::before{right:0}.pvt .map a.r::before{left:0}.pvt .map a.o::before{background:#1f2a44;border-color:#e0ae4e}.pvt .map .sea{left:33%;top:80%;color:#b9c3d6;font:italic 18px Georgia,serif}.pvt .map .kml{bottom:14px;font-size:13px;color:#b9c3d6}@media(max-width:600px){.pvt .map{font-size:14px;line-height:18px}.pvt .map .sea{font-size:15px}.pvt .map .kml{bottom:3px}}
.pvt .pick{display:flex;align-items:center;gap:12px;margin:0 0 16px;font-weight:700}.pvt select{flex:0 1 300px;font:16px Arial,sans-serif;height:46px;padding:0 10px;border:1px solid #8b93a3;border-radius:3px;background:#fff;color:#14181f}
.pvt .bars{max-width:820px}.pvt .hb{display:grid;grid-template-columns:48px minmax(0,1fr) 48px;gap:10px;align-items:center;margin-top:8px;font-size:15px}.pvt .hb i{display:block;height:20px;border-radius:2px;background:#2f7b93}
</style>'''

EMBED = pathlib.Path(__file__).parent.parent.joinpath('embed-example.html').read_text().split('-->\n', 1)[1].strip()

chart = lambda part, title, h: R(f'<iframe class="ascl-widget" src="https://ancientsteamship.github.io/port-tracker/?show={part}" title="{title}" loading="lazy" style="display:block;width:100%;height:{h}px;border:0;margin:40px 0 28px"></iframe>')

WAITS = f'''<div class="pvt"><div class="pick"><label for="pvt-wc" style="margin:0">Cargo</label><select id="pvt-wc"></select></div><div class="bars" id="pvt-wb" role="group" aria-label="Share of ships that waited more than 10 days, by month of arrival"></div><p id="pvt-wn" role="status" class="pvt-note" style="margin-top:14px"></p></div>
<script>
(function(){{
var W={wm},M='Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec'.split(' '),g=function(i){{return document.getElementById('pvt-'+i)}},s=g('wc');
s.innerHTML=W.map(function(w,i){{return '<option value="'+i+'">'+w[0]+'</option>'}}).join('');
function draw(){{var w=W[s.value],t=0;g('wb').innerHTML=w[2].map(function(a,i){{var p=a[0]/a[1]*100;t+=a[1];return '<div class="hb"><span>'+M[i]+'</span><div><i style="width:'+p*2+'%"></i></div><span>'+(p?Math.max(1,Math.round(p)):0)+'%</span></div>'}}).join('');g('wn').textContent=w[1]+'Based on '+t.toLocaleString('en-GB')+' ships.'}}
s.addEventListener('change',draw);draw();
}})();
</script>'''

# Berth limits, from the port authority's Berthing and Operational Information (Port Book 2025)
def limits(rows):
    return table([('Berth', 'Berth'), ('Maximum length', 'Length'), ('Maximum draught', 'Draught')],
        [(f'<b>{a}</b>' + (f'<small>{n}</small>' if n else ''), f'<span>{l}</span>' + (f'<small>{ln}</small>' if ln else ''), f'<span>{t}</span>' + (f'<small>{tn}</small>' if tn else '')) for a, n, l, ln, t, tn in rows])
FIT_CTG = limits([
 ('Jetties 2 to 8', 'Steel scrap, steel and general cargo', '190 m', 'over 170 m, the ship must make 12 knots', '8.55 m', ''),
 ('Jetties 9 to 13', 'Mainly containers, some steel and general cargo', '190 m', '', '9.5 m', ''),
 ('Container terminals', 'CCT, and NCT berths 2 to 4', '190 m', '', '10 m', '9.5 m if longer than 186 m'),
 ('NCT berth 5', 'Containers', '177 m', '', '10 m', ''),
 ('Patenga Container Terminal', 'PCT', '200 m', '', '10 m', ''),
 ('Karnaphuli Dry Dock, jetty 2', 'Steel scrap', '190 m', '', '9.5 m', '9 m if longer than 186 m'),
 ('Oil jetties', 'Dolphin jetties 3 to 8', '160 to 190 m', 'depends on the jetty', '9 to 10 m', 'depends on the jetty and length'),
 ('Grain silo and KAFCO jetties', 'Grain and fertiliser', '190 m', '', '9.5 m', '9 m if longer than 186 m'),
 ('Cement clinker jetty', '', '170 m', '', '9.14 m', '8.6 m if longer than 161 m'),
 ('TSP jetty', 'Fertiliser', '175.25 m', '', '8.25 m', '7.9 m if longer than 143.4 m'),
])
FIT_MTB = limits([
 ('Coal jetty', '', '230 m', '', '12.5 m', ''),
 ('Oil jetty', '', '150 m', '', '10 m', ''),
 ('Temporary jetty', '', '150 m', '', '6 m', ''),
])
UL = lambda items: '\n\n'.join(map(P, items))
FOLD = lambda title, body, open_=False: (f'<!-- wp:details {{"showContent":true,"className":"pvt-fold"}} -->\n<details class="wp-block-details pvt-fold" open>' if open_ else '<!-- wp:details {"className":"pvt-fold"} -->\n<details class="wp-block-details pvt-fold">') + f'<summary>{title}</summary>' + body + '</details>\n<!-- /wp:details -->'
SRC = '<a href="https://cpa.gov.bd/pages/static-pages/6922db68933eb65569e09fa2">Berthing and Operational Information</a>, 2025, on the port authority’s website.'
CONFIRM = 'Owners and masters should confirm with the port authority or with our office before committing a ship.'
FIT_C = [
 H('Berth limits: length and draught', 3, 'limits'),
 P('Most main berths take ships up to 190 m long. The most any of them takes is 200 m in length and 10 m in draught. Choose a heading for the details.'),
 R('<style>.pvt-fold{border-top:1px solid #dcdfe6;margin:0}.pvt-fold+:not(.pvt-fold){border-top:1px solid #dcdfe6;padding-top:16px}.pvt-fold summary{display:list-item;cursor:pointer;padding:14px 0;font:400 20px/1.35 Georgia,serif;color:#1f2a44}.pvt-fold summary:focus-visible{outline:3px solid #b58e43;outline-offset:2px}.pvt-fold>:last-child{margin-bottom:22px}</style>'),
 FOLD('Limits at each berth', R(FIT_CTG)),
 FOLD('Port rules', UL(['<strong>Notice:</strong> the port needs the ship’s expected arrival at least 5 days ahead, sent by the local agent.',
  '<strong>Pilots:</strong> a pilot is compulsory inside the port limits.',
  '<strong>At night:</strong> ships up to 175 m long and 9 m draught can berth and sail at most jetties. Tankers, ships with the bridge at the bow, and ships whose deck containers block the view ahead are not handled at night.',
  '<strong>Mast height:</strong> up to 61 m above the water, because of an overhead cable.',
  '<strong>Car carriers and ro-ro:</strong> up to 15 m from the waterline to the top cargo deck. Ships over 165 m and up to 170 m need fair weather and special arrangements, such as extra tugs.'])),
 FOLD('Anchorages', UL(['<strong>A (Alpha):</strong> ships of more than 10 m draught.',
  '<strong>B (Bravo):</strong> ships of less than 10 m draught due to enter the harbour within 24 hours.',
  '<strong>C (Charlie):</strong> ships unloading into lighters, and other ships.'])),
 P(f'Source: Chittagong Port Authority, {SRC} Cargo types are from the port’s berthing lists for 2026. Limits change, and the draught allowed on the day can be lower. {CONFIRM}', 'pvt-note'),
]
FIT_M = [
 H('Berth limits: length and draught', 3, 'matarbari-limits'),
 R(FIT_MTB),
 P(f'Source: Chittagong Port Authority, {SRC} Limits change. {CONFIRM}', 'pvt-note'),
]

ships = sum(a[1] for a in m['months']); wait = sum(a[2] for a in m['months']) / ships
jetty = table([('Cargo', 'Cargo'), ('Usual wait for a berth', 'Wait'), ('9 in 10 berth within', '9 in 10'), ('Usual time alongside', 'Alongside'), ('Usual discharge a day', 'Discharge')],
    [(f'<b>{E(r[0])}</b><small>{num(r[1])} calls</small>', f'<span>{days(r[2])}</span>', f'<span>{days(r[3])}</span>', f'<span>{days(r[4])}</span><small>mostly {r[5]}</small>', f'<span>{num(r[6])} t</span>' if r[6] else '<span>Not published</span>') for r in x['rows']])
anch = table([('Cargo', 'Cargo'), ('Usual time at anchorage', 'Usual'), ('8 in 10 ships take', '8 in 10'), ('Usual cargo on arrival', 'Cargo in')],
    [(f'<b>{E(r[0])}</b><small>{num(r[1])} ships</small>', f'<span>{days(r[2])}</span>', f'<span>{r[3]} days</span>', f'<span>{num(r[4])} t</span>') for r in y['rows']])

out = [
 P('Find your ship in the latest port lists, and see what to expect when you call at Chittagong, Matarbari or Mongla.', 'lead'),
 R(EMBED),
 H('What to expect at each port'),
 P('A guide for planning a call. These figures cover every ship at each port, whoever the agent is. Choose a name on the map to go to its section.'),
 R(CSS + '\n<div class="pvt">' + mp + '</div>'),
 P('Simplified map, not for navigation. Coastline from the public GSHHG data set.', 'pvt-note'),
 H('Chittagong', 2, 'chittagong'),
 H('Ships that berth at the jetties', 3),
 P(f'Based on calls at the main jetties, {x["period"]}. “Usual” is the middle value.'),
 R(jetty),
 P('Since 2018, the usual wait for scrap ships has ranged from 4 days (2023, 2024 and 2026) to 11 days (2021).'),
 H('Ships that unload at the anchorage', 3),
 P(f'For big ships that unload into lighters and never berth, {y["period"]}. Time runs from arrival to the last day listed, so it includes any waiting.'),
 R(anch),
 H('Waits for a jetty, by month of arrival', 3),
 P('Share of ships that waited more than 10 days for a jetty, 2018 to 2026. Waits varied a lot from year to year.'),
 R(WAITS),
 P('Car carriers never waited more than 10 days, and project cargo ships rarely did. Cement materials, such as clinker, are left out because most of those ships unload at the anchorage.', 'pvt-note'),
 chart('queue', 'Chart of the Chittagong berth queue', 380),
 *FIT_C,
 H('Matarbari', 2, 'matarbari'),
 P(f'Bangladesh’s first deep-sea port. In 2026, coal ships waited about {wait:.0f} days on average for the jetty and usually stayed {m["stay"]} days alongside. The longest ship to berth was {m["longest"]} metres.'),
 P('Ancient Steamship was agent for the first ship ever to berth at Matarbari, MV Venus Triumph, on 29 December 2020.'),
 chart('matarbari', 'Charts of Kutubdia and Matarbari anchorage, and coal jetty waits', 460),
 *FIT_M,
 H('Mongla', 2, 'mongla'),
 P('Bangladesh’s second seaport, on a river in the south-west. We serve it from our Khulna office, with the same agency, clearing and transport services as at Chittagong. The port publishes less detail than Chittagong, so please ask us for a berthing outlook.'),
 chart('mongla', 'Chart of ships at Mongla', 380),
 R('<div class="ascl-cta"><h2>Planning a call?</h2><p style="text-align:center;margin-left:auto;margin-right:auto">For a berthing outlook, a cost estimate or the latest on your ship, ask the people on the ground: info@asclbd.com or +880 2333 317371–4.</p><a class="ascl-btn" href="https://ancientsteamship.com/contact-us/">Contact us</a><a class="ascl-btn ghost" style="padding:11px 24px" href="https://ancientsteamship.com/our-services/">See our services</a></div>'),
 H('About these figures'),
 P('They come from the daily lists published by the <a href="https://cpa.gov.bd">Chittagong Port Authority</a> and <a href="https://mpa.gov.bd">Mongla Port Authority</a>, read automatically, with some details from our own office. The ports publish on most working days, so there are gaps, and this is not live tracking.', 'pvt-note'),
 P('The lists contain typing errors, and leaving dates are the port’s plan rather than confirmed sailings. Vehicles are sometimes declared in tonnes. We take care over this page but accept no liability for it, so please confirm with our office before relying on any figure. If you would rather your ship was not shown, tell us and we will remove it.', 'pvt-note'),
]
pathlib.Path(__file__).with_name('tracker-page.html').write_text('\n\n'.join(out) + '\n', encoding='utf-8')
print(ships, wait)
for n, part in (('fit-section', FIT_C), ('fit-matarbari', FIT_M)):
    pathlib.Path(__file__).with_name(f'{n}.html').write_text('\n\n'.join(part) + '\n', encoding='utf-8')
