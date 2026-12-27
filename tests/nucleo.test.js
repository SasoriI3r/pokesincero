// Rode com: node --test
const { test } = require('node:test'), assert = require('node:assert/strict');
require('../js/dados.js'); require('../js/mercado.js'); require('../js/nucleo.js');
const PS = globalThis.PS;
const FICHA = { sp: 'Mega Charizard Y', alvo: 'Mega Charizard Y', p: 2, q: 1.726, sh: 1, iv: [31, 19, 28, 18, 32, 5], r: [8, 3, 6, 8, 6, 0], lv: 11986, preco: 20000, moeda: 'g', extra: null, aoe: 0, zm: 0 };
const texto = (q, lv, nota) => `- Espécie: Mega Charizard Y (#6)
- Shiny: Sim
- Potência: P2
- Qualidade: ${q}
- Nível: ${lv}
- Nota da Calculadora: ${nota}
| Stat | IV | Refino |
|---|---|---|
| HP | 31 | +8 |
| ATK | 19 | +3 |
| DEF | 28 | +6 |
| SP.ATK | 18 | +8 |
| SP.DEF | 32 | +6 |
| SPD | 5 | 0 |`;

test('a ficha real de referência mantém a nota do jogo', () => {
  const r = PS.avaliar(FICHA);
  assert.equal(r.jogo, 7.796);
  assert.deepEqual(r.lv, [93850, 84720, 81799, 118608, 108091, 69754]);
  assert.equal(r.sincera.geral.toFixed(3), '4.653');
});
test('toda espécie vai de 0 a 10 nas duas notas', () => {
  for (const [n, e] of PS.especies) for (const [i, alvo] of [[0, 0], [7, 10]]) {
    const r = PS.avaliar({ ...PS.REFERENCIAS[i], sp: n, alvo: n, lv: 100 });
    assert.ok(Math.abs(r.sincera.geral - alvo) < 1e-9, n);
    assert.equal(r.jogo, e.lendario ? null : alvo, n);
  }
});
test('evoluções apontam para espécies que existem', () => {
  for (const [n, l] of Object.entries(PS.evolucoes)) { assert.ok(PS.especies.has(n), n); l.forEach(x => assert.ok(PS.especies.has(x), x)); }
  assert.deepEqual(PS.opcoes('Weedle'), ['Mega Beedrill']);
  assert.deepEqual(PS.opcoes('Nincada'), ['Ninjask', 'Shedinja']);
});
test('lê o texto do jogo com ponto ou vírgula nos números', () => {
  for (const [q, lv, nota] of [['1.726', '11986', '7.796'], ['1,726', '11.986', '7,796'], ['1.726', '11,986', '7.796']]) {
    const o = PS.lerTexto(texto(q, lv, nota));
    assert.deepEqual([o.especie, o.sh, o.p, o.q, o.lv, o.nota], ['Mega Charizard Y', 1, 2, 1.726, 11986, 7.796]);
    assert.deepEqual(o.iv, FICHA.iv); assert.deepEqual(o.r, FICHA.r);
  }
  assert.equal(PS.lerTexto('qualquer coisa'), null);
});
test('o level de empate é o primeiro em que o Poder alcança o do outro', () => {
  const b = { ...FICHA, ...PS.REFERENCIAS[5], lv: 11986 }, lv = PS.levelDeEmpate(FICHA, b), alvo = PS.avaliar(b).poder.geral;
  assert.ok(PS.avaliar({ ...FICHA, lv }).poder.geral >= alvo);
  assert.ok(PS.avaliar({ ...FICHA, lv: lv - 1 }).poder.geral < alvo);
});
test('link do duelo preserva a ficha e recusa lixo', () => {
  assert.deepEqual(PS.deLink(PS.paraLink(FICHA)), FICHA);
  assert.equal(PS.deLink('<img src=x>_1'), null);
  const f = PS.deLink('Pikachu_X_99_abc_1_500.1_-5_1e9');
  assert.deepEqual([f.p, f.q, f.iv[0], f.r[0], f.lv], [5, 1, 32, 0, 1e7]);
});
test('+2 de refino vale o mesmo que +1 de IV', () => {
  const iv = PS.statsBase('Mewtwo', { ...FICHA, iv: [11, 11, 11, 11, 11, 11], r: Array(6).fill(0) });
  assert.deepEqual(iv, PS.statsBase('Mewtwo', { ...FICHA, iv: Array(6).fill(10), r: Array(6).fill(2) }));
});

