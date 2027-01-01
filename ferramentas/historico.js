/* Sobe e desce do mercado: gera historico.json, que a página Mercado mostra.
   node ferramentas/historico.js [vendas.csv ...] [--refazer]
   Lê as vendas públicas do pokeidleguide.io (Normal e P5) e, se houver, as planilhas do jogo (P5 e Shiny). Guarda só o resumo de cada dia: nenhuma venda e nenhum nick.
   A fonte pública só mostra 30 dias. Por isso os dias já guardados ficam, e cada rodada acrescenta os novos.
   --refazer: começa do zero. Só com todas as planilhas em mãos, porque os dias sem fonte somem.
   Como compara coisas iguais: cada venda vira "pago ÷ preço da tabela de referência", que já desconta Força, IV, qualidade e level, e depois perde a fama da espécie. Sobra só o quanto o dia estava caro. */
const fs = require('node:fs'), path = require('node:path'), raiz = path.join(__dirname, '..'), arq = path.join(raiz, 'historico.json');
for (const f of ['dados', 'mercado', 'nucleo']) require('../js/' + f + '.js');
const PS = globalThis.PS, M = globalThis.PS_MERCADO, FONTE = 'https://pokeidleguide.io/data/mercado-precos/', ZERO = Array(6).fill(0), FAIXAS = [1, 300, 1000, 2000], MIN = 8;
const arg = process.argv.slice(2), refazer = arg.includes('--refazer'), csvs = arg.filter(a => !a.startsWith('--'));
const dia = t => new Date(t - 108e5).toISOString().slice(0, 10), ord = l => [...l].sort((a, b) => a - b), faixa = lv => FAIXAS.findLastIndex(x => lv >= x), num = t => Number(String(t).trim().replace(',', '.'));
const meio = l => { const o = ord(l), k = Math.floor(o.length * 0.2), m = o.slice(k, o.length - k); return m.reduce((a, b) => a + b, 0) / m.length; }; // média sem os 20% mais baratos e os 20% mais caros do dia
const letras = s => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');

const velho = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : null, novo = refazer || !velho;
const R = novo ? { vendas: M.vendas, fama: {}, emenda: 0 } : velho.ref; M.vendas = R.vendas; // a régua é sempre a mesma, mesmo quando os preços do site mudam
function residuo(f, pago) { f.alvo = PS.melhorAlvo(f); return Math.log(pago / PS.precoJusto(f).venda); }

async function publicas() {
  const pega = async u => { for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch (e) { if (i >= 2) throw new Error(u + ': ' + e.message); await new Promise(o => setTimeout(o, 1500 * (i + 1))); } };
  const ind = await pega(FONTE + 'indice.json'), nomes = Object.keys(ind.especies), l = []; let i = 0, falhas = 0;
  if (!novo && Number(ind.ate) <= (velho.publicaAte || 0)) return { l, ate: velho.publicaAte };
  await Promise.all(Array.from({ length: 12 }, async () => { while (i < nomes.length) { const s = nomes[i++]; try {
    const j = await pega(FONTE + s + '.json'), sp = PS.acharEspecie(j.especie), e = sp && PS.especies.get(sp); if (!e || e.lendario || e.exclusiva || /^Mega /.test(sp)) continue;
    for (const [lv, nota, p, iv, , unit, moeda, min] of j.vendas) {
      if (!nota || !(p >= 1 && p <= 5) || !iv || !lv || !(unit > 0)) continue; const c = p === 5 ? 'P5' : 'N'; if ((c === 'N') !== (moeda === 'o')) continue; // Normal em coins e P5 em gemas: é como a maioria negocia
      const f = { sp, p, sh: 0, iv: Array(6).fill(PS.limitar(iv / 6, 1, 32)), r: ZERO, lv }; let a = PS.Q_MIN, b = PS.Q_MAX; for (let k = 0; k < 16; k++) { const q = (a + b) / 2; if (PS.notaJogo(sp, PS.statsBase(sp, { ...f, q })) < nota) a = q; else b = q; }
      f.q = (a + b) / 2; l.push({ c, sp, b: faixa(lv), t: min * 6e4, r: residuo(f, moeda === 'o' ? unit / 6e6 : unit), fonte: 'p' });
    } } catch { falhas++; } } }));
  if (falhas > nomes.length * 0.05) throw new Error(falhas + ' de ' + nomes.length + ' espécies não baixaram'); return { l, ate: Number(ind.ate) };
}
function planilhas() {
  const l = [], vistas = new Set(); for (const a of csvs) { const t = fs.readFileSync(a, 'utf8').replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean).map(x => x.split(';')), cab = t.shift().map(x => x.trim().toLowerCase());
    for (const x of t) { const id = x.join('|'); if (vistas.has(id)) continue; vistas.add(id); const o = Object.fromEntries(cab.map((c, i) => [c, (x[i] || '').trim()])); if (/leil[ãa]o/i.test(o.item) || /^conta banida$/i.test(o.vendedor) || !/gema/i.test(o.moeda)) continue;
      const sp = PS.acharEspecie(o.item.replace(/\s+Nv\s+[\d.]+$/, '').replace(/\s*\([^)]*\)$/, '').replace(/^✨\s*|^Shiny /, '')), e = sp && PS.especies.get(sp), sh = /^(sim|yes|s|1)$/i.test(o.shiny) ? 1 : 0, p = num(o['potência']); if (!e || e.lendario || e.exclusiva || /^Mega /.test(sp) || (sh && p === 5) || (!sh && p < 5)) continue;
      const f = { sp, p, sh, q: num(o.qualidade), iv: Array(6).fill(num(o['iv total']) / 6), r: ZERO, lv: num(o['nível']) }, pago = num(o['valor unitário']); if (!(f.q > 0 && f.lv >= 1 && pago > 0 && f.iv[0] >= 1)) continue;
      l.push({ c: sh ? 'S' : 'P5', sp, b: faixa(f.lv), t: Date.parse(o.data.replace(' ', 'T') + '-03:00'), r: residuo(f, pago), fonte: 'x', de: o.vendedor, para: o.comprador }); } }
  /* venda entre contas da mesma pessoa não mostra preço: mesmo nome sem os números, vai e volta ou 3 vezes no mesmo par */
  const ida = new Set(l.map(v => v.de + '\n' + v.para)), par = new Map(), k = v => [v.de, v.para].sort().join('\n'); for (const v of l) par.set(k(v), (par.get(k(v)) || 0) + 1);
  const igual = (a, b) => { const x = letras(a), y = letras(b); if (Math.min(x.length, y.length) < 3) return false; if (x === y) return true; let i = 0; while (i < x.length && x[i] === y[i]) i++; return i >= 5 && i >= 0.6 * Math.min(x.length, y.length); };
  return l.filter(v => !(igual(v.de, v.para) || ida.has(v.para + '\n' + v.de) || par.get(k(v)) >= 3));
}

