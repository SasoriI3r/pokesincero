/* Analisa a planilha de vendas que o jogo exporta (Mercado > tabela de preços) e confere os preços do PokeSincero.
   node analisar.js vendas.csv [mais vendas.csv] [--ivs candidatos.csv ...] [--gravar]
   --ivs: CSVs com os seis IVs (candidatos, PokeSincero). A planilha do jogo só traz o IV total; quando o mesmo Pokémon aparece aqui, a Força fica exata.
   --gravar: escreve em js/mercado.js o que o relatório recomenda e refaz precos.json. Sem ele, só mostra.
   O relatório não traz nenhum nick: pode ir para o manual e para o chat. */
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const RAIZ = path.resolve(__dirname, '../../../..'); for (const f of ['dados', 'mercado', 'nucleo', 'lista']) require(path.join(RAIZ, 'js', f + '.js'));
const PS = globalThis.PS, L = globalThis.PS_LISTA, M = globalThis.PS_MERCADO;
const arg = process.argv.slice(2), GRAVAR = arg.includes('--gravar'), corte = arg.indexOf('--ivs'), vendas = (corte < 0 ? arg : arg.slice(0, corte)).filter(a => a !== '--gravar'), comIvs = corte < 0 ? [] : arg.slice(corte + 1).filter(a => a !== '--gravar');
const num = t => Number(String(t).trim().replace(',', '.')), int = v => Math.round(v).toLocaleString('pt-BR'), vez = v => v.toFixed(2).replace('.', ',');
const ord = l => [...l].sort((a, b) => a - b), pct = (l, p) => { const o = ord(l), k = (o.length - 1) * p, i = Math.floor(k); return o.length ? o[i] + (o[Math.min(i + 1, o.length - 1)] - o[i]) * (k - i) : NaN; }, med = l => pct(l, 0.5), parte = (l, f) => l.length ? Math.round(100 * l.filter(f).length / l.length) : 0;
const NOME = { N: 'Normal', P5: 'P5', S: 'Shiny', SP5: 'Shiny P5' }, ZERO = Array(6).fill(0), linhaDe = sp => [...PS.destinos(sp)].sort()[0];

