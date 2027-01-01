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
  const t = (f, k) => PS.itensDoBuild(f, k).reduce((x, y) => x + (y.conta ? y.total : 0), 0);
  assert.equal(t(c, SEM), 0); { const I = PS.ITENS.itens; assert.equal(t(c, FULL), I.mega.preco + I.aoe.preco + I.zm.preco); } assert.equal(t(c, { build: { mega: 1 }, itens: { mega: 900 } }), 900);
  assert.equal(t({ ...c, lv: 1000 }, { build: { lv: 1 }, alvoLv: 2000 }), 112); assert.equal(t({ ...c, lv: 3000 }, { build: { lv: 1 }, alvoLv: 2000 }), 0);
});
test('lê AoE e Z-Move do texto do jogo', () => {
  const o = PS.lerTexto(texto('1.7', '100', '7') + '\n\n- Z-Move: Z-Move FIRE (o TM elemental de FIRE)\n- TM AoE: sim — na hunt'), n = PS.lerTexto(texto('1.7', '100', '7') + '\n\n- Z-Move: nenhum (sem TM elemental)\n- TM AoE: não');
  assert.deepEqual([o.aoe, o.zm, n.aoe, n.zm], [1, 1, 0, 0]);
});
test('level: 16 gemas no Nv 1.000 e sempre na proporção da XP total do jogo', () => {
  const xp = L => Math.round((50 / 3) * (L ** 3 - 6 * L ** 2 + 17 * L - 12)); // fórmula do próprio jogo
  assert.equal(PS.precoLevel(1000), 16); assert.equal(PS.precoLevel(2000), 128);
  for (const L of [1000, 2000, 5000, 9000]) assert.ok(Math.abs(PS.precoLevel(L) / PS.precoLevel(3000) / (xp(L) / xp(3000)) - 1) < 0.01, L);
});
test('preço justo: compra < venda < pedido, sobe com level e força, e só muda com o que já está no Pokémon', () => {
  for (const [p, sh] of [[1, 0], [5, 0], [3, 1], [5, 1]]) for (const lv of [1, 500, 3000]) {
    const f = { ...FICHA, p, sh, lv }, j = PS.precoJusto(f), k = PS.precoJusto({ ...f, lv: lv + 1000 });
    assert.ok(j.compra < j.venda && j.venda < j.pede && k.compra > j.compra);
    assert.deepEqual(PS.precoJusto({ ...f, extra: 999, preco: 7 }), j);
  }
  assert.deepEqual([[2, 0], [5, 0], [3, 1], [5, 1]].map(([p, sh]) => PS.precoJusto({ ...FICHA, p, sh }).conhecida), [true, true, true, false]);
});
test('o level rende menos num Pokémon fraco do que num forte', () => {
  const j = (iv, q, lv, ex) => PS.precoJusto({ sp: 'Staraptor', alvo: 'Mega Staraptor', p: 5, sh: 0, q, iv: Array(6).fill(iv), r: Array(6).fill(0), lv, ...ex });
  for (const ex of [{}, { sh: 1, p: 1 }, { p: 1 }]) { const a = j(12, 1, 5500, ex).level, b = j(28, 1.5, 5500, ex).level; assert.ok(a > 0 && b > a, [a, b].join()); assert.ok(j(12, 1, 1, ex).level < 0.02 * j(12, 1, 1, ex).venda); }
  const x = PS.precoJusto({ sp: 'Staraptor', alvo: 'Mega Staraptor', p: 5, sh: 0, q: 1.062, iv: [30, 16, 13, 28, 8, 24], r: Array(6).fill(0), lv: 5581 }); assert.ok(x.venda > 1500 && x.venda < 3200, x.venda); // as vendas parecidas fecharam de 1.200 a 2.900
});
test('julgamento do preço: Imperdível, Compre, Vale conferir, Justo e Caro', () => {
  const n = p => PS.julgarPreco(p, 1000, 1500).rotulo; assert.deepEqual([100, 400, 790, 1000, 1500, 1501].map(n), ['Imperdível', 'Compre', 'Vale conferir', 'Justo', 'Justo', 'Caro']); // 1.000 de Compra deixam 885 líquidos: acima de 90% disso não há folga
  assert.equal(PS.julgarPreco(2, 5, 8).rotulo, 'Vale conferir'); // lucro pequeno demais para "Compre"
  assert.equal(PS.emGemas({ preco: 8e9, moeda: 'c' }), 1000); assert.equal(PS.emGemas({ preco: 8e9, moeda: 'c' }, { coins: 4e6 }), 2000);
});
test('Força é a média dos ataques usados; números de luta batem com o card do jogo', () => {
  const f = { sp: 'Abomasnow', alvo: 'Abomasnow', p: 4, q: 1.8, sh: 0, iv: [21, 21, 26, 22, 15, 30], r: Array(6).fill(0), lv: 1188 }, s = PS.statsBase('Abomasnow', f), l = PS.luta(f), c = PS.card(f);
  const e = PS.especies.get('Abomasnow').ataque; assert.equal(PS.forca100(f), Math.round(e === 'AS' ? (s[1] + s[3]) / 2 : e === 'A' ? s[1] : s[3]));
  assert.deepEqual([l.hp, l.pve, l.pvp], [c.hpCombate, c.pve, c.pvp]); assert.ok(PS.luta({ ...f, zm: 1 }).pve > 4 * l.pve);
});
test('a última evolução também pode ser escolhida, sem mudar o preço do anúncio', () => {
  assert.deepEqual([...PS.destinos('Charmander')].sort(), ['Charizard', 'Mega Charizard X', 'Mega Charizard Y']); assert.deepEqual(PS.destinos('Charizard').at(-1), 'Charizard');
  assert.deepEqual(PS.destinos('Mega Charizard Y'), ['Mega Charizard Y']); assert.deepEqual(PS.destinos('Dratini').at(-1), 'Dragonite');
  for (const n of PS.especies.keys()) { const d = PS.destinos(n); assert.equal(new Set(d).size, d.length); assert.ok(d.length >= 1); }
  const f = PS.sanear({ ...FICHA, sp: 'Charmander', alvo: 'Charizard', p: 5, sh: 0 }), m = { ...f, alvo: PS.melhorAlvo(f) }; assert.equal(f.alvo, 'Charizard');
  assert.deepEqual(PS.precoJusto(f), PS.precoJusto(m)); assert.ok(PS.forca100(f) < PS.forca100(m)); assert.equal(PS.deLink(PS.paraLink(f)).alvo, 'Charizard');
  const k = x => PS.itensDoBuild(x, { build: { evo: 1, mega: 1 } }).map(i => i.k); assert.ok(!k(f).includes('mega')); assert.ok(k(m).includes('mega')); assert.deepEqual(k({ ...f, sh: 1 }).slice(0, 1), ['shinyStone']);
  assert.match(PS.sanear({ ...FICHA, sp: 'Charmander', alvo: '' }).alvo, /^Mega /); // sem escolha, continua sugerindo a mais forte
});
test('cor da Força: cinza no Mín e rosa no Máx de cada espécie e versão', () => {
  for (const n of PS.especies.keys()) PS.REFERENCIAS.forEach((r, i) => { const cat = ['N', 'P5', 'S', 'SP5'][i >> 1], v = PS.forca100({ ...r, sp: n, alvo: n, lv: 1 }), x = PS.faixaForca(n, cat); assert.equal(v, x[i % 2], n); assert.equal(PS.corForca(n, cat, v), i % 2 ? 9 : 0, n); });
  const [a] = PS.faixaForca('Rampardos', 'P5'); assert.ok(PS.corForca('Rampardos', 'P5', a + 300) > PS.corForca('Rampardos', 'S', a + 300)); // o mesmo número vale menos numa versão mais forte
  assert.ok(PS.REFERENCIAS.every(r => / (Mín|Máx)$/.test(r.nome)));
});
test('mesma soma de stats, menos Força, vale bem menos; banguela é IV do ataque usado menor que 16', () => {
  const b = { sp: 'Charmander', alvo: 'Mega Charizard Y', p: 5, q: 1.3, sh: 0, r: Array(6).fill(0), lv: 100 }, fraco = { ...b, iv: [30, 10, 30, 1, 30, 10] }, forte = { ...b, iv: [16, 10, 16, 32, 16, 10] };
  assert.ok(PS.posicaoForca(forte) > PS.posicaoForca(fraco) + 0.1); assert.ok(PS.precoJusto(forte).venda > PS.precoJusto(fraco).venda * 1.3);
  assert.equal(PS.ivAtaque({ ...b, iv: [32, 32, 32, 15, 32, 32] }), 15); assert.ok(PS.banguela({ ...b, q: 1.8, iv: [32, 32, 32, 15, 32, 32] })); assert.ok(!PS.banguela({ ...b, p: 1, q: 0.8, iv: [1, 1, 1, 16, 1, 1] }));
  const r = { sp: 'Rampardos', alvo: 'Rampardos', p: 4, q: 1.733, sh: 0, iv: [8, 20, 10, 10, 15, 15], r: Array(6).fill(0), lv: 495 }, j = PS.precoJusto(r); assert.ok(PS.forca100(r) >= 360 && !PS.banguela(r)); assert.ok(j.teto > j.venda * 1.4); assert.equal(PS.julgarPreco(j.venda * 1.4, j.compra, j.venda, undefined, 100, j.teto).rotulo, 'Justo');
});
test('Normal Nv 1.000 sai por uns 100 mi de coins, shiny nunca abaixo do piso, e o piso do dia manda', () => {
  const f = { sp: 'Pidgey', p: 1, q: 1, sh: 0, iv: Array(6).fill(16), r: Array(6).fill(0), lv: 1000 }; f.alvo = PS.melhorAlvo(f);
  const v = PS.precoJusto(f).venda * PS.MERCADO.vendas.N.cambio; assert.ok(v > 80 && v < 115, v); assert.equal(PS.precoJusto({ ...f, sh: 1, lv: 1, q: 0.8, iv: Array(6).fill(1) }).venda, 400); assert.equal(PS.precoJusto({ ...f, sh: 1, lv: 1, q: 0.8, iv: Array(6).fill(1) }, { ajuste: { piso: 320 } }).venda, 320);
  assert.equal(PS.liquido(100000), 92360); // print do jogo
});
test('preço de Normal e P5 segue as vendas reais e não dispara nos mais fortes', () => {
  const V = PS.MERCADO.vendas, b = { sp: 'Charmander', alvo: 'Mega Charizard Y', sh: 0, r: Array(6).fill(0), lv: 1 };
  assert.ok(Math.abs(PS.precoJusto({ ...b, p: 1, q: 0.8, iv: Array(6).fill(1) }).venda - V.N.venda[0]) < 0.1); // o mais fraco sai pelo piso
  const m = PS.precoJusto({ ...b, p: 5, q: 1.8, iv: Array(6).fill(32) }); assert.ok(m.venda > 3000 && m.venda < 8000, m.venda); // vendas reais de P5 raramente passam disso
  for (const p of [1, 4, 5]) for (const q of [0.8, 1.2, 1.8]) for (const lv of [1, 1000, 6000]) { const j = PS.precoJusto({ ...b, p, q, lv, iv: Array(6).fill(16) }); assert.ok(j.compra < j.venda && j.venda < j.pede); }
});
test('precos.json, que a extensão baixa, é a mesma tabela do site', () => {
  const t = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../precos.json'), 'utf8'));
  assert.deepEqual(t.mercado, JSON.parse(JSON.stringify(globalThis.PS_MERCADO)), 'rode: node ferramentas/precos.js'); assert.deepEqual(t.itens, JSON.parse(JSON.stringify(globalThis.PS_ITENS)));
  assert.ok(t.v === 1 && t.rev > 2026122700); for (const l of [t.meta.pvp, t.meta.hunt]) for (const n of Object.keys(l)) assert.ok(PS.especies.has(n), n);
});