test('o Poder ordena como a Nota sincera dentro da mesma forma', () => {
  let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, n = (a, b) => a + Math.floor(R() * (b - a + 1));
  for (const nome of PS.especies.keys()) {
    const f = () => ({ sp: nome, alvo: nome, p: n(1, 5), q: n(800, 1800) / 1000, sh: n(0, 1), iv: Array.from({ length: 6 }, () => n(1, 32)), r: Array(6).fill(0), lv: 100 });
    const a = PS.avaliar(f()), b = PS.avaliar(f());
    if (Math.abs(a.sincera.geral - b.sincera.geral) > 1e-6) assert.equal(a.sincera.geral > b.sincera.geral, a.poder.geral > b.poder.geral, nome);
  }
});
test('pré-evolução é sempre avaliada numa forma final', () => {
  const f = PS.sanear({ ...FICHA, sp: 'Charmander', alvo: 'Charmander' });
  assert.ok(PS.opcoes('Charmander').includes(f.alvo)); assert.match(f.alvo, /^Mega Charizard/);
});
test('ofertas superadas apontam quem é mais forte sem custar mais', () => {
  const [a, b, c] = PS.analisarOfertas([{ poder: 100, custo: 50 }, { poder: 120, custo: 40 }, { poder: 200, custo: 300 }]);
  assert.equal(a.superada, b); assert.equal(b.superada, null); assert.equal(c.superada, null);
});

