// Rode com: node --test
const { test } = require('node:test'), assert = require('node:assert/strict');
require('../js/dados.js'); require('../js/nucleo.js');
const PS = globalThis.PS;
const FICHA = { sp: 'Mega Charizard Y', alvo: 'Mega Charizard Y', p: 2, q: 1.726, sh: 1, iv: [31, 19, 28, 18, 32, 5], r: [8, 3, 6, 8, 6, 0], lv: 11986 };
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
  for (const [n, e] of PS.especies) for (const [i, alvo] of [[0, 0], [6, 10]]) {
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
  assert.ok(PS.avaliar({ ...FICHA, lv: lv + 1 }).poder.geral >= alvo);
  assert.ok(PS.avaliar({ ...FICHA, lv: lv - 2 }).poder.geral < alvo);
});
test('link do duelo preserva a ficha e recusa lixo', () => {
  assert.deepEqual(PS.deLink(PS.paraLink(FICHA)), FICHA);
  assert.equal(PS.deLink('<img src=x>_1'), null);
  const f = PS.deLink('Pikachu_X_99_abc_1_500.1_-5_1e9');
  assert.deepEqual([f.p, f.q, f.iv[0], f.r[0], f.lv], [5, 1, 32, 0, 100000]);
});
test('+2 de refino vale o mesmo que +1 de IV', () => {
  const iv = PS.statsBase('Mewtwo', { ...FICHA, iv: [11, 11, 11, 11, 11, 11], r: Array(6).fill(0) });
  assert.deepEqual(iv, PS.statsBase('Mewtwo', { ...FICHA, iv: Array(6).fill(10), r: Array(6).fill(2) }));
});