/* ---------- leitura ---------- */
const COL = ['data', 'item', 'moeda', 'valor unitário', 'vendedor', 'comprador', 'nível', 'shiny', 'nota', 'iv total', 'potência', 'qualidade'];
function ler(arq) {
  const l = fs.readFileSync(arq, 'utf8').replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean).map(x => x.split(';')), cab = l.shift().map(x => x.trim().toLowerCase()), falta = COL.filter(c => !cab.includes(c));
  if (falta.length) throw new Error(path.basename(arq) + ': não é a planilha de vendas do jogo. Faltam as colunas ' + falta.join(', '));
  return l.map(r => Object.fromEntries(cab.map((c, i) => [c, (r[i] || '').trim()])));
}
const indice = new Map(), anuncios = [];
for (const a of comIvs) { const r = L.lerCsv(fs.readFileSync(a, 'utf8')); if (!r) throw new Error(path.basename(a) + ': não é um CSV de anúncios'); for (const o of r.itens) if (o.exato) { anuncios.push(o); const k = [o.f.p, o.f.sh, o.f.q.toFixed(3), o.ivt].join(); (indice.get(k) || indice.set(k, []).get(k)).push(o); } }
const V = [], fora = {}, vistas = new Set(); let leilao = 0, coins = 0;
for (const arq of vendas) for (const r of ler(arq)) {
  const id = Object.values(r).join('|'); if (vistas.has(id)) continue; vistas.add(id); // duas planilhas podem se sobrepor
  if (/leil[ãa]o/i.test(r.item) || /^conta banida$/i.test(r.vendedor)) { leilao++; continue; } if (!/gema/i.test(r.moeda)) { coins++; continue; }
  const nome = r.item.replace(/\s+Nv\s+[\d.]+$/, '').replace(/\s*\([^)]*\)$/, '').replace(/^✨\s*|^Shiny /, ''), sp = PS.acharEspecie(nome); if (!sp) { fora[nome] = (fora[nome] || 0) + 1; continue; }
  if (PS.especies.get(sp).lendario) continue; const f = { sp, p: num(r['potência']), sh: /^(sim|yes|s|1)$/i.test(r.shiny) ? 1 : 0, q: num(r.qualidade), iv: Array(6).fill(num(r['iv total']) / 6), r: ZERO, lv: num(r['nível']) }, nota = num(r.nota), preco = num(r['valor unitário']);
  if (!(f.p >= 1 && f.p <= 5 && f.q > 0 && f.lv >= 1 && preco > 0 && f.iv[0] >= 1)) { fora['(linha incompleta)'] = (fora['(linha incompleta)'] || 0) + 1; continue; }
  f.alvo = PS.melhorAlvo(f); let exato = false;
  const iguais = (indice.get([f.p, f.sh, f.q.toFixed(3), num(r['iv total'])].join()) || []).filter(o => linhaDe(o.f.sp) === linhaDe(sp) && Math.abs(PS.notaJogo(sp, PS.statsBase(sp, { ...f, iv: o.f.iv })) - nota) <= 0.0011);
  if (new Set(iguais.map(o => o.f.iv.join())).size === 1) { exato = true; f.iv = iguais[0].f.iv; f.alvo = PS.melhorAlvo(f); }
  const j = PS.precoJusto(f), cat = PS.categoria(f); V.push({ f, cat, exato, preco, y: Math.log(preco), t: Date.parse(r.data.replace(' ', 'T')), de: r.vendedor, para: r.comprador, ivt: num(r['iv total']), j, lj: Math.log(j.forca), cub: (f.lv / 1000) ** 3, mega: /^Mega /.test(sp) ? 1 : 0, outland: PS.especies.get(sp).exclusiva, forca: PS.forca100(f), ns: PS.notaCategoria(f.alvo, f).nota });
}
if (!V.length) throw new Error('nenhuma venda legível');
const FIM = V.reduce((m, v) => Math.max(m, v.t), 0), INI = V.reduce((m, v) => Math.min(m, v.t), Infinity), dia = t => new Date(t).toLocaleDateString('pt-BR'); for (const v of V) v.d = (v.t - FIM) / 864e5;

/* ---------- contas ligadas: venda entre contas da mesma pessoa não mostra preço ---------- */
const ord2 = l => [...l].sort((a, b) => a.t - b.t), letras = s => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
function comum(a, b) { let m = 0, ant = []; for (let i = 0; i < a.length; i++) { const at = []; for (let k = 0; k < b.length; k++) if (a[i] === b[k]) { at[k] = (ant[k - 1] || 0) + 1; if (at[k] > m) m = at[k]; } ant = at; } return m; }
const parecido = (a, b) => { const x = letras(a), y = letras(b), n = Math.min(x.length, y.length); if (n < 3) return false; if (x === y) return true; const k = comum(x, y); return k >= 5 && k >= 0.6 * n; };
{ const ida = new Map(), par = new Map(), soma = (m, k) => m.set(k, (m.get(k) || 0) + 1); for (const v of V) { soma(ida, v.de + '\n' + v.para); soma(par, [v.de, v.para].sort().join('\n')); }
  for (const v of V) { v.nome = parecido(v.de, v.para); v.volta = v.de !== v.para && ida.has(v.para + '\n' + v.de); v.rep = par.get([v.de, v.para].sort().join('\n')) >= 3; } }