/* ---------- ofertas: abrir listas, avaliar e comparar ---------- */
require('../js/lista.js');
const L = globalThis.PS_LISTA;
const CSV = `\ufeffdata_hora,pokemon,alvo,shiny,potencia,qualidade,nivel,iv_total,nota,iv_hp,iv_atk,iv_def,iv_spatk,iv_spdef,iv_spd,preco,moeda,vendedor,id_anuncio
2026-12-18 16:02:36,Charizard,Mega Charizard Y,1,1,1.120,80,114,5.840,31,2,23,8,29,21,1650,gemas,"a, ""b""~!%",77
2026-12-18 16:02:36,Charmander,Mega Charizard Y,0,5,1.5,100,116,5,22,9,25,30,18,12,20,gemas,ana,78
2026-12-19 16:02:36,Charmander,Mega Charizard Y,0,5,1.5,100,116,5,22,9,25,30,18,12,30,gemas,ana,78
2026-12-18 16:02:36,Charmander,Mega Charizard Y,0,5,1.4,100,112,5,22,9,25,26,18,12,90000000,coins,bia,79
2026-12-18 16:02:36,Digimon,Digimon,0,5,1.4,100,112,5,22,9,25,26,18,12,900,gemas,bia,80`;
test('o CSV dos candidatos abre com os seis IVs, sem repetir anúncio e avisando o que ficou de fora', () => {
  const r = L.lerCsv(CSV);
  assert.equal(r.itens.length, 3); assert.equal(r.fora, 1); assert.deepEqual(r.nomes, ['Digimon']);
  assert.equal(r.itens[0].v, 'a, "b"~!%'); assert.deepEqual(r.itens[0].f.iv, [31, 2, 23, 8, 29, 21]); assert.equal(r.itens[1].f.preco, 30);
  assert.equal(L.lerCsv('nome;idade\nana;3'), null);
});
test('a lista vai e volta inteira pelo link do PokeGarimpo e pelo CSV baixado', () => {
  const l = L.lerCsv(CSV).itens, volta = L.deTexto(L.paraTexto(l)), jeito = x => [x.f, x.v, x.t, x.id, x.exato, x.ivt];
  assert.deepEqual(volta.map(jeito), l.map(jeito));
  const csv = L.lerCsv(L.paraCsv(l.map(o => ({ o, j: L.avaliar(o) })))).itens;
  assert.deepEqual(csv.map(jeito), l.map(jeito));
  assert.equal(L.deTexto('9!x'), null); assert.deepEqual(L.deTexto('1!lixo~~'), []);
});
test('CSV do PokeGarimpo sem os seis IVs usa os números que já vieram e descobre o IV do ataque pela Força', () => {
  const l = L.lerCsv(`visto,pokemon,forma_final,shiny,potencia,qualidade,nivel,iv_total,preco,moeda,vendedor,avaliacao,compra,venda,lucro,nota_sincera,forca,poder_pve,poder_pvp,hp_combate
2026-12-29 02:09:25,Gallade,Mega Gallade,0,4,1.717,122,76,181893831,coins,x,Normal forte,99447042,213996053,2814,7.5,430,479,479,3360`).itens, j = L.avaliar(l[0]);
  assert.equal(j.forca, 430); assert.equal(j.rotulo, 'Normal forte'); assert.equal(j.compra, 99447042);
  assert.ok(Math.abs(PS.forca100(l[0].f) - 430) <= 2); assert.ok(Math.abs(l[0].f.iv.reduce((a, b) => a + b) - 76) < 1e-6);
  assert.deepEqual(L.deTexto(L.paraTexto(l))[0].lido, l[0].lido);
});
test('a avaliação da lista é a do resto do site, e quem perde em tudo é marcado', () => {
  const l = L.lerCsv(CSV).itens.map(o => ({ o, j: L.avaliar(o) })), c = PS.precoJusto(l[1].o.f);
  assert.equal(l[1].j.compra, c.compra); assert.equal(l[1].j.rotulo, 'Imperdível'); assert.equal(l[0].j.banguela, true);
  L.marcarMelhores(l); assert.equal(l[1].vence, null); assert.equal(l[1].grupo, 2);
  const pior = { o: { ...l[1].o, f: { ...l[1].o.f, preco: 400 } } }; pior.j = L.avaliar(pior.o); L.marcarMelhores([l[1], pior]); assert.equal(pior.vence, l[1]);
});
test('o mesmo Pokémon anunciado de novo é reconhecido, mesmo evoluído e com outro dono', () => {
  const cab = 'data_hora,pokemon,shiny,potencia,qualidade,nivel,iv_hp,iv_atk,iv_def,iv_spatk,iv_spdef,iv_spd,preco,moeda,vendedor,id_anuncio\n';
  const l = L.lerCsv(cab + ['2026-12-20 10:00:00,Gible,1,1,1.117,40,22,23,10,28,12,6,76000,gemas,ana,1', '2026-12-22 10:00:00,Gabite,1,1,1.117,60,22,23,10,28,12,6,90000,gemas,bia,3', '2026-12-21 10:00:00,Gible,1,1,1.117,40,22,23,10,28,12,6,80000,gemas,ana,2', '2026-12-21 10:00:00,Gible,1,1,1.117,40,22,23,10,28,13,5,80000,gemas,ana,4'].join('\n')).itens, r = L.repetidos(l);
  assert.deepEqual(r.get('1').map(o => o.id), ['3', '2', '1']); assert.equal(r.get('1'), r.get('3')); assert.equal(r.has('4'), false);
});
test('sem os seis IVs, só junta com a mesma Força ou o mesmo vendedor', () => {
  const o = (id, t, v, forca) => ({ f: PS.sanear({ sp: 'Gible', p: 1, sh: 1, q: 1.117, iv: Array(6).fill(17), lv: 40, preco: 10 }), v, t, id, exato: false, ivt: 101, ...(forca ? { lido: { forca } } : {}) });
  assert.equal(L.repetidos([o('1', 1, 'ana'), o('2', 2, 'bia')]).size, 0); assert.equal(L.repetidos([o('1', 1, 'ana'), o('2', 2, 'ana')]).get('1')[0].id, '2');
  assert.equal(L.repetidos([o('1', 1, 'ana', 500), o('2', 2, 'bia', 500)]).size, 2); assert.equal(L.repetidos([o('1', 1, 'ana', 500), o('2', 2, 'bia', 510)]).size, 0);
});
test('P5: Justo vai até onde 3 em cada 4 vendas fecharam, e o topo tem menos folga', () => {
  const j = q => PS.precoJusto({ sp: 'Charmander', alvo: 'Mega Charizard Y', p: 5, sh: 0, q, iv: Array(6).fill(q > 1.5 ? 28 : 16), r: Array(6).fill(0), lv: 100 }), folga = x => x.teto / x.venda;
  const fraco = j(1), forte = j(1.7); assert.ok(folga(fraco) > 1.6 && folga(fraco) < 2.4, folga(fraco)); assert.ok(folga(forte) >= 1 && folga(forte) < 1.45, folga(forte)); assert.ok(forte.venda > 10 * fraco.venda);
  assert.equal(PS.julgarPreco(fraco.venda * 1.3, fraco.compra, fraco.venda, undefined, 100, fraco.teto).rotulo, 'Justo');
});
test('quem já é Mega vale a pedra a mais, e a comparação com um P5 não conta a pedra de graça', () => {
  const b = { alvo: 'Mega Charizard Y', p: 5, sh: 0, q: 1.4, iv: Array(6).fill(20), r: Array(6).fill(0), lv: 1500 }, a = PS.precoJusto({ ...b, sp: 'Charizard' }), m = PS.precoJusto({ ...b, sp: 'Mega Charizard Y' });
  const [pc, pv, pt] = PS.MERCADO.pedra.comum; assert.equal(Math.round(m.venda - a.venda), pv); assert.equal(Math.round(m.compra - a.compra), pc); assert.equal(Math.round(m.teto - a.teto), pt);
  const n = PS.precoJusto({ ...b, p: 3, sp: 'Mega Charizard Y' }), n0 = PS.precoJusto({ ...b, p: 3, sp: 'Charizard' }); assert.equal(Math.round(n.teto - n0.teto), pv);
});
test('Shiny segue as vendas reais: os tops valem mais que na conta antiga, e Compra, Venda e Justo não se cruzam', () => {
  const V = PS.MERCADO.vendas.S, j = (iv, q, ex = {}) => PS.precoJusto({ sp: 'Charmander', alvo: 'Mega Charizard Y', p: 1, sh: 1, q, iv: Array(6).fill(iv), r: Array(6).fill(0), lv: 20, ...ex });
  for (const x of [j(16, 1), j(20, 1.2), j(28, 1.5), j(32, 1.8)]) assert.ok(x.compra < x.venda && x.venda < x.teto, [x.compra, x.venda, x.teto].join());
  assert.ok(j(28, 1.5).venda > 8 * j(16, 1).venda); assert.ok(V.formas.Vaporeon > 1.2);
  assert.ok(j(20, 1.2, { sp: 'Mega Charizard Y' }).venda - j(20, 1.2).venda > 3000);
  assert.ok(PS.precoJusto({ sp: 'Pidgey', alvo: 'Mega Pidgeot', p: 1, sh: 1, q: 0.8, iv: Array(6).fill(1), r: Array(6).fill(0), lv: 1 }).venda >= PS.MERCADO.piso.shiny);
});
test('analisar-vendas: lê a planilha do jogo, separa contas ligadas, não mostra nicks e recusa outro arquivo', () => {
  const { spawnSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendas-'));
  const prog = path.join(__dirname, '../.claude/skills/analisar-vendas/scripts/analisar.js'), roda = (nome, t) => { const a = path.join(dir, nome); fs.writeFileSync(a, t); return spawnSync(process.execPath, [prog, a], { encoding: 'utf8' }); };
  const cab = '\ufeffData;Tipo;Item;Quantidade;Moeda;Valor total;Valor unitário;Vendedor;Comprador;Nível;Shiny;Nota;IV total;Potência;Qualidade\n', L1 = (i, de, para, preco) => `2026-12-2${i % 9} 10:0${i % 9};Pokemon;Charmander Nv 20;1;Gemas;${preco};${preco};${de};${para};20;sim;5,9${i % 90};11${i % 9};1;1,1${i % 9}`;
  const r = roda('v.csv', cab + [L1(1, 'Zorvax', 'Zorvax22', 9000), ...Array.from({ length: 40 }, (_, i) => L1(i, 'aa' + 'bcdfgh'[i % 6] + 'q'.repeat(i % 5), 'zy' + 'klmnpr'[i % 6] + 'w'.repeat(i % 7), 1000 + i))].join('\n'));
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /Nome parecido: 1 /); assert.doesNotMatch(r.stdout, /Zorvax/); assert.match(r.stdout, /Sem os seis IVs/);
  const x = roda('x.csv', 'pokemon,preco\nCharmander,3\n'); assert.notEqual(x.status, 0); assert.match(x.stderr, /não é a planilha de vendas/); fs.rmSync(dir, { recursive: true });
});
test('AoE e Z-Move já aplicados entram no preço, mais em quem é bom, e não viram Compre sozinhos', () => {
  const b = { sp: 'Abomasnow', alvo: 'Mega Abomasnow', p: 1, sh: 1, q: 1.278, iv: [23, 32, 7, 18, 31, 16], r: Array(6).fill(0), lv: 2767 }, a = PS.precoJusto(b), c = PS.precoJusto({ ...b, aoe: 1 }), aoe = PS.ITENS.itens.aoe.preco;
  assert.ok(c.venda - a.venda > 0.7 * aoe && c.venda - a.venda <= aoe, c.venda - a.venda); assert.ok(Math.abs((c.compra - a.compra) * 2 - (c.venda - a.venda)) < 1e-6); assert.ok(PS.precoJusto({ ...b, aoe: 1, zm: 1 }).venda > c.venda);
  const f = { ...b, sp: 'Snover', sh: 0, p: 5, q: 1, lv: 100, iv: Array(6).fill(9) }, x = PS.precoJusto({ ...f, aoe: 1 }); assert.ok(x.tm <= 0.41 * aoe, x.tm);
  const r = PS.julgarPreco(300, x.compra, x.venda, undefined, 100, x.teto); assert.ok(r.nivel >= 5); assert.equal(PS.conferirTm(r, 300, x).rotulo, 'Vale conferir');
  assert.equal(PS.precoJusto({ ...b, aoe: 1 }, { itens: { aoe: 1000 } }).tm < 1000, true);
});
test('comprar e vender: do achado ao máximo que pagam, sem contar AoE nem Z-Move', () => {
  const g = { sp: 'Garchomp', alvo: 'Mega Garchomp', p: 2, q: 1.8, sh: 0, lv: 1085, iv: [11, 26, 32, 10, 20, 28], r: Array(6).fill(0) }, j = PS.precoJusto(g); // vendas de parecidos em 28/12/2026: 15, 30, 49 e 86 gemas (1 em 8, 3 em 10, metade e 3 em 4)
  assert.ok(j.comprar[0] > 12 && j.comprar[0] < 30, j.comprar[0]); assert.ok(j.comprar[1] > 25 && j.comprar[1] < 45); assert.ok(j.venda > 40 && j.venda < 65); assert.ok(j.vender[1] > 80 && j.vender[1] < 125, j.vender[1]);
  assert.deepEqual(PS.precoJusto({ ...g, zm: 1, aoe: 1 }).vender, j.vender); assert.equal(j.comprar[1], j.vender[0]);
  for (const p of [1, 5]) for (const sh of [0, 1]) for (const q of [0.8, 1.3, 1.8]) for (const lv of [1, 1000, 5000]) { const c = PS.precoJusto({ ...g, p, sh, q, lv }); assert.ok(c.comprar[0] < c.comprar[1] && c.vender[0] < c.vender[1] && c.vender[1] >= c.venda - 1e-6, [p, sh, q, lv].join()); }
});
test('Forte e barato: o Numel shiny do print não é, porque um P5 igual sai mais barato com as pedras', () => {
  const o = (p, q = 1.053) => ({ f: PS.sanear({ sp: 'Numel', p: 1, sh: 1, q, lv: 307, iv: [20, 32, 24, 32, 19, 18], preco: p }), v: '', t: 0, id: '', exato: true, ivt: 145 }), caro = L.avaliar(o(1300)), justo = L.avaliar(o(700));
  assert.ok(caro.forca >= 650 && caro.contra.alcanca && caro.contra.este > caro.contra.outro); assert.equal(caro.rotulo, 'Caro'); assert.equal(justo.rotulo, 'Justo');
  const alto = L.avaliar(o(1, 1.35)), bom = L.avaliar(o(Math.floor(alto.venda * 0.97), 1.35)); assert.equal(bom.contra.alcanca, false); assert.equal(bom.rotulo, 'Forte e barato'); assert.notEqual(L.avaliar(o(Math.ceil(alto.venda * 1.03), 1.35)).rotulo, 'Forte e barato');
});
