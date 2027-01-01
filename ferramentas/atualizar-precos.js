/* Refaz os preços de Normal e P5 com as vendas reais publicadas pelo pokeidleguide.io, e a lista de META com o tier do PokePocket.
   node ferramentas/atualizar-precos.js [--forcar] [--so-conferir]
   Sai com 0 = atualizou, 3 = nada novo, 2 = recusou a tabela (motivo na tela), 1 = erro. Só grava js/mercado.js, precos.json e historico.json. */
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const raiz = path.join(__dirname, '..'), arqM = path.join(raiz, 'js/mercado.js'), arqP = path.join(raiz, 'precos.json'), op = new Set(process.argv.slice(2));
for (const f of ['dados', 'mercado', 'nucleo']) require('../js/' + f + '.js');
const PS = globalThis.PS, M = globalThis.PS_MERCADO, ZERO = Array(6).fill(0), FONTE = 'https://pokeidleguide.io/data/mercado-precos/', PISCIS = 'https://iampiscis.github.io/pokepocketferramentas/';
const baixar = async u => { for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch (e) { if (i >= 2) throw new Error(u + ': ' + e.message); await new Promise(o => setTimeout(o, 1500 * (i + 1))); } };
const dataBr = ms => new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }), mediana = l => { const o = [...l].sort((a, b) => a - b); return o.length ? o[o.length >> 1] : NaN; };
class Recusa extends Error {}