/* uma pessoa pode ter até 4 contas: junto as de mesmo nome num grupo e repito as buscas entre grupos. Pega quem vende por uma conta e recebe de volta por outra */
{ const nomes = [...new Set(V.flatMap(v => [v.de, v.para]))], pai = new Map(nomes.map(n => [n, n])), raiz = n => { while (pai.get(n) !== n) n = pai.get(n); return n; }, ini = new Map(), igual = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a === b || (i >= 5 && i >= 0.75 * Math.max(a.length, b.length)); };
  for (const n of nomes) { const s = letras(n); if (s.length >= 4) (ini.get(s.slice(0, 4)) || ini.set(s.slice(0, 4), []).get(s.slice(0, 4))).push([n, s]); }
  for (const g of ini.values()) for (let i = 0; i < g.length; i++) for (let k = i + 1; k < g.length; k++) if (igual(g[i][1], g[k][1])) { const a = raiz(g[i][0]), b = raiz(g[k][0]); if (a !== b) pai.set(a, b); }
  const ida = new Set(), par = new Map(), dono = new Map(), chave = v => [v.gd, v.gp].sort().join('\n');
  for (const v of V) { v.gd = raiz(v.de); v.gp = raiz(v.para); ida.add(v.gd + '\n' + v.gp); par.set(chave(v), (par.get(chave(v)) || 0) + 1); }
  for (const v of ord2(V)) { const k = [linhaDe(v.f.sp), v.ivt, v.f.p, v.f.sh, v.f.q.toFixed(3)].join(), h = dono.get(k) || dono.set(k, new Set()).get(k); v.retorno = h.has(v.gp); h.add(v.gd); } // o mesmo Pokémon voltou para quem já o tinha vendido
  for (const v of V) { const antes = v.nome || v.volta || v.rep; v.grupo = !antes && (v.gd === v.gp || ida.has(v.gp + '\n' + v.gd) || par.get(chave(v)) >= 3 || v.retorno); v.ligada = antes || v.grupo; } }
let sorte = 7; const acaso = n => (sorte = sorte * 16807 % 2147483647) % n, embaralhar = l => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const k = acaso(i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o; };
const mistura = embaralhar(V.map(v => v.para)), porAcaso = V.filter((v, i) => parecido(v.de, mistura[i])).length;

/* ---------- a conta: preço = (piso + fator × força^expoente) × ganho do level + level × (level ÷ 1000)³ + pedra, mexendo por dia ---------- */
function minimizar(f, x0, passos = 900) { // Nelder-Mead
  let s = [x0, ...x0.map((v, i) => x0.map((w, k) => (k === i ? w + (Math.abs(w) > 0.3 ? 0.1 * Math.abs(w) : 0.05) : w)))].map(x => [f(x), x]); const n = x0.length;
  for (let it = 0; it < passos; it++) {
    s.sort((a, b) => a[0] - b[0]); if (s[n][0] - s[0][0] < 1e-8) break; const c = x0.map((_, k) => s.slice(0, n).reduce((t, x) => t + x[1][k], 0) / n), por = g => { const x = c.map((v, k) => v + g * (s[n][1][k] - v)); return [f(x), x]; }, r = por(-1);
    if (r[0] < s[0][0]) { const e = por(-2); s[n] = e[0] < r[0] ? e : r; } else if (r[0] < s[n - 1][0]) s[n] = r; else { const k = por(0.5); if (k[0] < s[n][0]) s[n] = k; else s = s.map((z, i) => { if (!i) return z; const x = z[1].map((v, w) => (v + s[0][1][w]) / 2); return [f(x), x]; }); }
  }
  return s.sort((a, b) => a[0] - b[0])[0][1];
}
function prever(t, v, meio) { return Math.log((Math.exp(t[0]) + Math.exp(t[1] + t[2] * (v.lj - meio))) * (1 + Math.exp(t[6]) * (v.f.lv / 1000) ** t[7]) + Math.exp(t[3]) * v.cub + (v.mega ? Math.exp(t[4]) : 0)) + t[5] * v.d; }
/* fixo = { dia, lv }: o quanto o mercado anda por dia e o ganho do level saem uma vez só, de todas as vendas limpas; as outras contas usam os mesmos */
function ajustar(l, q, t0, meio, fixo) {
  const monta = t => (fixo ? [...t, fixo.dia, ...fixo.lv] : t), livre = fixo ? t0.slice(0, 5) : t0, perda = p => { const t = monta(p); let s = 0; for (const v of l) { const r = v.y - prever(t, v, meio), a = Math.abs(r); s += (r > 0 ? q : 1 - q) * (a < 0.05 ? r * r / 0.1 : a - 0.025); } return s / l.length + 1e-4 * p.reduce((x, y, i) => x + (y - livre[i]) ** 2, 0); };
  let t = livre; for (let i = 0; i < 4; i++) t = minimizar(perda, t); return monta(t);
}
const erroDe = e => Math.exp(med(e.map(Math.abs))), vies = e => Math.exp(med(e));

