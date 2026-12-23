// node test.js          kör kontroller över många öar
// node test.js tidning  skriver ut två veckors tidningar från en ö
const assert = require('assert'), Sim = require('./sim.js');
const run = (seed, days, each) => { Sim.create(seed); for (let i = 0; i < days * 1440; i++) { each?.(i); Sim.step(); } return Sim.S; };
if (process.argv[2] === 'tidning') {
  const S = run(+process.argv[3] || 7, 14, i => {
    if (i === 3000) Sim.use('flaska', 'Guldet ligger begravt tre steg norr om eken.');
    if (i === 6000) Sim.use('dimma'); if (i === 9900) Sim.use('fyr'); if (i === 12000) Sim.use('storm'); });
  for (const p of S.papers) { console.log(`\n== Dag ${p.day} == ${p.sky}`); p.items.forEach(a => console.log(` ${a.ok ? '=' : '≠'} ${a.h}. ${a.body}${a.ok ? '' : `\n     [egentligen: ${a.truth}]`}`)); if (p.fix) console.log('  Rättelse:', p.fix.old, '->', p.fix.h); }
  const f = S.facts.slice().sort((a, b) => (b.log.length) - (a.log.length))[0];
  console.log('\nMest spridda:', Sim.say(f.k, f.v)); f.log.forEach(l => console.log('  ', l.a, '->', l.b, l.tx, l.ch || ''));
  for (const a of Sim.IDS) console.log(a, Math.round(S.p[a].mood), Object.entries(S.p[a].rel).map(([k, v]) => k + ' ' + Math.round(v)).join(', '));
} else {
  const kinds = {}; let items = 0, wrong = 0, empty = 0, papers = 0;
  for (let s = 1; s <= 60; s++) {
    const seen = new Set();
    const S = run(s, 20, i => {
      if (i % 1500 === 900) Sim.use(['flaska', 'dimma', 'storm'][s % 3], 'Akta er för Maj, 3 bullar saknas'); if (i % 4000 === 3900) Sim.use('fyr');
      for (const f of Sim.S.facts.slice(-3)) if (!seen.has(f.id)) { seen.add(f.id); kinds[f.k] = (kinds[f.k] || 0) + 1; } });
    for (const a of Sim.IDS) { const p = S.p[a]; assert(isFinite(p.x + p.y + p.z + p.mood)); for (const r of Object.values(p.rel)) assert(r >= -100 && r <= 100);
      for (const k of Object.values(p.know)) { assert(Sim.byId(k.f)); assert(!/undefined|null|NaN/.test(Sim.say(Sim.byId(k.f).k, k.v))); assert(k.v.a !== k.v.b || !k.v.a); assert(k.v.a !== a || Sim.byId(k.f).v.a === a, 'tror sig skyldig till något hen inte gjort'); } }
    for (const p of S.papers) { papers++; empty += !p.items.length; for (const a of p.items) { items++; wrong += !a.ok; } }
    assert(JSON.stringify(S).length < 400000, 'sparfilen är för stor');
    const c = JSON.parse(JSON.stringify(S)); Sim.step(); const x = JSON.stringify(Sim.S); Sim.load(c); Sim.step(); assert.equal(JSON.stringify(Sim.S), x, 'sparad ö ska fortsätta likadant');
  }
  for (const k of Object.keys(Sim.KINDS)) if (!/hemlig|grund|sagt/.test(k)) assert(kinds[k], 'händer aldrig: ' + k);
  // det spelaren berättar ska spridas, kunna förvanskas och nå tidningen
  let spread = 0, bent = 0, print = 0;
  for (let s = 1; s <= 40; s++) {
    run(s, 2); const f = Sim.guest.hear('elis', { a: 'maj', tx: 'Maj gömmer 3 katter i bageriet', n: -8, c: .8 }); assert(f);
    assert.equal(Sim.guest.hear('maj', { a: 'maj', tx: 'x' }), null); assert.equal(Sim.guest.blame('ingrid', 'maj', .9), false);
    const before = Sim.S.p.torsten.rel.maj; if (Sim.S.p.torsten.know[1].v.a === 'maj' && Sim.guest.blame('torsten', 'ingrid', .9)) assert(Sim.S.p.torsten.rel.maj > before, 'Maj ska frias');
    for (let i = 0; i < 4 * 1440; i++) Sim.step();
    spread += f.log.length > 1; bent += f.log.some(l => l.ch); print += Sim.S.papers.some(p => p.items.some(a => a.f === f.id));
  }
  assert(spread > 30 && bent > 15 && print > 5, 'spelarens rykten lever inte: ' + [spread, bent, print]);
  console.log('spelarens rykten av 40:', { spread, bent, print });
  console.log('ok', { papers, empty, perPaper: (items / papers).toFixed(1), felaktiga: Math.round(100 * wrong / items) + '%', kinds });
}