test('card real do jogo: Abomasnow Nv 1.188, P4, qualidade 1,800', () => {
  const f = { sp: 'Abomasnow', alvo: 'Mega Abomasnow', p: 4, q: 1.8, sh: 0, iv: [21, 21, 26, 22, 15, 30], r: Array(6).fill(0), lv: 1188 };
  assert.deepEqual(PS.statsNoLevel('Abomasnow', f), [3426, 3185, 3018, 3232, 2733, 3115]);
  const c = PS.card(f);
  assert.deepEqual([c.nota, c.ranking, c.hpCombate, c.levelPvp, c.pvp], [4.388, 5271, 41112, 381, 38937]);
  assert.equal((c.pve / 1e6).toFixed(1), '3.6');
});
test('formato atual do “Copiar p/ ChatGPT”, com detalhes na mesma linha e linha de total', () => {
  const t = `# Abomasnow — ficha do PokeIdle

## O pokemon

- Espécie: Abomasnow (#460) — GRASS/ICE
- Shiny: não
- Lendário/Mítico: não
- Nível: 1,188
- Potência: P4 (+25% em todos os stats)
- Qualidade: 1.8 (melhor que 99% dos nascimentos)
- IV somado: 135 de 192
- Nota da Calculadora: 4.388 de 10 (Bom)

| Stat | Base da espécie | Refino | IV (1–32) | Stat atual (nível 1,188) |
|---|---|---|---|---|
| HP | 90 | +1,200 | 21 | 3,426 |
| ATK | 92 | 0 | 21 | 3,185 |
| DEF | 75 | 0 | 26 | 3,018 |
| SP.ATK | 92 | 0 | 22 | 3,232 |
| SP.DEF | 85 | 0 | 15 | 2,733 |
| SPD | 60 | 0 | 30 | 3,115 |
| Total | 494 | +1,200 | 135 | 18,709 |`;
  const o = PS.lerTexto(t);
  assert.deepEqual([o.especie, o.sh, o.p, o.q, o.lv, o.nota, o.iv, o.r], ['Abomasnow', 0, 4, 1.8, 1188, 4.388, [21, 21, 26, 22, 15, 30], [1200, 0, 0, 0, 0, 0]]);
});
test('paradoxos que o jogo trata como lendários', () => {
  for (const n of ['Walking Wake', 'Iron Leaves', 'Gouging Fire', 'Raging Bolt', 'Iron Boulder', 'Iron Crown']) assert.ok(PS.especies.get(n).lendario, n);
});
test('Nota sincera ignora SPD e o ataque não usado, e segue a proporção 3-2-1-1', () => {
  const f = { sp: 'Mega Charizard Y', alvo: 'Mega Charizard Y', p: 5, q: 1.4, sh: 0, iv: [16, 16, 16, 16, 16, 16], r: Array(6).fill(0), lv: 100 }, n = iv => PS.avaliar({ ...f, iv }).cat.nota, b = n(f.iv);
  assert.equal(n([16, 32, 16, 16, 16, 32]), b); // ATK e SPD no máximo não mudam nada: ela ataca com SP.ATK
  assert.equal(n([16, 1, 16, 16, 16, 1]), b);
  for (const i of [0, 2, 3, 4]) assert.ok(n(f.iv.map((v, j) => (j === i ? 32 : v))) > b);
});
test('cada categoria vai de 0 a 10 em toda forma', () => {
  for (const n of PS.especies.keys()) PS.REFERENCIAS.forEach((r, i) => { const c = PS.avaliar({ ...r, sp: n, alvo: n, lv: 1 }).cat; assert.ok(Math.abs(c.nota - (i % 2 ? 10 : 0)) < 1e-9, n); assert.equal(c.cat, ['N', 'P5', 'S', 'SP5'][i >> 1]); });
});
test('o topo da categoria é coerente', () => {
  assert.ok(PS.topo('Rampardos', 'P5', 10) <= 0.2); assert.equal(PS.topo('Rampardos', 'P5', -1), 100); assert.ok(PS.topo('Rampardos', 'P5', 6) < PS.topo('Rampardos', 'P5', 3));
});
const FULL = { build: { evo: 1, mega: 1, aoe: 1, zm: 1 } }, SEM = { build: {} };
test('build: cada item entra só quando falta, e os liga/desliga são independentes', () => {
  const n = (f, c) => PS.itensDoBuild(f, c || FULL).map(x => x.k + x.qtd).join(), c = { ...FICHA, sp: 'Charmander', sh: 0, r: Array(6).fill(0), preco: 5000 };
  assert.equal(n(c), 'mega1,aoe1,zm1'); assert.equal(n({ ...c, sh: 1 }), 'shinyStone2,megaShiny1,aoe1,zm1');
  assert.equal(n({ ...c, sp: 'Charizard', sh: 1, aoe: 1, zm: 1 }), 'megaShiny1'); assert.equal(n({ ...FICHA, aoe: 1, zm: 1 }), '');
  assert.equal(PS.custo(c, SEM), 5000); assert.equal(PS.custo(c, FULL), 5000 + 1180 + 5740 + 330); assert.equal(PS.custo(c, { build: { mega: 1 }, itens: { mega: 900 } }), 5900);
});
test('coins viram gemas pela cotação', () => {
  assert.equal(PS.custo({ ...FICHA, preco: 8e9, moeda: 'c' }, SEM), 1000); assert.equal(PS.custo({ ...FICHA, preco: 8e9, moeda: 'c' }, { build: {}, coins: 4e6 }), 2000);
});
test('Nota sincera: 5,0 no preço justo, na mesma régua para qualquer categoria', () => {
  for (const [p, sh] of [[2, 0], [5, 0], [3, 1], [5, 1]]) { const f = { ...FICHA, p, sh }, v = PS.vale(f); assert.ok(Math.abs(PS.notaSinceraDe({ ...f, preco: v }, SEM).nota - 5) < 1e-6); assert.ok(Math.abs(PS.notaSinceraDe({ ...f, preco: v / 4 }, SEM).nota - 8) < 1e-6); assert.ok(PS.notaSinceraDe({ ...f, preco: v * 4 }, SEM).nota < 2.01); }
});
test('Full Build vira o jogo a favor do mais forte quando o item custa mais que o fraco', () => {
  const b = { ...FICHA, sp: 'Rampardos', alvo: 'Rampardos', r: Array(6).fill(0), lv: 500, q: 1.3, iv: Array(6).fill(20) };
  const fraco = { ...b, p: 3, sh: 0 }, forte = { ...b, p: 5, sh: 0 }; fraco.preco = Math.max(1, Math.round(PS.vale(fraco) / 6)); forte.preco = Math.round(PS.vale(forte) / 2);
  assert.equal(PS.decidir(fraco, forte, SEM).escolha, 0); assert.equal(PS.decidir(fraco, forte, FULL).escolha, 1);
});
test('preço que empata iguala as notas', () => {
  const a = { ...FICHA, preco: 20000 }, b = { ...FICHA, p: 5, sh: 0, r: Array(6).fill(0), preco: 9e6 }, d = PS.decidir(a, b, SEM);
  assert.equal(d.escolha, 0); assert.ok(Math.abs(PS.notaSinceraDe({ ...b, preco: d.empata }, SEM).nota - d.notas[0].nota) < 0.02);
});
test('lê AoE e Z-Move do texto do jogo', () => {
  const o = PS.lerTexto(texto('1.7', '100', '7') + '\n\n- Z-Move: Z-Move FIRE (o TM elemental de FIRE)\n- TM AoE: sim — na hunt'), n = PS.lerTexto(texto('1.7', '100', '7') + '\n\n- Z-Move: nenhum (sem TM elemental)\n- TM AoE: não');
  assert.deepEqual([o.aoe, o.zm, n.aoe, n.zm], [1, 1, 0, 0]);
});