const rel = [], diz = t => rel.push(t), grava = {};
diz(`# Vendas de ${dia(INI)} a ${dia(FIM)}\n\n${int(V.length)} vendas em gemas: ${Object.keys(NOME).filter(c => V.some(v => v.cat === c)).map(c => `${int(V.filter(v => v.cat === c).length)} de ${NOME[c]}`).join(', ')}.${leilao ? ` ${leilao} do Leilão dos Banidos ficaram de fora.` : ''}${coins ? ` ${int(coins)} em coins ficaram de fora.` : ''}${Object.keys(fora).length ? ` Não reconheci ${Object.entries(fora).slice(0, 5).map(([k, n]) => k + ' (' + n + ')').join(', ')}.` : ''}`);
diz(comIvs.length ? `${int(V.filter(v => v.exato).length)} têm os seis IVs, achados nos anúncios.` : '**Sem os seis IVs:** nenhuma lista de anúncios foi passada em --ivs. A Força sai do IV médio e fica menos certa; não recomendo gravar.');
const lig = V.filter(v => v.ligada); diz(`\n## Contas ligadas\n- Nome parecido: ${int(V.filter(v => v.nome).length)} (por acaso seriam ${porAcaso})\n- Vai e volta entre as mesmas contas: ${V.filter(v => v.volta).length}\n- 3 ou mais vendas no mesmo par: ${V.filter(v => v.rep).length}\n- Entre grupos de contas (até 4 da mesma pessoa) ou o mesmo Pokémon de volta: ${V.filter(v => v.grupo).length}\n- Fora da conta: ${lig.length} vendas, ${parte(V, v => v.ligada)}% das vendas e ${Math.round(100 * lig.reduce((t, v) => t + v.preco, 0) / V.reduce((t, v) => t + v.preco, 0))}% das gemas\n- Quanto pagam em relação à Venda: nome parecido ${vez(vies(V.filter(v => v.nome).map(v => v.y - Math.log(v.j.venda))) || 0)} vez; as outras ${vez(vies(V.filter(v => !v.ligada).map(v => v.y - Math.log(v.j.venda))))}`);