(async () => {
  const pub = await publicas(), pla = planilhas(), dias = novo ? {} : velho.dias;
  const inicio = pla.filter(v => v.c === 'P5').reduce((m, v) => Math.min(m, v.t), Infinity), P = pub.l;
  if (novo) { // fama de cada espécie: quanto ela foge da tabela, puxada para zero quando há poucas vendas
    for (const c of ['N', 'P5', 'S']) { const l = [...P, ...pla].filter(v => v.c === c), g = new Map(), e = new Map(), ch = v => v.fonte + dia(v.t) + v.b; for (const v of l) (g.get(v.sp) || g.set(v.sp, []).get(v.sp)).push(v); R.fama[c] = {};
      for (let i = 0; i < 12; i++) { for (const [sp, z] of g) { const m = z.reduce((t, v) => t + PS.limitar(v.r - (e.get(ch(v)) || 0), -2, 2), 0) / (z.length + 6); for (const v of z) v.e = v.r - m; if (z.length >= 5) R.fama[c][sp] = +m.toFixed(3); } const h = new Map(); for (const v of l) (h.get(ch(v)) || h.set(ch(v), []).get(ch(v))).push(v.e); for (const [k, z] of h) e.set(k, meio(z)); } } }
  for (const v of [...P, ...pla]) v.e = v.r - (R.fama[v.c][v.sp] || 0);
  if (novo && Number.isFinite(inicio)) { // as duas fontes de P5 se cruzam por uns 15 dias: a diferença entre elas vira a emenda
    const fim = P.reduce((m, v) => Math.max(m, v.t), 0), d = []; for (let b = 0; b < FAIXAS.length; b++) { const x = f => [f === 'p' ? P : pla][0].filter(v => v.c === 'P5' && v.b === b && v.t >= inicio && v.t <= fim).map(v => v.e), a = x('p'), c = x('x'); if (a.length > 40 && c.length > 40) d.push([meio(c) - meio(a), c.length]); } R.emenda = +(d.reduce((t, x) => t + x[0] * x[1], 0) / d.reduce((t, x) => t + x[1], 0)).toFixed(3); }
  const g = new Map(); for (const v of [...P, ...pla]) { const k = [dia(v.t), v.c, v.b, v.fonte].join(); (g.get(k) || g.set(k, []).get(k)).push(v.e + (v.c === 'P5' && v.fonte === 'p' ? R.emenda : 0)); }
  let n = 0; // a planilha vale mais que a fonte pública; da mesma fonte, fica o dia mais completo
  for (const [k, z] of [...g].sort()) { const [d, c, b, fonte] = k.split(','); if (z.length < MIN) continue; const x = [...z], m = meio(x), e = 1.4826 * ord(x.map(y => Math.abs(y - m)))[x.length >> 1] / Math.sqrt(x.length), D = (dias[d] ??= {}), a = D[c + b]; if (a && (a[3] === 'x' && fonte === 'p' || a[3] === fonte && a[0] >= z.length)) continue; D[c + b] = [x.length, +m.toFixed(3), +e.toFixed(3), fonte]; n++; }
  const H = { v: 1, ate: Object.keys(dias).sort().at(-1), publicaAte: pub.ate, faixas: FAIXAS, lidas: novo ? P.length + pla.length : (velho.lidas || 0) + pla.length + P.filter(v => v.t > (velho.publicaAte || 0)).length, ref: R, dias: Object.fromEntries(Object.entries(dias).sort()) };
  if (!n && !novo) { console.log('Histórico: nada novo.'); return; } fs.writeFileSync(arq, JSON.stringify(H) + '\n'); console.log(`historico.json: ${Object.keys(dias).length} dias, até ${H.ate}, ${n} resumos novos, emenda ${R.emenda}, ${(fs.statSync(arq).size / 1024).toFixed(0)} KB`);
})().catch(e => { console.log('ERRO no histórico: ' + e.message); process.exitCode = 1; });
