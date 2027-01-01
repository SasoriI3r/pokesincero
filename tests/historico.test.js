const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
require('../js/historico.js'); const X = globalThis.PS_HISTORICO, txt = fs.readFileSync(path.join(__dirname, '../historico.json'), 'utf8'), H = JSON.parse(txt);
const falso = f => { const dias = {}; for (let i = 0; i < 30; i++) dias[X.data(X.num('2026-12-01') + i)] = { N0: [50, f(i), 0.1, 'p'] }; return { faixas: [1], dias }; };

test('historico.json só tem resumo por dia: nenhuma venda e nenhum nick', () => {
  assert.deepEqual(Object.keys(H).sort(), ['ate', 'dias', 'faixas', 'lidas', 'publicaAte', 'ref', 'v']); assert.deepEqual(Object.keys(H.ref).sort(), ['emenda', 'fama', 'vendas']);
  for (const [d, x] of Object.entries(H.dias)) { assert.match(d, /^\d{4}-\d\d-\d\d$/); for (const [k, p] of Object.entries(x)) { assert.match(k, /^(N|P5|S)[0-3]$/); assert.equal(p.length, 4); assert.ok(p[0] >= 8 && Number.isInteger(p[0])); assert.ok(Math.abs(p[1]) < 2.5); assert.ok(p[3] === 'p' || p[3] === 'x'); } }
  require('../js/dados.js'); require('../js/mercado.js'); require('../js/nucleo.js'); for (const c in H.ref.fama) for (const sp in H.ref.fama[c]) assert.ok(globalThis.PS.especies.has(sp), sp);
});
test('linha: preço parado fica em 100; caindo pela metade mostra perto de -50%', () => {
  const a = X.linha(falso(() => 0.3), 'N0'); assert.ok(a.pontos.every(p => Math.abs(p.v - 100) < 1e-6)); assert.ok(Math.abs(a.mudou) < 1e-9);
  const b = X.linha(falso(i => (i < 10 ? 0 : i < 20 ? -Math.LN2 * (i - 10) / 10 : -Math.LN2)), 'N0'); assert.ok(Math.abs(b.mudou + 0.5) < 0.01);
});
test('previsão: preço parado prevê zero; em queda segue só metade do ritmo', () => {
  assert.ok(Math.abs(X.previsao(falso(() => 0), 'N0').meio) < 1e-9); assert.ok(Math.abs(X.previsao(falso(i => -0.02 * i), 'N0').meio - (Math.exp(-0.07) - 1)) < 1e-6);
});
test('a prova não olha o futuro e, nos dados reais, erra menos que dizer "fica igual"', () => {
  for (const c of ['N', 'P5']) { const p = X.prova(H, c); assert.ok(p.n >= 30 && p.erro < p.parado && p.baixo < 0 && p.alto > 0); }
});
