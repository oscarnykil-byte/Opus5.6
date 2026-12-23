// Sidan runt ön: tid, paneler, krafter, ljud och sparning.
{
  const $ = id => document.getElementById(id), KEY = 'skvallerholmen-1', RATE = 4;   // 4 öminuter per sekund i 1×
  const AWAY = 12, MAXAWAY = 14 * 1440;                                              // borta: ett dygn på ön per två timmar
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let S, speed = 1, frac = 0, last = 0, tab = 'tidning', sel = null, rumor = null, issue = null, reveal = false, away = '', sure = false, skip = 0, busy = '', html = '';

  const ICON = {
    flaska: '<path d="M10 2h4v5l2 3v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10l2-3z" fill="#3f8f5b"/><path d="M10 12h4v7h-4z" fill="#fff"/>',
    dimma: '<g stroke="#5d7f8a" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M3 7h12M7 12h14M3 17h13"/></g>',
    fyr: '<path d="M9 9h6l2 13H7z" fill="#c8412f"/><path d="M8.300 13.500h7.400l.6 4H7.700z" fill="#dfe6e3"/><path d="M9 4h6v5H9z" fill="#1a2225"/><path d="M8 6 1 3v7zM16 6l7-3v7z" fill="#e5a80f"/>',
    storm: '<path d="M6 13a4 4 0 0 1 .5-8A6 6 0 0 1 18 6a3.600 3.600 0 0 1 0 7z" fill="#5d7f8a"/><path d="m12 11-4 7h4l-1 5 5-8h-4l2-4z" fill="#e5a80f"/>' };
  const POW = [['flaska', 'Flaskpost'], ['dimma', 'Dimma'], ['fyr', 'Fyren'], ['storm', 'Storm']];
  $('pw').innerHTML = POW.map(([k, n]) => `<button id="p-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${n}</button>`).join('');
  $('pre').innerHTML = ['Jag har älskat dig i hemlighet. Möt mig vid fyren.', 'Guldet ligger begravt tre steg norr om eken.', 'Lita aldrig på den som bakar.', 'Det finns 12 av oss. Vi kommer i natt.'].map(t => `<button type="button">${t}</button>`).join('');

  const pad = n => String(Math.floor(n)).padStart(2, '0'), clock = t => pad(Sim.hour(t)) + ':' + pad(t % 60);
  const when = t => t < 0 ? 'för länge sedan' : `dag ${Sim.day(t)}, kl. ${clock(t)}`;
  const who = id => id === 'du' ? 'Du' : id === 'tidning' ? 'Holmbladet' : Sim.nm(id);
  const WEEK = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];

  // ---------- sparning och frånvaro ----------
  const pack = () => ({ at: Date.now(), S, speed, tab });
  const state = () => ({ ...pack(), sel, draft: $('ci').value });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch {} };
  function run(n) { for (let i = 0; i < n; i++) Sim.step(); frac = 0; }
  function catchUp(ms) {
    const n = Math.min(MAXAWAY, Math.floor(ms / 60000 * AWAY)); if (n < 60) return;
    const from = Sim.day(), papers = S.papers.length ? S.papers.at(-1).day : 0; run(n);
    const d = Sim.day() - from, p = S.papers.filter(x => x.day > papers).length;
    away = `Medan du var borta gick ${d ? d + (d > 1 ? ' dygn' : ' dygn') : Math.round(n / 60) + ' timmar'} på ön${p ? ` och ${p === 1 ? 'ett nummer' : p + ' nummer'} av tidningen kom ut` : ''}.`; tab = 'tidning'; issue = null;
  }
  function fresh() { // Leta upp en ö där det redan hunnit hända något
    for (let i = 0; i < 12; i++) { S = Sim.create(); run(1440 * 2 + 150); const p = S.papers.at(-1); if (p.items.length > 2 && p.items.some(a => !a.ok)) break; }
    away = ''; issue = sel = rumor = null; }   // börja mitt i handlingen, dag 3 kl. 07:30

  // ---------- paneler ----------
  function paper() {
    const list = S.papers, i = issue === null ? list.length - 1 : list.findIndex(p => p.day === issue), p = list[i < 0 ? list.length - 1 : i];
    if (!p) return '<p>Första numret kommer i morgon bitti.</p>';
    const t = a => reveal ? `<p class="truth${a.ok ? ' ok' : ''}">${a.ok ? (/^Det sägs att/.test(a.truth) ? 'Så sa du faktiskt.' : 'Det stämmer.') : /^Det sägs att/.test(a.truth) ? 'Du sa: ' + esc(a.truth.slice(13)) + '.' : 'Egentligen: ' + esc(a.truth) + '.'}</p>` : '';
    const at = list.indexOf(p);
    return `${away ? `<p class="truth">${away}</p>` : ''}<div class="mast"><b>Holmbladet</b><small>Dag ${p.day}, ${WEEK[(p.day - 1) % 7]}. Redaktör: Vera.</small></div>
      <div class="nav"><button class="b" id="prev" aria-label="Föregående nummer" ${at < 1 ? 'disabled' : ''}>‹</button><button class="b ${reveal ? 'on' : ''}" id="rev" aria-pressed="${reveal}">Vad hände egentligen?</button><button class="b" id="next" aria-label="Nästa nummer" ${at > list.length - 2 ? 'disabled' : ''}>›</button></div>
      ${p.items.length ? p.items.map((a, i) => `<article><h2>${esc(a.h)}</h2><p>${esc(a.body)}</p>${a.long ? `<div class="long">${esc(a.long)}</div>` : !i && Voice.on ? `<button class="b" id="rep" ${busy ? 'disabled' : ''}>${busy === 'rep' ? 'Vera skriver …' : 'Be Vera skriva hela reportaget'}</button>` : ''}${t(a)}</article>`).join('') : '<article><h2>Inget hände</h2><p>Redaktionen beklagar. Vi hoppas på bättre i morgon.</p></article>'}
      ${p.fix ? `<article><h3>Rättelse</h3><p>Vi skrev tidigare: ”${esc(p.fix.old)}”. Rätt ska vara: ”${esc(p.fix.h)}”.</p>${t(p.fix)}</article>` : ''}
      <h3>Vädret</h3><p>${esc(p.sky)}</p><h3>Insändare</h3><p>${esc(p.letter)}</p>`;
  }
  function rumors() {
    if (rumor !== null) {
      const f = Sim.byId(rumor); if (!f) { rumor = null; return rumors(); }
      return `<button class="b" id="back">‹ Alla rykten</button><h3>${f.k === 'sagt' ? 'Det här berättade du' : 'Det här hände'}</h3><h2>${esc(f.k === 'sagt' ? cap(f.v.tx) : Sim.say(f.k, f.v))}</h2><p class="sm">${when(f.t)}${f.k === 'fyrljus' ? '. Det var du.' : ''}</p>
        <h3>Så gick det vidare</h3>${f.log.length ? `<ol class="chain">${f.log.map(l => `<li class="${l.ch ? 'ch' : ''}"><small>${l.a ? esc(who(l.a)) + (l.b ? ' till ' + esc(who(l.b)) : ' till hela ön') : esc(who(l.b))}, ${when(l.t)}${l.ch ? `. <em>${cap(l.ch)}</em>` : ''}</small>${esc(l.tx)}</li>`).join('')}</ol>` : '<p>Ingen har berättat det vidare än.</p>'}
        <h3>Vad de tror nu</h3>${Sim.IDS.map(id => { const k = S.p[id].know[f.id]; return `<div class="know"><small>${Sim.nm(id)}</small>${k ? esc(Sim.say(f.k, k.v)) : 'Vet ingenting'}</div>`; }).join('')}`;
    }
    const list = S.facts.filter(f => f.log.length).sort((a, b) => b.log.at(-1).t - a.log.at(-1).t).slice(0, 24);
    return `<h2>Vad som viskas</h2><p class="sm">Välj ett rykte för att se var det började och vem som ändrade det.</p>${list.map(f => {
      const n = f.log.filter(l => l.ch).length; return `<button class="rum" data-r="${f.id}"><b>${esc(f.log.at(-1).tx)}</b><span class="sm">Berättat ${f.n || 1} ${(f.n || 1) === 1 ? 'gång' : 'gånger'}, ${n ? `ändrat ${n} ${n === 1 ? 'gång' : 'gånger'}` : 'oförändrat hittills'}</span></button>`; }).join('') || '<p>Det är tyst på ön.</p>'}`;
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const feel = r => r < -50 ? 'avskyr' : r < -18 ? 'misstror' : r < 15 ? 'neutral' : r < 45 ? 'gillar' : r < 75 ? 'vän' : 'nära vän';
  const moodW = m => m < -35 ? 'På uruselt humör' : m < -10 ? 'Lite sur' : m < 15 ? 'Lugn' : m < 40 ? 'Glad' : 'Strålande glad';
  const doing = id => { const p = S.p[id]; return p.talk > S.t ? 'pratar med ' + (p.with ? Sim.nm(p.with) : 'dig') : (p.path.length && p.act.id !== 'vandrar' ? p.act.id === 'sover' ? 'går hem för att sova' : 'är på väg ' + ({ hav: 'ut med båten', skog: 'till skogen', torg: 'till torget', strand: 'till stranden', brygga: 'till bryggan', fyr: 'till fyren', bageri: 'till bageriet', handel: 'till handelsboden', redaktion: 'till redaktionen', sjobod: 'till sjöboden' })[p.act.place] : Sim.ACT[p.act.id]); };
  const trustW = t => t < 12 ? 'Litar inte på dig' : t < 35 ? 'Avvaktande mot dig' : t < 60 ? 'Börjar gilla dig' : 'Anförtror sig åt dig';
  function web() {
    const at = Object.fromEntries(Sim.IDS.map((id, i) => { const a = i / 5 * Math.PI * 2 - Math.PI / 2; return [id, [180 + Math.cos(a) * 118, 118 + Math.sin(a) * 84]]; })), L = [];
    Sim.IDS.forEach((a, i) => Sim.IDS.slice(i + 1).forEach(b => { const r = Math.round((S.p[a].rel[b] + S.p[b].rel[a]) / 10) * 5; if (Math.abs(r) >= 10) L.push(`<line x1="${at[a][0]}" y1="${at[a][1]}" x2="${at[b][0]}" y2="${at[b][1]}" stroke="${r < 0 ? '#a93424' : '#2f8f86'}" stroke-width="${1.5 + Math.abs(r) / 11}" stroke-linecap="round"/>`); }));
    return `<svg id="web" viewBox="0 0 360 240" role="img" aria-label="Relationerna mellan de fem invånarna">${L.join('')}${Sim.IDS.map(id => `<circle cx="${at[id][0]}" cy="${at[id][1]}" r="13" fill="${Render.LOOK[id].coat}" stroke="#f3f5f2" stroke-width="4"/><text x="${at[id][0]}" y="${at[id][1] + (at[id][1] < 60 ? -19 : 31)}">${Sim.nm(id)}</text>`).join('')}</svg>`;
  }
  function folk() {
    if (sel) {
      const p = S.p[sel], q = Sim.PEOPLE[sel], n = q.name;
      const ks = Object.values(p.know).map(k => ({ k, f: Sim.byId(k.f) })).filter(x => x.f && !(x.f.k === 'hemlig' && x.k.v.a === sel)).sort((a, b) => b.k.t - a.k.t).slice(0, 10);
      const sec = q.secret ? `${n} ${q.secret}.` : (Sim.byId(1) ? `${n} somnade på sitt pass den natt båten gick på grund. Fyren var släckt.` : '');
      return `<button class="b" id="back">‹ Alla invånare</button><div class="who" style="border:0"><canvas data-w="${sel}" width="156" height="186"></canvas><span><b>${n}, ${q.job}</b>${moodW(p.mood)}, ${doing(sel)}. ${trustW(Sim.guest.trust(sel))}.</span></div>
        ${(p.chat || []).length ? `<div class="chat">${p.chat.slice(-6).map(m => `<div class="${m.by}">${esc(m.tx)}</div>`).join('')}${busy === sel ? '<div>…</div>' : ''}</div>` : ''}
        <h3>Hemlighet</h3><p>${esc(sec)}</p><h3>Vad ${n} tycker om de andra</h3>${Object.entries(p.rel).map(([o, r]) => `<div class="rel"><span>${Sim.nm(o)}</span><span class="bar"><i style="left:${r < 0 ? 50 + r / 2 : 50}%;width:${Math.abs(r / 2)}%;background:${r < 0 ? 'var(--red)' : '#2f8f86'}"></i></span><span>${feel(r)}</span></div>`).join('')}
        <h3>Vad ${n} tror</h3>${ks.map(({ k, f }) => `<div class="know">${esc(Sim.say(f.k, k.v))}<small>${k.src ? 'Hörde det av ' + (k.src === 'du' ? 'dig' : who(k.src)) : k.c === 1 ? 'Var med' : 'Egen slutsats'}. ${f.k === 'sagt' ? (Sim.same(k.v, f.v) ? 'Så sa du.' : 'Så sa du inte.') : Sim.same(k.v, f.v) ? 'Det stämmer.' : 'Det stämmer inte.'}</small></div>`).join('')}`;
    }
    return `<h2>Vem står på vems sida?</h2>${web()}<p class="sm">Grönt är vänskap, rött är agg. Välj någon för att prata, här eller direkt på ön.</p>${Sim.IDS.map(id => `<button class="who" data-p="${id}"><canvas data-w="${id}" width="156" height="186"></canvas><span><b>${Sim.nm(id)}, ${Sim.PEOPLE[id].job}</b><span class="sm">${moodW(S.p[id].mood)}, ${doing(id)}</span></span></button>`).join('')}`;
  }
  function panel(top) {
    const h = { tidning: paper, rykten: rumors, folk }[tab]();
    for (const t of ['tidning', 'rykten', 'folk']) $('t-' + t).setAttribute('aria-selected', t === tab);
    const full = h + (tab === 'tidning' ? `<h3>Ön</h3><p class="sm">Ön lever vidare när du är borta: ungefär ett dygn på två timmar, högst två veckor. Den sparas bara i den här webbläsaren.</p><button class="b" id="new">${sure ? 'Säker? Den här ön försvinner' : 'Börja om på en ny ö'}</button>` : '');
    if (full !== html) {
      const f = document.activeElement?.id, d = document.activeElement?.dataset, key = f ? '#' + f : d?.p ? `[data-p=${d.p}]` : d?.r ? `[data-r="${d.r}"]` : null, had = $('panel').contains(document.activeElement);
      $('panel').innerHTML = html = full; if (had && key) $('panel').querySelector(key)?.focus({ preventScroll: true });
      $('panel').querySelectorAll('canvas').forEach(c => Render.person(c.getContext('2d'), c.dataset.w, 78, 174, 128, { mood: S.p[c.dataset.w].mood }));
    }
    if (top) $('panel').scrollTop = 0;
    const on = tab === 'folk' && sel; $('talk').hidden = !on;
    if (on) {
      const zz = Sim.sleeping(S.p[sel]), n = Sim.nm(sel); $('cf').hidden = !Voice.on; $('ci').placeholder = zz ? n + ' sover' : `Säg något till ${n}`;
      const a = Voice.ASKS.map((q, i) => `<button type="button" data-q="${i}" ${zz || busy ? 'disabled' : ''}>${q}</button>`).join(''); if ($('asks').innerHTML !== a) $('asks').innerHTML = a;
      $('cb').disabled = zz || !!busy;
    }
  }
  function hud() {
    const h = Sim.hour(); $('clock').innerHTML = `<b>${clock(S.t)}</b>Dag ${Sim.day()}, ${WEEK[(Sim.day() - 1) % 7]}`;
    for (const [k] of POW) { const b = $('p-' + k), ok = Sim.ready(k), left = (S.cool[k] || 0) - S.t; b.disabled = !ok; b.title = ok ? '' : left > 0 ? `Går att använda igen om ${Math.ceil(left / 60)} timmar på ön` : k === 'fyr' ? 'Fyren går att tända mellan kl. 19 och 05' : 'En flaska är redan på väg'; }
    document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', !skip && +b.dataset.s === speed));
    const n = S.news; $('news').textContent = n && S.t - n.t < 240 ? n.text : '';
  }

  // ---------- ljud ----------
  let ac, sea, bell = 0;
  function sound() {
    if (ac) { const on = ac.state === 'running'; on ? ac.suspend() : ac.resume(); $('snd').setAttribute('aria-pressed', !on); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)(); const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let v = 0;
    for (let i = 0; i < d.length; i++) d[i] = (v = v * .97 + (Math.random() * 2 - 1) * .03) * 5; n.buffer = b; n.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; sea = ac.createGain(); sea.gain.value = .1; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .11; lg.gain.value = .045; l.connect(lg).connect(sea.gain); l.start();
    n.connect(f).connect(sea).connect(ac.destination); n.start(); $('snd').setAttribute('aria-pressed', true);
  }
  function ping(fr, len = 1.6, vol = .07, type = 'sine') { if (ac?.state !== 'running') return; const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.value = fr; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .02); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + len); }
  const VOICE = { torsten: 131, maj: 262, ingrid: 220, vera: 330, elis: 196 }; let spoke = new Set();
  function noises() {
    if (ac?.state !== 'running') return; sea.gain.setTargetAtTime(S.storm > S.t ? .3 : .1, ac.currentTime, 1);
    if (S.papers.length !== bell) { if (bell) { ping(784); ping(1175, 2.2, .04); } bell = S.papers.length; }
    if (S.fog > S.t && Math.random() < .012) ping(92, 2.6, .12, 'triangle');
    const now = new Set(S.say.filter(s => s.from <= S.t).map(s => s.w + s.from)); for (const k of now) if (!spoke.has(k)) { const w = k.replace(/\d+/, ''); [0, 110, 230].forEach((d, i) => setTimeout(() => ping(VOICE[w] * [1, 1.19, .94][i], .22, .045, 'triangle'), d)); } spoke = now;
  }

  // ---------- samtal ----------
  async function talk(tx, q) {
    const id = sel, p = S.p[id], isle = S; if (busy || !id || !Sim.guest.hold(id, 45)) return;
    const say = (by, t) => { p.chat = [...(p.chat || []), { by, tx: t }].slice(-14); };
    if (!speed) speed = 1;
    const end = () => { if (tab === 'folk' && sel === id) $('panel').querySelector('.chat')?.lastElementChild.scrollIntoView({ block: 'nearest' }); };
    say('me', tx); busy = id; panel(); end();
    const r = await Voice.reply(id, tx, q);
    busy = ''; if (S !== isle) return panel();               // ön byttes ut medan vi väntade
    say('them', r.svar); if (Sim.guest.hold(id, 25)) Sim.guest.speak(id, r.svar.length > 90 ? r.svar.slice(0, r.svar.lastIndexOf(' ', 88)) + ' …' : r.svar);
    Sim.guest.warm(id, r.ton);
    if (r.skyldig && Sim.guest.blame(id, r.skyldig, r.tro)) say('sys', `${Sim.nm(id)} tror nu att det var ${Sim.gen(Sim.nm(r.skyldig))} fel att båten gick på grund.`);
    else if (r.rykte && Sim.guest.hear(id, { ...r.rykte, c: r.tro })) say('sys', `${Sim.nm(id)} tror på det. Följ det under Rykten.`);
    if (r.fel) say('sys', r.fel);
    save(); panel(); end();
  }
  async function report() {
    const p = issue === null ? S.papers.at(-1) : S.papers.find(x => x.day === issue), a = p?.items[0]; if (!a || busy) return;
    busy = 'rep'; panel(); const r = await Voice.report(a, p.day); busy = ''; if (r) a.long = r; else a.body += ' (Vera hann inte skriva mer. Försök igen om en stund.)'; save(); panel();
  }
  $('asks').onclick = e => { const b = e.target.closest('button'); if (b) talk(b.textContent, +b.dataset.q); };
  $('cf').onsubmit = e => { e.preventDefault(); const t = $('ci').value.trim(); if (!t || busy || Sim.sleeping(S.p[sel])) return; $('ci').value = ''; talk(t, -1); };

  // ---------- händelser ----------
  const show = t => { tab = t; sure = false; panel(true); };
  for (const t of ['tidning', 'rykten', 'folk']) $('t-' + t).onclick = () => { if (tab === t) { rumor = sel = null; } show(t); };
  $('panel').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const list = S.papers.map(p => p.day), at = issue === null ? list.length - 1 : list.indexOf(issue);
    if (b.id === 'prev') issue = list[at - 1]; else if (b.id === 'next') issue = at + 1 >= list.length - 1 ? null : list[at + 1];
    else if (b.id === 'rev') { reveal = !reveal; return panel(); }
    else if (b.id === 'rep') return report();
    else if (b.id === 'back') rumor = sel = null;
    else if (b.id === 'new') { if (!sure) { sure = true; return panel(); } fresh(); sure = false; save(); hud(); }
    else if (b.dataset.r) rumor = +b.dataset.r; else if (b.dataset.p) sel = b.dataset.p;
    panel(true);
  };
  $('news').onclick = () => { if (S.news) { rumor = S.news.f; show('rykten'); } };
  $('cv').onclick = e => { const r = $('cv').getBoundingClientRect(), id = Render.pick(e.clientX - r.left, e.clientY - r.top); if (id) { sel = id; show('folk'); } else if (sel) { sel = null; panel(); } };
  $('sp').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) { speed = +b.dataset.s; skip = 0; } else if (b.id === 'morn') { const m = S.t % 1440; skip = S.t + (m < 335 ? 335 - m : 1775 - m); issue = null; away = ''; show('tidning'); } else sound(); hud(); };
  const does = (k, a) => { if (Sim.use(k, a)) { if (!speed) speed = 1; ping({ flaska: 520, dimma: 92, fyr: 660, storm: 65 }[k], 2, .1, 'triangle'); save(); } hud(); panel(); };
  for (const [k] of POW) $('p-' + k).onclick = () => k === 'flaska' ? $('dlg').showModal() : does(k);
  $('pre').onclick = e => { if (e.target.closest('button')) { $('ft').value = e.target.textContent; $('ft').focus(); } };
  $('dx').onclick = () => $('dlg').close();
  $('ff').onsubmit = e => { e.preventDefault(); const t = $('ft').value.trim(); if (!t) return $('ft').focus(); does('flaska', t); $('ft').value = ''; $('dlg').close(); };
  addEventListener('keydown', e => { if (e.key === ' ' && !/INPUT|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); speed = speed ? 0 : 1; hud(); } });
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  let seen = Date.now(), slow = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const wall = Date.now(), gap = wall - seen; seen = wall;
    if (gap > 60000 && speed) { catchUp(gap); hud(); panel(true); }
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (skip) { const n = Math.min(14, skip - S.t); run(n); if (S.t >= skip) { skip = 0; hud(); panel(true); } }
    else { frac += dt * speed * RATE; const n = Math.floor(frac); const f = frac - n; run(n); frac = f; }
    Render.draw(S, frac, now, tab === 'folk' ? sel : null);
    if (now - slow > 400) { slow = now; hud(); panel(); noises(); if (wall % 10000 < 420) save(); }
  }
  function start(d) {
    let o = d?.S ? d : null; if (!o) try { o = JSON.parse(localStorage.getItem(KEY)); } catch {}
    if (o?.S?.v === 1) { S = Sim.load(o.S); speed = o.speed ?? 1; tab = o.tab || tab; sel = o.sel || null; $('ci').value = o.draft || ''; if (speed) catchUp(Date.now() - o.at); } else fresh();
    Render.calm(calm.matches); calm.onchange = () => Render.calm(calm.matches);
    Render.init($('cv')); new ResizeObserver(() => Render.size()).observe($('stage'));
    hud(); panel(true); requestAnimationFrame(t => { last = t; seen = Date.now(); frame(t); });
  }
  window.claude?.hot?.snapshot(state);
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