/* preço absurdo: mais de 3 desvios longe das vendas de Força e level parecidos. Pega a troca de gemas que o nome das contas não entrega */
function cortar(l) {
  const o = [...l].sort((a, b) => a.forca - b.forca), g = new Map(), r = v => v.y - Math.log(v.j.venda); o.forEach((v, i) => { const k = [Math.floor(5 * i / o.length), [300, 1200, 2500, 3800].filter(x => v.f.lv > x).length].join(); (g.get(k) || g.set(k, []).get(k)).push(v); });
  return [...g.values()].flatMap(z => { const m = med(z.map(r)), d = med(z.map(v => Math.abs(r(v) - m))) * 1.4826 + 0.1; return z.filter(v => Math.abs(r(v) - m) < 3 * d); });
}
for (const cat of ['P5', 'S', 'N']) {
  const todas = V.filter(v => v.cat === cat && !v.ligada && !v.outland), l = cortar(todas); if (l.length < 300) { if (todas.length) diz(`\n## ${NOME[cat]}\nSó ${todas.length} vendas: pouco para medir.`); continue; }
  const ex = l.filter(v => v.exato && !v.mega), base = ex.length >= 500 ? ex : l.filter(v => !v.mega), exatas = base === ex, treino = exatas ? l.filter(v => v.exato || v.mega) : l, e = v => v.y - Math.log(v.j.venda);
  diz(`\n## ${NOME[cat]}\n${int(l.length)} vendas limpas, sem Outland e sem ${todas.length - l.length} de preço absurdo perto das parecidas; ${exatas ? int(ex.length) + ' com os seis IVs' : 'seis IVs em só ' + ex.length + ', então uso o IV médio'}.`);
  const tab = (t, campo, faixas) => { diz(`\n| ${t} | vendas | metade fechou entre | valor central | pago ÷ Venda | acima da Venda |\n|---|---|---|---|---|---|`); const b = base.filter(v => campo === 'lv' || v.f.lv <= 300); for (let i = 0; i + 1 < faixas.length; i++) { const z = b.filter(v => { const x = campo === 'lv' ? v.f.lv : v[campo]; return x >= faixas[i] && x < faixas[i + 1]; }); if (z.length >= 5) diz(`| ${int(faixas[i])} a ${faixas[i + 1] > 1e8 ? 'mais' : int(faixas[i + 1])} | ${z.length} | ${int(pct(z.map(v => v.preco), 0.25))} e ${int(pct(z.map(v => v.preco), 0.75))} | ${int(med(z.map(v => v.preco)))} | ${vez(vies(z.map(e)))} | ${parte(z, v => v.preco > v.j.venda)}% |`); } };
  tab('Nota sincera, até Nv 300', 'ns', [0, 1, 2, 3, 4, 5, 6, 7, 10.1]); tab('Força, até Nv 300', 'forca', cat === 'S' ? [300, 400, 500, 600, 700, 800, 900, 2000] : [100, 200, 250, 300, 350, 400, 450, 500, 550, 600, 900]); tab('Nível', 'lv', [1, 100, 500, 1500, 3000, 6000, 1e9]);
  { const z = base.filter(v => v.f.lv <= 200), x = z.map(v => v.forca), mx = pct(z.map(v => v.preco), 0.97), n = z.length, reg = (xs, ys) => { const a = med(xs); let b = [med(ys), 0.01]; b = minimizar(t => xs.reduce((s, q, i) => { const r = Math.abs(ys[i] - t[0] - t[1] * (q - a)); return s + (r < 0.5 ? r * r : r - 0.25); }, 0) / n, b); return q => b[0] + b[1] * (q - a); };
    if (n > 100) { const f = reg(x, z.map(v => v.y)), k = f(1) - f(0), xm = x.reduce((a, b) => a + b) / n, ys = z.map(v => Math.min(v.preco, mx)), ym = ys.reduce((a, b) => a + b) / n, b = x.reduce((s, q, i) => s + (q - xm) * (ys[i] - ym), 0) / x.reduce((s, q) => s + (q - xm) ** 2, 0); diz(`\n**Exponencial?** Dobra a cada ${Math.round(Math.log(2) / k)} de Força. Erro típico: exponencial ${vez(erroDe(z.map(v => v.y - f(v.forca))))} vez, linha reta ${vez(erroDe(z.map(v => v.y - Math.log(Math.max(1, ym + b * (v.forca - xm))))))}.`); } }

  /* o quanto o mercado anda por dia sai de todas as vendas: as que têm os seis IVs se concentram nos dias em que alguém gravou anúncios */
  const meio = med(l.map(v => v.lj)), t0 = [Math.log(Math.max(3, pct(l.map(v => v.preco), 0.03) * 0.8)), Math.log(med(l.map(v => v.preco))), 1.35, Math.log(cat === 'N' ? 10 : cat === 'P5' ? 25 : 45), Math.log(cat === 'S' ? 5000 : 900), 0, -1, 0.7];
  const g0 = ajustar(l, 0.5, t0, meio), andou = g0[5], fixo = { dia: andou, lv: [Math.log(+Math.exp(g0[6]).toFixed(2)), +g0[7].toFixed(2)] }, temMega = l.filter(v => v.mega).length;
  /* prova com vendas que ficam fora da conta, em 5 partes */
  treino.push(...l.filter(v => v.f.lv >= 3000 && !treino.includes(v))); // de level alto há poucas: entram todas
  const parteDe = new Map(embaralhar(treino).map((v, i) => [v, i % 5])), novo = []; for (let k = 0; k < 5; k++) { const t = ajustar(treino.filter(v => parteDe.get(v) !== k), 0.5, t0, meio, fixo); for (const v of treino) if (parteDe.get(v) === k) novo.push([v, v.y - prever(t, v, meio)]); }
  const T = (n, z) => { if (z.length > 7) diz(`| ${n} | ${z.length} | ${vez(erroDe(z.map(([v]) => e(v))))} | ${vez(vies(z.map(([v]) => e(v))))} | ${vez(erroDe(z.map(x => x[1])))} | ${vez(vies(z.map(x => x[1])))} |`); };
  diz(`\n| conferência | vendas | erro de hoje | pago ÷ Venda hoje | erro da conta nova | pago ÷ Venda nova |\n|---|---|---|---|---|---|`); T('todas', novo); T('nota 5 ou mais', novo.filter(([v]) => v.ns >= 5)); T('já é Mega', novo.filter(([v]) => v.mega)); const fraca = pct(l.map(v => v.forca), 0.5), alto = novo.filter(([v]) => v.f.lv >= 3000), altoFraco = alto.filter(([v]) => v.forca < fraca); T('Nv 3.000 ou mais', alto); T('Nv 3.000 ou mais, Força da metade de baixo', altoFraco);
  const E = [erroDe(novo.map(([v]) => e(v))), erroDe(novo.map(x => x[1]))], topo = novo.filter(([v]) => v.ns >= 5), vt = topo.length > 30 ? vies(topo.map(([v]) => e(v))) : 1, justo = parte(base, v => v.preco <= v.j.teto), noLevel = altoFraco.length > 30 && erroDe(altoFraco.map(x => x[1])) < 0.95 * erroDe(altoFraco.map(([v]) => e(v))), centro = E[1] < E[0] * 0.97 || Math.abs(Math.log(vt)) > 0.12 || noLevel;
  diz(`\nO preço anda ${(100 * (Math.exp(7 * andou) - 1)).toFixed(0)}% por semana. Hoje ${parte(base, v => v.preco < v.j.compra)}% fecham abaixo da Compra (o certo é 30%), ${parte(base, v => v.preco < v.j.venda)}% abaixo da Venda (50%) e ${justo}% até o Justo (75%).`);

  const curva = q => { const t = ajustar(treino, q, t0, meio, fixo); return { v: [Math.exp(t[0]), Math.exp(t[1] - t[2] * meio), t[2], Math.exp(t[3])].map(x => +x.toPrecision(4)), pedra: Math.exp(t[4]) }; }, C = curva(0.3), D = curva(0.5), J = curva(0.75), A = curva(0.12);
  /* espécies que fogem da curva, puxadas para 1 quando há poucas vendas */
  const LV = [+Math.exp(fixo.lv[0]).toFixed(2), fixo.lv[1]], vale = (c, v) => (c.v[0] + c.v[1] * Math.exp(v.lj) ** c.v[2]) * (1 + LV[0] * v.cub ** (LV[1] / 3)) + c.v[3] * v.cub + (v.mega ? c.pedra : 0), g = new Map(); for (const v of l) (g.get(v.f.alvo) || g.set(v.f.alvo, []).get(v.f.alvo)).push(v.y - Math.log(vale(D, v)) - andou * v.d);
  const formas = Object.fromEntries([...g].filter(([, z]) => z.length >= 25).map(([k, z]) => [k, +Math.exp(med(z) * z.length / (z.length + 15)).toFixed(2)]).filter(([, x]) => Math.abs(x - 1) >= 0.08).sort());
  diz(`\nConta nova: compra ${JSON.stringify(C.v)}, venda ${JSON.stringify(D.v)}, justo ${JSON.stringify(J.v)}, min ${JSON.stringify(A.v)}, ganho do level ${JSON.stringify(LV)}${temMega > 30 ? `, pedra ${[C, D, J].map(x => Math.round(x.pedra)).join(' / ')} (${temMega} já Mega)` : ''}.${Object.keys(formas).length ? ' Espécies fora da curva: ' + Object.entries(formas).map(([k, x]) => k + ' ' + vez(x)).join(', ') + '.' : ''}`);
  const sobe = [0.01, 0.5, 0.99].every(p => { const v = { lj: pct(l.map(x => x.lj), p), cub: 0.001, mega: 0 }; return vale(C, v) < vale(D, v) && vale(D, v) < vale(J, v); });
  if (!exatas) diz('**Recomendação: não gravar.** Faltam vendas com os seis IVs.');
  else if (!sobe) diz('**Recomendação: não gravar.** Compra, Venda e Justo se cruzaram; confira os dados.');
  else if (centro) { diz(`**Recomendação: trocar a conta do ${NOME[cat]}.** ${E[1] < E[0] * 0.97 ? `O erro cai de ${vez(E[0])} para ${vez(E[1])} vez.` : noLevel ? 'Os de level alto e Força baixa estão com preço errado.' : `Os de nota 5 ou mais fecham a ${vez(vt)} vez a Venda de hoje.`}`); grava[cat] = { lv: LV, compra: C.v, venda: D.v, justo: J.v, min: A.v, formas }; if (temMega >= 100) grava[cat].pedra = [C, D, J].map(x => Math.round(x.pedra / 50) * 50); }
  else if (justo < 68 || justo > 82) { diz('**Recomendação: manter Compra e Venda, trocar só o Justo.**'); grava[cat] = { justo: J.v }; }
  else diz('**Recomendação: manter.** As vendas confirmam os preços de hoje.');

  const na = anuncios.filter(o => PS.categoria(o.f) === cat && o.f.moeda === 'g' && o.f.preco && o.t >= INI && o.t <= FIM && !PS.especies.get(o.f.sp).exclusiva);
  if (na.length > 300) { const vendeu = new Set(V.map(v => [v.de, v.preco, v.ivt, v.f.q.toFixed(3)].join('|'))); diz(`\n| anúncio pede, em vezes a Venda | dos anúncios | vendeu pelo preço | nota 5 ou mais: vendeu |\n|---|---|---|---|`);
    const z = na.map(o => ({ r: o.f.preco / PS.precoJusto(o.f).venda, n: PS.notaCategoria(o.f.alvo, o.f).nota, ok: vendeu.has([o.v, o.f.preco, o.ivt, o.f.q.toFixed(3)].join('|')) })), c = [0, 0.5, 1, 1.5, 2, 3, 5, 10, Infinity]; for (let i = 0; i + 1 < c.length; i++) { const w = z.filter(x => x.r >= c[i] && x.r < c[i + 1]), u = w.filter(x => x.n >= 5); if (w.length) diz(`| ${vez(c[i])} a ${c[i + 1] === Infinity ? 'mais' : vez(c[i + 1])} | ${parte(z, x => w.includes(x))}% | ${parte(w, x => x.ok)}% | ${u.length > 9 ? parte(u, x => x.ok) + '% de ' + u.length : '—'} |`); } }
}
{ const z = V.filter(v => v.cat === 'SP5' && !v.ligada); if (z.length) diz(`\n## Shiny P5\n${z.length} vendas, pouco para medir. Pago ÷ Venda: ${z.map(v => vez(v.preco / v.j.venda)).join(', ')}.`); }
console.log(rel.join('\n'));

