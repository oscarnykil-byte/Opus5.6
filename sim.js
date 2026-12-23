// Skvallerholmen: simuleringen. Ren logik utan DOM, så att den kan köras i Node (se test.js).
// Ett FAKTUM är det som verkligen hände. En TRO är vad någon tror hände, och kan ha förvanskats på vägen.
const Sim = (() => {
  const PEOPLE = {
    torsten: { name: 'Torsten', job: 'fiskare', home: 'sjobod', gossip: .45, honest: .35, temper: .75, sleep: [21, 5],
      things: ['åror', 'nät', 'båt'], secret: 'kan inte simma', sval: -1 },
    maj: { name: 'Maj', job: 'bagare', home: 'bageri', gossip: .7, honest: .6, temper: .5, sleep: [21, 4],
      things: ['kavel', 'surdeg', 'kassaskrin'], secret: 'köper rågbrödet färdigt från fastlandet', sval: -9 },
    ingrid: { name: 'Ingrid', job: 'fyrvaktare', home: 'fyr', gossip: .3, honest: .9, temper: .25, sleep: [0, 8],
      things: ['kikare', 'loggbok', 'reservlampa'], secret: null, sval: 0 },
    vera: { name: 'Vera', job: 'redaktör', home: 'redaktion', gossip: .95, honest: .5, temper: .4, sleep: [23, 6],
      things: ['färgband', 'skrivmaskin', 'tryckpress'], secret: 'skriver alla insändare i tidningen själv', sval: -7 },
    elis: { name: 'Elis', job: 'handlare', home: 'handel', gossip: .8, honest: .45, temper: .35, sleep: [22, 7],
      things: ['kaffeburk', 'våg', 'kassaapparat'], secret: 'skriver kärleksbrev till Ingrid som aldrig skickas', sval: 2 },
  };
  const IDS = Object.keys(PEOPLE);

  // Vägnätet. Koordinater i öns eget system, z är höjden över havet.
  const NODES = {
    torg: [0, 0, .5], bageri: [2.4, -1.75, .5], handel: [-3, .3, .5], redaktion: [-1.4, 5.35, .5],
    sjobod: [5, 1.35, .5], fyr: [-3.9, -3.5, 1.5], backe: [-2.2, -2.1, .6], skog: [-5.1, 2.9, .5],
    strand: [3.6, 4.7, .28], brygga0: [6.9, -.4, .4], brygga: [9.3, -.4, .4], hav: [9.9, 3.6, 0], stig: [1.6, 3, .5],
  };
  const EDGES = [['torg', 'bageri'], ['torg', 'handel'], ['torg', 'stig'], ['stig', 'redaktion'], ['stig', 'strand'],
    ['stig', 'sjobod'], ['torg', 'backe'], ['backe', 'fyr'], ['handel', 'skog'], ['redaktion', 'skog'],
    ['bageri', 'brygga0'], ['sjobod', 'brygga0'], ['brygga0', 'brygga'], ['brygga', 'hav']];
  const PLACES = { torg: 'på torget', bageri: 'vid bageriet', handel: 'i handelsboden', redaktion: 'vid redaktionen', sjobod: 'vid sjöboden',
    fyr: 'vid fyren', skog: 'i skogen', strand: 'på stranden', brygga: 'på bryggan', hav: 'ute på fiskegrundet' };
  const CARGO = ['kaffe', 'apelsiner', 'en låda böcker', 'ett piano', 'en get'];

  const gen = n => /[sxz]$/i.test(n) ? n : n + 's';
  const nm = id => id ? PEOPLE[id].name : 'Någon';
  const cap = s => s.replace(/^./, c => c.toUpperCase());
  const pick2 = (list, lv) => list[Math.min(lv || 0, list.length - 1)];
  const thing = v => gen(nm(v.b)) + ' ' + pick2(PEOPLE[v.b].things, v.lv);

  // Varje sorts händelse: hur den låter (på nivå lv), hur många nivåer den kan överdrivas,
  // hur saftig den är och hur den påverkar synen på a.
  const KINDS = {
    fisk: { say: v => `${nm(v.a)} drog upp en torsk på ${v.n} kilo`, juice: 3, val: () => 3 },
    brant: { say: v => `${nm(v.a)} brände ${v.n} limpor`, juice: 3, val: () => -3 },
    gral: { say: v => `${nm(v.a)} ${pick2(['var oense med', 'skällde ut', 'hotade', 'slogs med'], v.lv)} ${nm(v.b)} ${PLACES[v.pl]}`, max: 3, juice: 6, val: v => -3 - 3 * v.lv, pl: 1 },
    gava: { say: v => `${nm(v.a)} ${pick2(['gav en present till', 'uppvaktar', 'har friat till'], v.lv)} ${nm(v.b)}`, max: 2, juice: 5, val: () => 4 },
    middag: { say: v => `${nm(v.a)} ${pick2(['åt middag med', 'är kär i', 'är hemligt förlovad med', 'ska gifta sig med'], v.lv)} ${nm(v.b)}`, max: 3, juice: 6, val: () => 1 },
    stold: { say: v => `${nm(v.a)} har tagit ${thing(v)}`, max: 2, juice: 8, val: v => v.a ? -10 - 3 * v.lv : 0 },
    ater: { say: v => `${nm(v.a)} lämnade tillbaka ${thing(v)}`, juice: 5, val: () => 6 },
    natt: { say: v => `${nm(v.a)} ${pick2(['var ute och gick', 'smög omkring', 'grävde efter något', 'grävde ner något'], v.lv)} ${PLACES[v.pl]} mitt i natten`, max: 3, juice: 6, val: v => -2 - 2 * v.lv, pl: 1 },
    fyrljus: { say: v => `${nm(v.a)} tände den släckta fyren`, juice: 8, val: () => -2 },
    storm: { say: v => `stormen tog ${thing(v)}`, max: 2, juice: 6, val: () => 0 },
    hjalp: { say: v => `${nm(v.a)} hjälpte ${nm(v.b)} efter stormen`, juice: 4, val: () => 7 },
    skepp: { say: v => `en skuta lade till med ${CARGO[v.n % CARGO.length]}`, juice: 6, val: () => 0 },
    flaska: { say: v => `${nm(v.a)} hittade en flaskpost: ”${v.tx}”`, juice: 9, val: () => 0 },
    sams: { say: v => `${nm(v.a)} och ${nm(v.b)} har blivit sams`, juice: 5, val: () => 3 },
    hemlig: { say: v => `${nm(v.a)} ${v.tx}`, juice: 10, val: v => v.n },
    sagt: { say: v => `det sägs att ${v.tx}`, juice: 8, val: v => v.n },      // något spelaren har berättat
    grund: { say: v => v.a === 'torsten' ? 'Torsten hade bara sig själv att skylla när båten gick på grund' : `det var ${gen(nm(v.a))} fel att Torstens båt gick på grund`, juice: 7, val: () => -8 },
  };
  const say = (k, v) => cap(KINDS[k].say(v));

  // ---------- slump med sparbart frö ----------
  let S;
  const rnd = () => { S.seed = (S.seed + 0x6D2B79F5) | 0; let t = Math.imul(S.seed ^ S.seed >>> 15, 1 | S.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const chance = p => rnd() < p;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  const hour = (t = S.t) => t / 60 % 24;
  const day = (t = S.t) => Math.floor(t / 1440) + 1;
  const others = (...not) => IDS.filter(i => !not.includes(i));
  const like = (a, b) => S.p[a].rel[b];
  const nudge = (a, b, d) => { if (a !== b && b) S.p[a].rel[b] = clamp(S.p[a].rel[b] + d, -100, 100); };
  const sleeping = p => p.act.id === 'sover' && !p.path.length;
  const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const same = (v, w) => ['a', 'b', 'lv', 'n', 'pl', 'tx'].every(k => (v[k] ?? null) === (w[k] ?? null));

  // ---------- minnen ----------
  function feelings(id, f, v) {
    const out = [];
    let d = KINDS[f.k].val(v);
    if (v.a && v.a !== id) {
      if (f.k === 'grund' && id === 'torsten') d = -42;
      if (f.k === 'stold' && v.b === id) d *= 2.4;
      if (/gral/.test(f.k) && v.b === id) d *= 1.6;
      if (/gava|hjalp|ater/.test(f.k) && v.b === id) d *= 2.5;
      if (d) out.push([v.a, d]);
    }
    if (id === 'elis' && /middag|gava/.test(f.k) && (v.a === 'ingrid' || v.b === 'ingrid')) {
      const rival = v.a === 'ingrid' ? v.b : v.a;
      if (rival !== 'elis') out.push([rival, -10]);
    }
    if (f.k === 'flaska') {
      const bad = /\b(inte|aldrig|varning|akta|ljuger|lögn\w*|tjuv\w*|stal|stjäl\w*|fusk\w*|hat\w*|skyldig|farlig\w*)/i.test(v.tx);
      for (const o of IDS) if (o !== id && new RegExp(PEOPLE[o].name + '|' + PEOPLE[o].job + (o === 'maj' ? '|bakar' : ''), 'i').test(v.tx)) out.push([o, bad ? -14 : 9]);
    }
    return out;
  }
  function believe(id, f, v, c, src, hop) {
    const p = S.p[id], old = p.know[f.id];
    if (old) old.eff.forEach(([w, d]) => nudge(id, w, -d));   // ändrar sig: ta tillbaka den gamla känslan
    const eff = feelings(id, f, v).map(([w, d]) => [w, d * clamp(c + .15, .2, 1)]);
    eff.forEach(([w, d]) => nudge(id, w, d));
    p.know[f.id] = { f: f.id, v: { ...v }, c, src, hop, t: S.t, eff, told: old ? old.told : [] };
  }
  function fact(k, v, { witness = true, knows = [v.a, v.b], loud = 3.4, at } = {}) {
    const f = { id: S.next++, k, v: { lv: 0, ...v }, t: S.t, log: [] };
    S.facts.push(f);
    for (const id of knows) if (id) believe(id, f, f.v, 1, null, 0);
    if (witness) for (const id of IDS) {
      const p = S.p[id]; if (knows.includes(id) || sleeping(p)) continue;
      if (near(p, at || S.p[v.a]) > (S.fog > S.t ? 6 : loud)) continue;
      if (S.fog > S.t && v.a && chance(.55)) {               // i dimman ser man fel person
        const w = { ...f.v, a: pick(others(id, v.a, v.b)) };
        believe(id, f, w, .7, null, 0); log(f, null, id, w, 'såg fel i dimman');
      } else believe(id, f, f.v, 1, null, 0);
    }
    S.news = { t: S.t, text: say(k, f.v), f: f.id };
    S.ver++;
    return f;
  }
  function log(f, a, b, v, ch) {
    f.log.push({ a, b, tx: say(f.k, v), t: S.t, ch });
    if (f.log.length > 14) { const i = f.log.findIndex((l, n) => n && !l.ch); f.log.splice(i < 0 ? 1 : i, 1); }
    f.n = (f.n || 0) + 1;
  }

  // ---------- förvrängning: högst en sak ändras per berättande ----------
  const SWAPS = [['guld', 'silver'], ['skatt', 'kista'], ['älskar', 'saknar'], ['älskat', 'avundats'], ['hemlighet', 'panik'], ['norr', 'söder'], ['öster', 'väster'], ['eken', 'granen'],
    ['fyren', 'bageriet'], ['natten', 'gryningen'], ['kväll', 'morgon'], ['kommer', 'försvinner'], ['aldrig', 'alltid'], ['akta', 'väck'], ['bakar', 'fiskar'],
    ['bagaren', 'fiskaren'], ['katten', 'geten'], ['hunden', 'måsen'], ['havet', 'skogen'], ['huset', 'skeppet'], ['pengar', 'potatis'], ['hjälp', 'kaffe'],
    ['begravt', 'bortglömt'], ['jag', 'kungen'], ['två', 'sju'], ['tre', 'tretton'], ['steg', 'mil'], ['bra', 'misstänkt'], ['fin', 'underlig'], ['god', 'giftig']];
  function twistText(tx) {
    const num = tx.match(/\d+/);
    if (num && num[0].length < 7 && chance(.6)) return tx.replace(/\d+/, n => Math.ceil(n * (1.5 + rnd())) + 1);
    const hits = [];
    for (const [a, b] of SWAPS) for (const [x, y] of [[a, b], [b, a]]) {
      const m = tx.match(new RegExp('(^|[^a-zåäö])(' + x + ')(?![a-zåäö])', 'i'));
      if (m) hits.push([m.index + m[1].length, x.length, /^[A-ZÅÄÖ]/.test(m[2]) ? cap(y) : y]);
    }
    if (hits.length) { const [i, n, y] = pick(hits); return tx.slice(0, i) + y + tx.slice(i + n); }
    const names = IDS.filter(i => tx.includes(PEOPLE[i].name));
    if (names.length) return tx.replace(PEOPLE[names[0]].name, PEOPLE[pick(others(names[0]))].name);
    const w = tx.replace(/[….!?]+$/, '').split(' ');
    return w.length > 4 ? w.slice(0, -1).join(' ') + ' …' : tx;
  }
  function twist(teller, listener, f, v) {
    const q = PEOPLE[teller], w = { ...v };
    if (!v.a && /stold|fyrljus/.test(f.k) && chance(.7)) {       // gåtor får en syndabock
      w.a = others(teller, listener, v.b).sort((x, y) => like(teller, x) - like(teller, y))[0];
      return [w, 'gissade på en skyldig'];
    }
    if (!chance(.38 + .5 * (1 - q.honest))) return [w, null];
    const o = [], K = KINDS[f.k];
    if (K.max && v.lv < K.max) o.push(() => (w.lv++, 'bredde på'), () => (w.lv++, 'bredde på'));
    if (/fisk|brant/.test(f.k) && v.n < 400) o.push(() => (w.n = Math.ceil(v.n * (1.25 + rnd() * .9)), 'överdrev'));
    if (f.k === 'skepp') o.push(() => (w.n = v.n + between(1, 4), 'mindes fel last'));
    if (K.pl) o.push(() => (w.pl = pick(['torg', 'fyr', 'skog', 'strand', 'brygga'].filter(x => x !== v.pl)), 'mindes fel plats'));
    if (f.k === 'flaska') o.push(() => (w.tx = twistText(v.tx), 'citerade fel'));
    if (f.k === 'sagt') o.push(() => {
      w.tx = twistText(v.tx); const who = IDS.filter(i => w.tx.includes(PEOPLE[i].name));
      if (who.length && !who.includes(v.a)) w.a = who[0];
      return 'återgav det fel'; });
    if (v.a && !/hemlig|sagt|flaska|sams|storm|fisk/.test(f.k)) {
      const foe = others(teller, listener, v.a, v.b).sort((x, y) => like(teller, x) - like(teller, y))[0];
      if (foe && KINDS[f.k].val(v) < 0 && like(teller, foe) < like(teller, v.a) - 10) o.push(() => (w.a = foe, 'bytte ut den skyldige'));
    }
    if (!o.length) return [w, null];
    const ch = pick(o)();
    return same(v, w) ? [w, null] : [w, ch];
  }

  // ---------- samtal ----------
  function tellable(a, b) {
    const A = S.p[a];
    return Object.values(A.know).map(k => ({ k, f: byId(k.f) })).filter(({ k, f }) => {
      if (!f || k.told.includes(b) || S.t - f.t > 1440 * 6 && !/hemlig|grund/.test(f.k)) return false;
      const own = k.v.a === a;
      if (own && /hemlig|grund|stold|natt|brant/.test(f.k)) return like(a, b) > 45 && chance(.12);   // anförtror sig bara åt vänner
      if (k.v.a === b && KINDS[f.k].val(k.v) < 0) return chance(PEOPLE[a].temper * .3);
      return true;
    }).sort((x, y) => score(y) - score(x));
  }
  const score = ({ k, f }) => KINDS[f.k].juice + k.v.lv - (S.t - k.t) / 700 + (k.f * 7 % 3) * .5;
  const byId = id => S.facts.find(f => f.id === id);

  function tell(a, b) {
    const c = tellable(a, b)[0]; if (!c) return null;
    const { k, f } = c, B = S.p[b], had = B.know[f.id];
    k.told.push(b);
    const [v, ch] = twist(a, b, f, k.v);
    log(f, a, b, v, ch);
    const own = k.v.a === a && /hemlig|grund|stold/.test(f.k);
    const conf = own ? .97 : k.c * clamp(.72 + like(a, b) / 400 + like(b, a) / 300, .35, .95);
    let reply = pick(['Nej, vad säger du!', 'Det visste jag väl.', 'Säg inte att jag sa det.', 'Hm. Det förvånar mig inte.', 'Är det sant?', 'Det trodde jag aldrig.']);
    if (v.a === b && f.v.a !== b) {                            // falskt anklagad: man vet vad man inte har gjort
      nudge(b, a, KINDS[f.k].val(v) < 0 ? -7 : -1); B.mood -= 8; reply = pick(['Det är ju inte sant!', 'Jag? Det var inte jag!', 'Vem har sagt det?']);
    } else if (had && had.v.a === b && v.a !== b && /grund|stold/.test(f.k) && like(b, a) < 50) {
      reply = pick(['Jaså. Ja … så kan det ha varit.', 'Det … låter troligt.', 'Vi pratar om något annat.']);   // den skyldige tiger
    } else if (had && had.c >= conf) {
      had.told.includes(a) || had.told.push(a);
      if (!same(had.v, v)) {
        if (v.a === b && KINDS[f.k].val(v) < 0) { nudge(b, a, -7); S.p[b].mood -= 12; reply = 'Det är ju inte sant!'; }
        else reply = 'Så gick det inte alls till.';
        if (had.c > k.c && !(had.v.a === a && f.v.a !== a) && chance(.55 + like(a, b) / 250)) { believe(a, f, had.v, had.c * .9, b, had.hop + 1); log(f, b, a, had.v, 'rättade'); }
      } else reply = 'Ja, jag har hört det.';
    } else {
      if (had && f.k === 'grund' && had.v.a !== v.a) reply = 'Då har jag skyllt på fel person hela tiden …';
      believe(b, f, v, conf, a, k.hop + 1); B.know[f.id].told.push(a);
    }
    S.ver++;
    return [say(f.k, v) + '.', reply];
  }

  const SMALL = {
    torsten: ['Vinden vrider snart.', 'Fisken var större förr.', 'Hmpf.'], maj: ['Smaka! Nybakt.', 'Jäsningen är nervös i dag.', 'Du ser ut att behöva en bulle.'],
    ingrid: ['Horisonten är tom i dag.', 'Hörde du måsarna?', 'Jag räknar vågor.'], vera: ['Får jag citera dig på det?', 'Något nytt? Vad som helst.', 'Deadline närmar sig.'],
    elis: ['Kaffet är nästan slut.', 'Det blir på krita då.', 'Såg du Ingrid förresten?'] };

  function meet(a, b) {
    const A = S.p[a], B = S.p[b], len = between(16, 26);
    const speak = (w, tx, off = 0) => S.say.push({ w, tx, from: S.t + off, to: S.t + off + len / 2 });
    A.talk = B.talk = S.t + len; A.with = b; B.with = a;
    const key = [a, b].sort().join(); S.met[key] = S.t;
    const pl = placeOf(A);
    const mad = Math.min(like(a, b), like(b, a)), hot = like(a, b) < like(b, a) ? a : b, cold = hot === a ? b : a;
    if (mad < -28 && S.t - (S.row[key] ?? -9e9) > 1700 && chance(PEOPLE[hot].temper * .75)) {
      S.row[key] = S.t;
      fact('gral', { a: hot, b: cold, lv: mad < -55 ? 1 : 0, pl }, { loud: 5 });
      nudge(hot, cold, 9);                                     // det lättar lite att ha fått säga det
      S.p[cold].mood -= 15; S.p[hot].mood -= 6;
      const g = S.p[hot].know[1];
      speak(hot, g && g.v.a === cold ? 'Min båt! Det var ditt fel!' : pick(['Jag vet nog vad du har gjort.', 'Dig har jag inget att säga. Eller jo!', 'Du ska få höra vad jag tycker!']));
      speak(cold, pick(['Sköt du ditt.', 'Nu är du orättvis.', 'Jaså, det säger du.']), len / 2);
      return;
    }
    const debt = Object.values(A.know).map(k => byId(k.f)).find(f => f && f.k === 'stold' && f.v.a === a && f.v.b === b && !f.done);
    if (debt && like(a, b) > 0) {
      debt.done = 1; fact('ater', { a, b, lv: 0 });
      speak(a, 'Jag … lånade den här. Förlåt.'); speak(b, 'Du kunde ha frågat.', len / 2); return;
    }
    if (S.row[key] && mad > -6 && chance(.5)) {
      delete S.row[key]; nudge(a, b, 14); nudge(b, a, 14); fact('sams', { a, b });
      speak(a, 'Ska vi lägga det bakom oss?'); speak(b, 'Det ska vi.', len / 2); return;
    }
    if (mad > 28 && S.t - (S.gift[key] ?? -9e9) > 7000 && chance(.2)) {
      S.gift[key] = S.t; const din = hour() > 16 && chance(.7);
      fact(din ? 'middag' : 'gava', { a, b }, { loud: 5 }); nudge(b, a, 5); nudge(a, b, 5); A.mood += 12; B.mood += 16;
      speak(a, din ? 'Kom över på middag i kväll!' : 'Den här är till dig.'); speak(b, din ? 'Gärna!' : 'Till mig?', len / 2); return;
    }
    const first = PEOPLE[a].gossip * rnd() > PEOPLE[b].gossip * rnd() ? [a, b] : [b, a];
    for (const [x, y] of [first, first.slice().reverse()]) if (mad > -45 && chance(PEOPLE[x].gossip * .8 + .15)) {
      const r = tell(x, y);
      if (r) { speak(x, r[0]); speak(y, r[1], len / 2); nudge(x, y, .8); nudge(y, x, .8); return; }
    }
    if (mad < -20) { speak(a, '…'); speak(b, '…', len / 2); return; }
    speak(a, pick(SMALL[a])); speak(b, pick(SMALL[b]), len / 2);
    nudge(a, b, 1); nudge(b, a, 1); A.mood += 3; B.mood += 3;
  }

  // ---------- vardag ----------
  const placeOf = p => Object.keys(PLACES).sort((a, b) => Math.hypot(NODES[a][0] - p.x, NODES[a][1] - p.y) - Math.hypot(NODES[b][0] - p.x, NODES[b][1] - p.y))[0];
  function route(from, to) {
    const prev = { [from]: null }, dist = { [from]: 0 }, q = [from];
    while (q.length) {
      const n = q.sort((a, b) => dist[a] - dist[b]).shift(); if (n === to) break;
      for (const [a, b] of EDGES) for (const [x, y] of [[a, b], [b, a]]) if (x === n) {
        const d = dist[n] + Math.hypot(NODES[x][0] - NODES[y][0], NODES[x][1] - NODES[y][1]);
        if (!(y in dist) || d < dist[y]) { dist[y] = d; prev[y] = n; q.push(y); }
      }
    }
    const out = []; for (let n = to; n && n !== from; n = prev[n]) out.unshift(n);
    return out;
  }
  function go(id, place, act, mins) {
    const p = S.p[id]; p.act = { id: act, place, mins, until: null };
    const base = p.path.length ? p.path[0] : p.node;
    p.path = p.path.length ? [base, ...route(base, place)] : route(p.node, place);
  }
  const ACT = { sover: 'sover', fiskar: 'är ute och fiskar', bakar: 'bakar', arbetar: 'arbetar', lunch: 'äter lunch', stryk: 'tar en promenad', nyheter: 'letar nyheter',
    skydd: 'söker skydd för stormen', skriver: 'skriver morgondagens tidning', vandrar: 'kan inte sova', graver: 'gräver efter skatten', vaktar: 'spanar mot horisonten',
    lagar: 'lagar nät', kvall: 'pratar bort kvällen', smyger: 'har ett ärende' };
  function asleepHour(id) { const [a, b] = PEOPLE[id].sleep, h = hour(); return a < b ? h >= a && h < b : h >= a || h < b; }
  function plan(id) {
    const p = S.p[id], h = hour(), q = PEOPLE[id], storm = S.storm > S.t, fog = S.fog > S.t;
    if (asleepHour(id)) {
      const map = Object.values(p.know).find(k => k.v.tx && /skatt|kista|guld|silver|gräv/i.test(k.v.tx) && byId(k.f)?.k === 'flaska' && k.f > (p.dug || 0)), dig = !!map;
      if (!storm && (dig && chance(.5) || p.walk !== day() && p.mood < -10 && chance(.35))) {
        p.walk = day(); if (dig) p.dug = map.f;
        const pl = dig ? 'skog' : pick(['strand', 'fyr', 'skog', 'brygga']);
        go(id, pl, dig ? 'graver' : 'vandrar', between(40, 80)); p.sneak = { pl, lv: dig ? 2 : 0 }; return;
      }
      return go(id, q.home, 'sover', 30);
    }
    if (storm) return go(id, 'handel', 'skydd', 60);
    if (S.bottle && S.bottle.t < S.t && chance(id === 'vera' ? .7 : .4)) return go(id, 'strand', 'stryk', 20);
    if (h >= 12 && h < 13.2 && chance(.75)) return go(id, 'torg', 'lunch', between(35, 60));
    if (h >= 17.5 && h < 21 && chance(.6)) return go(id, chance(.55) ? 'handel' : 'torg', 'kvall', between(40, 80));
    // Den som bär agg och är på dåligt humör kan få för sig att ta något
    const foe = others(id).find(o => like(id, o) < -22);
    if (foe && p.mood < 5 && S.t - (p.stole ?? -9e9) > 1440 * 4 && chance(.3)) { p.stole = S.t; p.target = foe; return go(id, PEOPLE[foe].home, 'smyger', 12); }
    if (id === 'torsten') return h < 10.5 && !fog ? go(id, 'hav', 'fiskar', between(150, 260)) : go(id, ...pick([['brygga', 'lagar', 90], ['sjobod', 'lagar', 80], ['torg', 'stryk', 40]]));
    if (id === 'maj') return h < 9 ? go(id, 'bageri', 'bakar', 90) : go(id, ...pick([['bageri', 'arbetar', 80], ['torg', 'arbetar', 60], ['handel', 'stryk', 35], ['redaktion', 'stryk', 30]]));
    if (id === 'ingrid') return go(id, ...pick([['fyr', 'vaktar', 100], ['strand', 'stryk', 50], ['handel', 'stryk', 40], ['bageri', 'stryk', 30], ['fyr', 'arbetar', 60]]));
    if (id === 'vera') return h > 20 ? go(id, 'redaktion', 'skriver', 90) : go(id, ...pick([['redaktion', 'skriver', 50], [placeOf(S.p[pick(others('vera', 'torsten'))]), 'nyheter', 40], ['brygga', 'nyheter', 45], ['torg', 'nyheter', 50]]));
    return go(id, ...pick([['handel', 'arbetar', 110], ['handel', 'arbetar', 80], ['strand', 'stryk', 35], ['fyr', 'stryk', 30], ['torg', 'stryk', 40]]));
  }
  function arrive(id) {
    const p = S.p[id];
    if (p.sneak) { fact('natt', { a: id, pl: p.sneak.pl, lv: p.sneak.lv }, { loud: 3.2 }); p.sneak = null; }
    if (S.bottle && S.bottle.t < S.t && p.node === 'strand') {
      const tx = S.bottle.tx; S.bottle = null;
      fact('flaska', { a: id, tx }); S.say.push({ w: id, tx: 'En flaskpost!', from: S.t, to: S.t + 14 });
      if (/älsk|kär|kyss|hjärta/i.test(tx)) { const s = others(id).sort((a, b) => like(id, b) - like(id, a))[0]; nudge(id, s, 12); p.mood += 25; }
    }
    if (p.act.id === 'smyger' && p.target) {
      const b = p.target; p.target = null;
      if (near(p, S.p[b]) > 2.5) {
        const f = fact('stold', { a: id, b }, { knows: [id], loud: 2.6 }), foe = others(b).sort((x, y) => like(b, x) - like(b, y))[0];
        if (!S.p[b].know[f.id]) { const v = { ...f.v, a: chance(.5) ? foe : null }; believe(b, f, v, .45, null, 0); log(f, null, b, v, v.a ? 'gissade på en skyldig' : 'upptäckte det'); }
        p.mood += 8; S.p[b].mood -= 25;
      }
    }
  }
  function finish(id) {
    const p = S.p[id];
    if (p.act.id === 'fiskar') { const n = between(1, 9); p.mood += n * 3 - 9; if (n > 5) fact('fisk', { a: id, n }, { witness: false }); }
    if (p.act.id === 'bakar' && chance(p.mood < 0 ? .22 : .06)) { fact('brant', { a: id, n: between(3, 14) }); p.mood -= 14; }
  }

  // ---------- tidningen ----------
  const WHY = {
    fisk: ['Vågen har inte kontrollerats av redaktionen.', 'Fisken har avböjt att kommentera.', 'Ingen annan såg den.'],
    brant: ['Röken syntes ända till redaktionen.', 'Måsarna är de enda som är nöjda.', 'Frukosten blev därefter.'],
    gral: ['Vittnen beskriver stämningen som tryckt.', 'Orsaken är okänd, men den är säkert intressant.', 'Tidningen följer utvecklingen.'],
    gava: ['Redaktionen drar inga slutsatser, men läsekretsen får gärna göra det.', 'Innehållet är hemligt, vilket säger en del.', 'Sådant börjar man inte med utan skäl.'],
    middag: ['Menyn är okänd men troligen betydelsefull.', 'Det var tänt sent, noterar grannarna.', 'Det dukades för två.'],
    stold: ['Allmänheten uppmanas att räkna sina ägodelar.', 'På en ö med fem invånare är listan över misstänkta kort.', 'Tidningen tar gärna emot tips.'],
    ater: ['Skälet till ånger är okänt.', 'Föremålet uppges vara i gott skick.'],
    natt: ['Hederligt folk sover som bekant på natten.', 'Vad som fanns i fickorna är inte klarlagt.', 'En lykta syntes. Sedan syntes den inte.', 'Ärendet uppges ha varit ”ingenting särskilt”.'],
    fyrljus: ['Fyren har stått släckt sedan olyckan. Någon måste ha gjort det.'], storm: ['Skadorna uppges vara omfattande.', 'Föremålet är nu havets.'],
    hjalp: ['Gott grannskap lever, åtminstone på dagtid.', 'Det bjöds på kaffe efteråt.'], skepp: ['Köbildning rådde på bryggan.', 'Kaptenen frågade vilken ö detta var.'],
    flaska: ['Avsändaren är okänd. Teorierna är många.'], sams: ['Hur länge det håller återstår att se.', 'Redaktionen beklagar förlusten av nyhetsstoff.'],
    sagt: ['Källan är inte från ön.', 'Främlingen gav ett trovärdigt intryck, på avstånd.', 'Tidningen har inte hittat något som motsäger det, och har inte heller letat.'],
    hemlig: ['Uppgiften har länge varit känd av alla utom läsarna.', 'Det förklarar en hel del.'], grund: ['Ärendet får därmed anses avgjort av denna tidning.', 'Tre veckor av tystnad är över.'] };
  function article(k, f, v, i) {
    const a = v.a, r = a && a !== 'vera' ? like('vera', a) : 0, bits = [WHY[f.k][(day() + i) % WHY[f.k].length]];
    if (k.src === null) bits.unshift('Redaktionen var själv på plats.');
    else if (k.src === 'du') bits.unshift('Det berättar en främling för tidningen.');
    else if (k.src === a) bits.unshift(`Det säger ${nm(a)} själv.`);
    else if (k.hop > 1) bits.unshift(`Uppgiften kommer från ${nm(k.src)}, som i sin tur har den från säker källa.`);
    else if (k.src) bits.unshift(`Det berättar ${nm(k.src)} för tidningen.`);
    if (r < -18) bits.push(`Att just ${nm(a)} är inblandad förvånar ingen på redaktionen.`);
    else if (r > 45 && KINDS[f.k].val(v) < 0) bits.push(`Vi vill dock betona att ${nm(a)} är en utmärkt person.`);
    if (k.c < .45) bits.push('Uppgiften är obekräftad, vilket gör den desto viktigare.');
    return { h: say(f.k, v), body: bits.join(' '), f: f.id, ok: same(v, f.v), truth: say(f.k, f.v), c: k.c };
  }
  const LETTERS = ['Varför talar ingen om måsarna? /Orolig', 'Tidningen har aldrig varit bättre. /En helt vanlig läsare', 'Brygden i handelsboden var svag i går. /Vaken', 'Mer tidning åt folket! /Prenumerant',
    'Förr var dimman tjockare. /Minns', 'Jag kräver en bänk till. /Trött i benen', 'Redaktören borde få högre lön. /Oberoende', 'Vem har bytt plats på molnen? /Uppmärksam'];
  function press() {
    const vera = S.p.vera, fresh = Object.values(vera.know).map(k => ({ k, f: byId(k.f) }))
      .filter(({ k, f }) => f && !(k.v.a === 'vera' && /hemlig|stold|natt/.test(f.k)) && S.t - k.t < 1500 && !(S.printed[f.id] && (same(S.printed[f.id], k.v) || k.src === 'vera' || k.c < .6)))
      .sort((x, y) => score(y) - score(x));
    const fixes = fresh.filter(({ f }) => S.printed[f.id]), news = fresh.filter(({ f }) => !S.printed[f.id]).slice(0, 4);
    const used = [...news, ...fixes.slice(0, 1)].map(({ k, f }, i) => {
      const [v, ch] = chance(.4) && i < news.length ? twist('vera', null, f, k.v) : [k.v];     // redaktören vässar gärna en rubrik
      if (ch) log(f, 'vera', 'tidning', v, ch + ' i tryck');
      return { k, f, v, art: article(k, f, v, i) };
    });
    const issue = { day: day(), items: used.slice(0, news.length).map(u => u.art),
      fix: fixes[0] ? { old: say(fixes[0].f.k, S.printed[fixes[0].f.id]), ...used[used.length - 1].art } : null,
      letter: LETTERS[(day() * 5 + S.id) % LETTERS.length],
      sky: S.storm > S.t ? 'Storm. Håll i hatten.' : S.fog > S.t ? 'Dimma. Gå inte efter ljud.' : pick(['Uppehåll, med reservation.', 'Måttlig vind från det håll den brukar.', 'Klart, enligt Ingrid.', 'Mulet i öster, sol hos Maj.']) };
    used.forEach(({ f, v }) => { S.printed[f.id] = { ...v }; });
    S.papers.push(issue); if (S.papers.length > 20) S.papers.shift();
    S.reading = used.map(({ f, v }) => ({ f: f.id, v: { ...v } }));
    S.ver++;
  }
  function read() {                                            // det som står i tidningen blir öns sanning
    for (const { f: fid, v } of S.reading || []) { const f = byId(fid); if (!f) continue;
      for (const id of others('vera')) { if (v.a === id && f.v.a !== id) { nudge(id, 'vera', -9); S.p[id].mood -= 12; continue; }
        const had = S.p[id].know[fid]; if (!had || had.c < .55) believe(id, f, v, .55, 'tidning', 3); }
      f.log.push({ a: 'tidning', b: null, tx: say(f.k, v), t: S.t, ch: same(v, f.v) ? null : 'trycktes' });
    }
    S.reading = null; S.ver++;
  }

  // ---------- tidens gång ----------
  function step() {
    S.t++;
    const m = S.t % 1440;
    if (m === 330) press();
    if (m === 480 && S.reading) read();
    if (m === 0) night();
    if (S.shipAt && S.t === S.shipAt) {
      fact('skepp', { n: between(0, 4) }, { knows: [], at: { x: 9, y: 0 }, loud: 30 }); IDS.forEach(i => S.p[i].mood += 15);
      S.ship = S.t + 420; S.shipAt = null;
    }
    if (S.stormHit && S.t === S.stormHit) {
      const b = pick(IDS); S.stormHit = null; S.p[b].mood -= 20; fact('storm', { b }, { knows: [b], at: S.p[b], loud: 4 }); S.helpFor = b;
    }
    if (S.helpFor && S.storm < S.t && m > 540 && m < 1100) {
      const b = S.helpFor, a = others(b).sort((x, y) => like(y, b) - like(x, b))[0]; S.helpFor = null;
      go(a, PEOPLE[b].home, 'arbetar', 60); fact('hjalp', { a, b }, { at: S.p[b] }); nudge(a, b, 8);
    }
    for (const id of IDS) {
      const p = S.p[id];
      p.px = p.x; p.py = p.y; p.pz = p.z;
      if (p.talk > S.t) continue;
      if (p.path.length) {
        const [nx, ny, nz] = NODES[p.path[0]], d = Math.hypot(nx - p.x, ny - p.y), sp = S.storm > S.t ? .5 : .34;
        if (d <= sp) { p.x = nx; p.y = ny; p.z = nz; p.node = p.path.shift(); if (!p.path.length) arrive(id); }
        else { p.x += (nx - p.x) / d * sp; p.y += (ny - p.y) / d * sp; p.z += (nz - p.z) * sp / d; }
        continue;
      }
      p.act.until ??= S.t + p.act.mins;
      const wake = p.act.id === 'sover' && !asleepHour(id);
      if (S.t >= p.act.until || wake || S.storm > S.t && !/skydd|sover/.test(p.act.id)) { finish(id); plan(id); }
      p.mood += (0 - p.mood) * .0007;
      p.mood = clamp(p.mood, -100, 100);
    }
    for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
      const a = IDS[i], b = IDS[j], A = S.p[a], B = S.p[b];
      if (A.talk > S.t || B.talk > S.t || sleeping(A) || sleeping(B) || near(A, B) > 1.3) continue;
      if (S.t - (S.met[[a, b].sort().join()] ?? -9e9) < 110) continue;
      if (chance(.16)) meet(a, b);
    }
    if (S.say.length) S.say = S.say.filter(s => s.to > S.t);
    if (S.lamp && hour() > 6 && hour() < 12) S.lamp = 0;
  }
  function night() {
    for (const a of IDS) for (const b of others(a)) S.p[a].rel[b] += (S.p[a].base[b] - S.p[a].rel[b]) * .08;   // tillbaka mot grundkänslan
    const keep = S.facts.filter(f => S.t - f.t < 1440 * 9 || /hemlig|grund/.test(f.k)), ids = new Set(keep.map(f => f.id));
    S.facts = keep; for (const a of IDS) for (const k in S.p[a].know) if (!ids.has(+k)) delete S.p[a].know[k];
    for (const k in S.printed) if (!ids.has(+k)) delete S.printed[k];
  }

  // ---------- spelarens väder ----------
  const powers = {
    flaska(tx) { tx = String(tx).trim().replace(/\s+/g, ' ').slice(0, 90); if (!tx || S.bottle) return false; S.bottle = { tx, from: S.t, t: S.t + 60 }; },
    dimma() { S.fog = S.t + 600; },
    fyr() {
      const h = hour(); if (h > 5 && h < 19) return false;
      S.lamp = 1; const f = fact('fyrljus', { a: null }, { knows: [], witness: false });
      for (const id of IDS) if (!sleeping(S.p[id])) believe(id, f, f.v, .5, null, 0);
      believe('ingrid', f, f.v, .6, null, 0);
      S.shipAt = (Math.floor(S.t / 1440) + (h > 12 ? 1 : 0)) * 1440 + 500;
    },
    storm() { S.storm = S.t + 360; S.stormHit = S.t + 180; S.fog = 0; for (const id of IDS) if (!asleepHour(id)) go(id, 'handel', 'skydd', 60); },
  };
  // ---------- samtal med spelaren ----------
  const guest = {
    trust: id => S.p[id].trust ?? 20,
    warm(id, d) { S.p[id].trust = clamp(guest.trust(id) + d, 0, 100); S.p[id].mood = clamp(S.p[id].mood + d, -100, 100); },
    hold(id, mins = 25) { const p = S.p[id]; if (sleeping(p)) return false; p.talk = Math.max(p.talk, S.t + mins); p.with = null; S.say = S.say.filter(s => s.w !== id); return true; },
    speak(id, tx) { S.say = S.say.filter(s => s.w !== id); S.say.push({ w: id, tx, from: S.t, to: S.t + 22 }); },
    // Spelaren påstår något. Den som tror på det för det vidare som vilket rykte som helst.
    hear(id, { a = null, tx, n = 0, c = .6 }) {
      tx = String(tx || '').trim().replace(/\s+/g, ' ').replace(/[.!]+$/, '').slice(0, 90);
      if (!tx || a === id || c < .3) return null;
      const v = { a: IDS.includes(a) ? a : null, tx, n: clamp(Math.round(n) || 0, -14, 14), lv: 0 };
      const f = { id: S.next++, k: 'sagt', v, t: S.t, log: [] }; S.facts.push(f);
      believe(id, f, v, clamp(c, .3, .95), 'du', 1); log(f, 'du', id, v, null); S.ver++; return f;
    },
    // Spelaren säger vems fel det var att båten gick på grund.
    blame(id, a, c) {
      const f = S.facts.find(f => f.k === 'grund'), had = S.p[id].know[f?.id];
      if (!f || !IDS.includes(a) || a === id || id === 'ingrid' || had && had.v.a === a || c < (had ? had.c * .8 : .3)) return false;
      const v = { a, lv: 0 }; believe(id, f, v, clamp(c, .3, .9), 'du', 1); log(f, 'du', id, v, same(v, f.v) ? null : 'pekade ut fel person'); S.ver++; return true;
    },
  };
  const ready = n => (S.cool[n] ?? 0) <= S.t && !(n === 'flaska' && S.bottle) && !(n === 'fyr' && hour() > 5 && hour() < 19);
  function use(n, arg) { if (!ready(n) || powers[n](arg) === false) return false; S.cool[n] = S.t + 720; S.ver++; return true; }

  function create(seed = Math.random() * 2 ** 31 | 0) {
    S = { v: 1, seed, id: Math.abs(seed) % 997, t: 300, next: 1, ver: 0, p: {}, facts: [], papers: [], printed: {}, met: {}, row: {}, gift: {}, cool: {}, say: [], fog: 0, storm: 0, lamp: 0, ship: 0, bottle: null, shipAt: null, stormHit: null };
    for (const id of IDS) {
      const [x, y, z] = NODES[PEOPLE[id].home], rel = {};
      for (const o of others(id)) rel[o] = id === 'elis' && o === 'ingrid' ? 55 : between(-28, 36);
      S.p[id] = { x, y, z, px: x, py: y, pz: z, node: PEOPLE[id].home, path: [], act: { id: 'sover', place: PEOPLE[id].home, mins: 0, until: 0 }, rel, base: { ...rel }, mood: between(-15, 15), know: {}, talk: 0 };
    }
    // Olyckan för tre veckor sedan: fyren var släckt, och alla har sin egen teori om vems felet var.
    const f = { id: S.next++, k: 'grund', v: { a: 'ingrid', lv: 0 }, t: -1440 * 21, log: [] }; S.facts.push(f);
    believe('ingrid', f, f.v, 1, null, 0);
    for (const [id, a, c] of [['torsten', 'maj', .7], ['maj', 'torsten', .6], ['elis', 'torsten', .35]]) { believe(id, f, { a, lv: 0 }, c, null, 0); log(f, null, id, { a, lv: 0 }, 'drog egna slutsatser'); }
    for (const id of IDS) if (PEOPLE[id].secret) { const s = { id: S.next++, k: 'hemlig', v: { a: id, tx: PEOPLE[id].secret, n: PEOPLE[id].sval, lv: 0 }, t: 0, log: [] }; S.facts.push(s); believe(id, s, s.v, 1, null, 0); }
    return S;
  }
  return { PEOPLE, IDS, NODES, EDGES, PLACES, ACT, KINDS, create, step, use, ready, hour, day, say, same, nm, gen, sleeping, byId, twistText, guest,
    load: s => { S = s; return S; }, get S() { return S; } };
})();
if (typeof module !== 'undefined') module.exports = Sim;