/* uma venda: [level, nota, potência, IV total, qualidade, preço por unidade, moeda, minuto]. A qualidade sai da nota */
function venda(sp, x) {
  const [lv, nota, p, iv, , unit, moeda, min] = x; if (!nota || !(p >= 1 && p <= 5) || !iv || !lv || !(unit > 0)) return null;
  const f = { sp, alvo: sp, p, sh: 0, iv: Array(6).fill(PS.limitar(iv / 6, 1, 32)), r: ZERO, lv }; let a = PS.Q_MIN, b = PS.Q_MAX;
  for (let k = 0; k < 16; k++) { const q = (a + b) / 2; if (PS.notaJogo(sp, PS.statsBase(sp, { ...f, q })) < nota) a = q; else b = q; }
  f.q = (a + b) / 2; f.alvo = PS.melhorAlvo(f); const j = PS.precoJusto(f), o = moeda === 'o' ? 1 : 0;
  const cat = p === 5 ? 'P5' : 'N', G = M.vendas[cat].lv;
  return { cat, forca: j.forca, g: G ? G[0] * (lv / 1000) ** G[1] : 0, lim: G?.[2] ?? Infinity, c: (lv / 1000) ** 3, lv, o, min, unit: unit / j.fator, venda: j.venda / j.fator, y: 0 }; // sem o reforço do Normal forte, que é fixo: a curva é ajustada por baixo dele
}
/* o level multiplica o que o Pokémon já vale (lv, medido pela skill analisar-vendas) e soma a parte fixa da XP */
const comGanho = (b, g, lim) => b + g * Math.min(b, lim);
const REF = 6e6, prever = (t, v, dia) => Math.log(comGanho(Math.exp(t[0]) + Math.exp(t[1]) * v.forca ** Math.exp(t[5]), v.g, v.lim) + Math.exp(t[2]) * v.c) + t[3] * dia + t[4] * v.o;
function minimizar(f, x0, passos = 1100) { // Nelder-Mead
  let s = [x0, ...x0.map((v, i) => x0.map((w, k) => (k === i ? w + (Math.abs(w) > 0.3 ? 0.12 * Math.abs(w) : 0.06) : w)))].map(x => [f(x), x]); const n = x0.length;
  for (let it = 0; it < passos; it++) {
    s.sort((a, b) => a[0] - b[0]); if (s[n][0] - s[0][0] < 1e-7) break; const c = x0.map((_, k) => s.slice(0, n).reduce((t, x) => t + x[1][k], 0) / n), por = g => { const x = c.map((v, k) => v + g * (s[n][1][k] - v)); return [f(x), x]; };
    const r = por(-1); if (r[0] < s[0][0]) { const e = por(-2); s[n] = e[0] < r[0] ? e : r; } else if (r[0] < s[n - 1][0]) s[n] = r; else { const k = por(0.5); if (k[0] < s[n][0]) s[n] = k; else s = s.map((z, i) => { if (!i) return z; const x = z[1].map((v, w) => s[0][1][w] + 0.5 * (v - s[0][1][w])); return [f(x), x]; }); }
  }
  return s.sort((a, b) => a[0] - b[0])[0][1];
}
/* fora os absurdos dos dois lados: mais de 3 desvios da mediana entre vendas de força, level e moeda parecidos */
function cortar(l) {
  const o = [...l].sort((a, b) => a.forca - b.forca), g = new Map(); o.forEach((v, i) => { const k = [Math.floor(10 * i / o.length), [100, 300, 700, 1300, 2200, 4000].filter(x => v.lv > x).length, v.o].join(); if (!g.has(k)) g.set(k, []); g.get(k).push(v); });
  return [...g.values()].flatMap(v => { const m = mediana(v.map(x => x.y)), d = mediana(v.map(x => Math.abs(x.y - m))) * 1.4826 + 0.1; return v.filter(x => Math.abs(x.y - m) < 3 * d); });
}
const amostra = (l, n) => { if (l.length <= n) return l; let s = 7; const o = [...l]; for (let i = o.length - 1; i > 0; i--) { s = s * 16807 % 2147483647; const k = s % (i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o.slice(0, n); };
function ajustar(l, q, t0, fim) {
  const perda = t => { let s = 0; for (const v of l) { const r = v.y - prever(t, v, (v.min - fim) / 1440), a = Math.abs(r); s += (r > 0 ? q : 1 - q) * (a < 0.05 ? r * r / 0.1 : a - 0.025); } return s / l.length + 1e-3 * t[5] ** 2; };
  let t = t0; for (let i = 0; i < 3; i++) t = minimizar(perda, t); return t;
}
const paraT = (l, V) => [Math.log(l[0]), Math.log(l[1]), Math.log(l[3]), -0.01, Math.log(V.cambio / 6), Math.log(l[2])], deT = t => [Math.exp(t[0]), Math.exp(t[1]), Math.exp(t[5]), Math.exp(t[2])].map(x => +x.toPrecision(4));

async function precos() {
  const ind = await baixar(FONTE + 'indice.json'), ate = Number(ind.ate); if (!(ate > 1.7e12) || !ind.especies) throw new Error('índice em formato novo');
  if (ate <= (M.vendasAte || 0) && !op.has('--forcar')) { console.log('Preços: a fonte não tem vendas novas (' + dataBr(ate) + ').'); return false; }
  const slugs = Object.keys(ind.especies), V = [], falhas = []; let i = 0;
  await Promise.all(Array.from({ length: 12 }, async () => { while (i < slugs.length) { const s = slugs[i++]; try { const j = await baixar(FONTE + s + '.json'), sp = PS.acharEspecie(j.especie); if (sp && !PS.especies.get(sp).lendario && !/^Mega /.test(sp)) /* quem já é Mega leva a pedra no preço */ for (const x of j.vendas) { const v = venda(sp, x); if (v) V.push(v); } } catch { falhas.push(s); } } }));
  if (falhas.length > slugs.length * 0.05) throw new Error(falhas.length + ' de ' + slugs.length + ' espécies não baixaram');
  V.sort((a, b) => a.min - b.min); const fim = V.reduce((m, v) => Math.max(m, v.min), 0), novo = JSON.parse(JSON.stringify(M.vendas)), linhas = [];
  for (const [cat, minimo, max] of [['N', 15000, 12000], ['P5', 1200, 9000]]) {
    const A = M.vendas[cat], l = V.filter(v => v.cat === cat && v.min > fim - 15 * 1440); for (const v of l) v.y = Math.log(v.o ? v.unit / REF : v.unit);
    const bons = l.filter(v => v.y > Math.log(0.05)), tr = bons.filter(v => v.min <= fim - 2880), te = bons.filter(v => v.min > fim - 2880); if (bons.length < minimo || te.length < minimo / 20) throw new Recusa(cat + ': só ' + bons.length + ' vendas');
    /* teste nos 2 últimos dias, que ficam fora da conta. As duas tabelas são medidas em gemas, com o câmbio da própria tabela */
    const t = ajustar(cortar(amostra(tr, max)), 0.5, paraT(A.venda, A), fim), erro = f => Math.exp(mediana(te.map(v => Math.abs(f(v))))), eN = erro(v => v.y - prever(t, v, (v.min - fim) / 1440)), eA = erro(v => v.y - Math.log(v.venda) - v.o * Math.log(A.cambio / 6));
    linhas.push(`${cat}: ${bons.length} vendas, erro típico ${eN.toFixed(2)} vez (tabela atual ${eA.toFixed(2)})`); if (!(eN <= eA * 1.08)) throw new Recusa(linhas.at(-1) + ': a nova erra mais');
    const c = cortar(amostra(bons, max)), tv = ajustar(c, 0.5, t, fim), tc = ajustar(c, 0.3, paraT(A.compra, A), fim);
    Object.assign(novo[cat], { compra: deT(tc), venda: deT(tv), cambio: +(6 * Math.exp(tv[4])).toFixed(1) });
    const conta = (W, k, F, lv) => { const [a, b, ex, L] = W[k]; return comGanho(a + b * (F <= W.joelho ? F ** ex : W.joelho ** ex * (F / W.joelho) ** W.depois), W.lv ? W.lv[0] * (lv / 1000) ** W.lv[1] : 0, W.lv?.[2] ?? Infinity) + L * (lv / 1000) ** 3; };
    for (const F of cat === 'N' ? [20, 60, 120] : [40, 200, 600, 1500]) for (const lv of [1, 1000, 3000]) {
      const x = conta(novo[cat], 'venda', F, lv), y = conta(A, 'venda', F, lv), z = conta(novo[cat], 'compra', F, lv); if (!(z > 0 && z < x)) throw new Recusa(`${cat}: Compra não ficou abaixo da Venda`);
      if (x / y > 1.6 || x / y < 0.6) throw new Recusa(`${cat}: salto estranho, de ${y.toFixed(0)} para ${x.toFixed(0)} gemas (força ${F}, Nv ${lv})`);
    }
    { const F = cat === 'N' ? 120 : 300, k = conta(novo[cat], 'venda', F, 500) / conta(A, 'venda', F, 500); for (const n of ['justo', 'min', 'max']) if (A[n]) novo[cat][n] = A[n].map((v, i) => (i === 2 ? v : +(v * k).toPrecision(4))); } // o achado e os tetos acompanham a Venda
    if (!(novo[cat].cambio > 1 && novo[cat].cambio < 40)) throw new Recusa(cat + ': câmbio estranho');
  }
  console.log(linhas.join('\n')); if (op.has('--so-conferir')) { console.log(JSON.stringify(novo)); return false; }
  let s = fs.readFileSync(arqM, 'utf8'); const trocar = (re, por) => { if (!re.test(s)) throw new Error('js/mercado.js mudou de formato: ' + re); s = s.replace(re, por); };
  trocar(/globalThis\.PS_MERCADO\.vendas=\{.*\};/, () => 'globalThis.PS_MERCADO.vendas=' + JSON.stringify(novo) + ';'); trocar(/PS_MERCADO=\{ate:'[^']+',(vendasAte:\d+,)?/, `PS_MERCADO={ate:'${dataBr(ate)}',vendasAte:${ate},`);
  trocar(/[\d.]+ vendas publicadas pelo pokeidleguide\.io, de [\d/]+ a [\d/]+/, `${V.length.toLocaleString('pt-BR')} vendas publicadas pelo pokeidleguide.io, de ${dataBr(ate - 30 * 864e5).slice(0, 5)} a ${dataBr(ate)}`); fs.writeFileSync(arqM, s); return true;
}
async function meta() {
  const P = JSON.parse(fs.readFileSync(arqP, 'utf8')), antes = JSON.stringify(P.meta), t = await baixar(PISCIS + 'tier/tier.json'), em = Date.parse(t.geradoEm), pvp = {};
  if (em > (P.meta.pvpEm || 0)) { for (const f of t.janelas.semana.tiers) for (const x of f.itens) if (PS.especies.has(x.nome) && x.usoTopo > 0 && x.usoTopo <= 100) pvp[x.nome] = x.usoTopo; if (Object.keys(pvp).length >= 15) Object.assign(P.meta, { pvp, pvpEm: em, ate: dataBr(em) }); }
  const f = await baixar(PISCIS + 'farm/farm.json').catch(() => null); if (f && Number(f.geradoEm) > (P.meta.huntEm || 1795823211201)) { const h = {}; for (const j of f.jogadores) if (j.pk && PS.especies.has(j.pk.nome) && !PS.especies.get(j.pk.nome).exclusiva) h[j.pk.nome] = (h[j.pk.nome] || 0) + 1; const l = Object.entries(h).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]); if (l.length >= 5) Object.assign(P.meta, { hunt: Object.fromEntries(l), huntEm: Number(f.geradoEm) }); }
  if (JSON.stringify(P.meta) === antes || op.has('--so-conferir')) { console.log('META: nada novo.'); return false; }
  fs.writeFileSync(arqP, JSON.stringify(P) + '\n'); console.log('META: ' + Object.keys(P.meta.pvp).length + ' formas no PvP, de ' + P.meta.ate + '.'); return true;
}
(async () => {
  let a = false, b = false, saida = 0; try { a = await precos(); } catch (e) { console.log((e instanceof Recusa ? 'RECUSADO: ' : 'ERRO nos preços: ') + e.message); saida = e instanceof Recusa ? 2 : 1; }
  try { b = await meta(); } catch (e) { console.log('ERRO no META: ' + e.message); saida ||= 1; }
  let c = false; if (!saida && !op.has('--so-conferir')) try { const t = execFileSync(process.execPath, [path.join(__dirname, 'historico.js')], { encoding: 'utf8' }).trim(); console.log(t); c = t.startsWith('historico.json:'); } catch (e) { console.log('Histórico não atualizado: ' + (e.stdout || e.message).trim()); } // o sobe e desce é à parte: falhou, os preços seguem
  if (a || b) console.log(execFileSync(process.execPath, [path.join(__dirname, 'precos.js'), ...(b ? ['--meta'] : [])], { encoding: 'utf8' }).trim());
  process.exitCode = saida || (a || b || c ? 0 : 3);
})();