if (GRAVAR) {
  if (!Object.keys(grava).length) { console.log('\nNada para gravar.'); process.exit(0); }
  const arq = path.join(RAIZ, 'js/mercado.js'), novo = JSON.parse(JSON.stringify(M.vendas)), pedra = { ...M.pedra }; let s = fs.readFileSync(arq, 'utf8');
  for (const [cat, x] of Object.entries(grava)) { const { pedra: p, formas, ...c } = x; novo[cat] = { ...(cat === 'S' ? { joelho: 100000, depois: 1, cambio: M.vendas.P5.cambio } : {}), ...novo[cat], ...c }; if (cat === 'S' && formas) novo.S.formas = formas; if (p) pedra[cat === 'S' ? 'shiny' : 'comum'] = p; }
  const troca = (re, por) => { if (!re.test(s)) throw new Error('js/mercado.js mudou de formato: ' + re); s = s.replace(re, () => por); };
  troca(/globalThis\.PS_MERCADO\.vendas=\{.*\};/, 'globalThis.PS_MERCADO.vendas=' + JSON.stringify(novo) + ';'); troca(/globalThis\.PS_MERCADO\.pedra=\{.*\};/, 'globalThis.PS_MERCADO.pedra=' + JSON.stringify(pedra) + ';'); troca(/PS_MERCADO=\{ate:'[^']+'/, `PS_MERCADO={ate:'${dia(FIM)}'`);
  fs.writeFileSync(arq, s); console.log('\nGravado em js/mercado.js: ' + Object.keys(grava).join(', ') + '. ' + execFileSync(process.execPath, [path.join(RAIZ, 'ferramentas/precos.js')], { encoding: 'utf8' }).trim());
}
