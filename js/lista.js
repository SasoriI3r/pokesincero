/* Ofertas do mercado, a parte sem tela: abre listas (CSV, PokeGarimpo, JSON antigo), avalia cada anúncio e acha os melhores.
   Roda no navegador e no Node (ver tests/). Uma oferta crua é { f, v, t, id, exato, ivt, meta, lido }:
   f é a ficha de sempre; v, o vendedor; t, quando foi vista; lido, os números que já vieram prontos num CSV sem os seis IVs. */
globalThis.PS_LISTA = (() => {
  'use strict';
  const PS = globalThis.PS, COLUNAS_IV = ['iv_hp', 'iv_atk', 'iv_def', 'iv_spatk', 'iv_spdef', 'iv_spd'];
  const LIDOS = ['forca', 'nota', 'compra', 'venda', 'lucro', 'pve', 'pvp', 'hp']; // ordem do texto guardado: só acrescente no fim
  const numero = v => { const t = String(v ?? '').trim().replace(',', '.'), n = Number(t); return t && Number.isFinite(n) ? n : null; };

  /* ---------- CSV ---------- */
  function linhas(txt) {
    txt = String(txt).replace(/^\ufeff/, ''); const cab = txt.slice(0, (txt + '\n').indexOf('\n')), sep = cab.split(';').length > cab.split(',').length ? ';' : ',';
    const out = []; let r = [], c = '', aspas = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (aspas) { if (ch !== '"') c += ch; else if (txt[i + 1] === '"') { c += '"'; i++; } else aspas = false; }
      else if (ch === '"') aspas = true; else if (ch === sep) { r.push(c); c = ''; }
      else if (ch === '\n') { r.push(c.replace(/\r$/, '')); out.push(r); r = []; c = ''; } else c += ch;
    }
    if (c || r.length) { r.push(c); out.push(r); }
    return out.filter(l => l.length > 1);
  }
  const sim = v => /^(1|sim|true|s|yes)$/i.test(String(v ?? '').trim());
  /* sem os seis IVs, a Força entrega o IV do ataque: é o único que dá aquele número. O resto do total se divide igual */
  function ivsPelaForca(f, ivt, forca) {
    const at = PS.indicesAtaque(f.alvo), n = at.length; let melhor = null, dif = Infinity;
    if (forca) for (let v = 1; v <= 32; v += 1 / n) { const d = Math.abs(PS.forca100({ ...f, iv: Array(6).fill(v) }) - forca); if (d < dif) { dif = d; melhor = v; } }
    const resto = melhor == null || dif > 2 ? null : (ivt - melhor * n) / (6 - n);
    return resto == null || resto < 1 || resto > 32 ? null : f.iv.map((_, i) => (at.includes(i) ? melhor : resto));
  }
  /* devolve { itens, fora, nomes }: fora são as linhas que não deu para ler, nomes são as espécies desconhecidas. null: não é um CSV de ofertas */
  function lerCsv(txt) {
    const l = linhas(txt), cab = (l.shift() || []).map(x => x.trim().toLowerCase()), tem = n => cab.includes(n);
    if (!tem('pokemon') || !tem('preco') || !tem('potencia') || !tem('qualidade')) return null;
    const itens = new Map(), nomes = new Set(); let fora = 0;
    for (const r of l) {
      const x = {}; cab.forEach((k, i) => (x[k] = r[i])); const sp = PS.acharEspecie(x.pokemon), p = numero(x.potencia), q = numero(x.qualidade), lv = numero(x.nivel), iv = COLUNAS_IV.map(k => numero(x[k]));
      const exato = iv.every(v => v >= 1 && v <= 32), ivt = numero(x.iv_total) || (exato ? iv.reduce((a, b) => a + b) : 0);
      if (!sp || !(p >= 1 && p <= 5) || !q || !(lv >= 1) || !(ivt >= 6 && ivt <= 192)) { fora++; if (!sp && x.pokemon) nomes.add(x.pokemon); continue; }
      const f = PS.sanear({ sp, alvo: x.forma_final || x.alvo, p, q, sh: sim(x.shiny) ? 1 : 0, iv: exato ? iv : Array(6).fill(ivt / 6), r: ['hp', 'atk', 'def', 'spatk', 'spdef', 'spd'].map(k => numero(x['refino_' + k]) || 0), lv, preco: numero(x.preco), moeda: /^c/i.test(x.moeda || '') ? 'c' : 'g', aoe: sim(x.aoe) ? 1 : 0, zm: sim(x.zmove) ? 1 : 0 });
      const t = Date.parse(String(x.visto || x.data_hora || '').replace(' ', 'T')), o = { f, v: String(x.vendedor || '').trim(), t: Number.isFinite(t) ? t : 0, id: String(x.id_anuncio || '').trim(), exato, ivt };
      if (tem('meta')) o.meta = sim(x.meta) ? 1 : 0;
      if (!exato) {
        const n = { forca: x.forca, nota: x.nota_sincera, compra: x.compra, venda: x.venda, lucro: x.lucro, pve: x.poder_pve, pvp: x.poder_pvp, hp: x.hp_combate }; for (const k in n) n[k] = numero(n[k]);
        f.iv = ivsPelaForca(f, ivt, n.forca) || Array(6).fill(ivt / 6); if (n.forca && n.compra && n.venda && n.nota != null) o.lido = n;
      }
      itens.set(chave(o), o); // o mesmo anúncio de novo: vale a última vez que foi visto
    }
    return { itens: [...itens.values()], fora, nomes: [...nomes] };
  }
  const chave = o => o.id || [PS.paraLink({ ...o.f, iv: o.f.iv.map(Math.round), preco: null }), o.v].join('~');

  /* o CSV que o site baixa volta inteiro: tem os seis IVs, o refino e o número do anúncio */
  const CAB = ['visto', 'pokemon', 'forma_final', 'shiny', 'potencia', 'qualidade', 'nivel', 'iv_total', ...COLUNAS_IV, 'preco', 'moeda', 'vendedor', 'avaliacao', 'compra', 'venda', 'lucro', 'nota_sincera', 'forca', 'poder_pve', 'poder_pvp', 'hp_combate', 'investimento_total', 'meta', 'id_anuncio', 'refino_hp', 'refino_atk', 'refino_def', 'refino_spatk', 'refino_spdef', 'refino_spd', 'aoe', 'zmove'];
  function paraCsv(l) {
    const cel = v => { v = String(v ?? ''); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, dia = t => (t ? new Date(t).toLocaleString('sv-SE') : '');
    return '\ufeff' + CAB.join(',') + '\n' + l.map(({ o, j }) => [dia(o.t), o.f.sp, o.f.alvo, o.f.sh, o.f.p, o.f.q, o.f.lv, o.ivt, ...(o.exato ? o.f.iv : Array(6).fill('')), o.f.preco, o.f.moeda === 'c' ? 'coins' : 'gemas', o.v, j.rotulo, Math.round(j.compra), Math.round(j.venda), j.lucro, j.nota.toFixed(1), j.forca, j.pve, j.pvp, j.hp, j.custo, j.meta ? 1 : 0, o.id, ...o.f.r, o.f.aoe, o.f.zm].map(cel).join(',')).join('\n') + '\n';
  }

  /* ---------- texto curto: é como a lista vem no link do PokeGarimpo e como fica guardada no navegador ----------
     1!linha!linha…   linha = ficha~vendedor~segundos em base 36~anúncio~marcas~números lidos
     marcas: e = IVs exatos, m = META, o = off-meta. Sem o e, o IV total vem depois: "m128" */
  const proteger = t => String(t || '').replace(/[%~!]/g, c => '%' + c.charCodeAt(0).toString(16)), soltar = t => { try { return decodeURIComponent(t || ''); } catch { return t; } };
  const paraTexto = l => '1!' + l.map(o => [PS.paraLink({ ...o.f, iv: o.f.iv.map(Math.round) }), proteger(o.v), o.t ? Math.round(o.t / 1000).toString(36) : '', proteger(o.id), (o.meta == null ? '' : o.meta ? 'm' : 'o') + (o.exato ? 'e' : o.ivt), o.lido ? LIDOS.map(k => o.lido[k] ?? '').join(':') : ''].join('~').replace(/~+$/, '')).join('!');
  function deTexto(txt) {
    const [versao, ...l] = String(txt || '').split('!'); if (versao !== '1') return null;
    return l.map(x => {
      const [ficha, v, t, id, marcas = '', lido] = x.split('~'), f = PS.deLink(ficha); if (!f) return null;
      const exato = marcas.includes('e'), ivt = exato ? f.iv.reduce((a, b) => a + b) : PS.limitar(parseInt(marcas.replace(/\D/g, ''), 10) || 96, 6, 192), o = { f, v: soltar(v).slice(0, 60), t: (parseInt(t, 36) || 0) * 1000, id: soltar(id).slice(0, 40), exato, ivt };
      if (/[mo]/.test(marcas)) o.meta = marcas.includes('m') ? 1 : 0;
      if (lido) { const n = lido.split(':'); o.lido = {}; LIDOS.forEach((k, i) => (o.lido[k] = numero(n[i]))); if (!(o.lido.forca > 0 && o.lido.compra > 0 && o.lido.venda > 0) || o.lido.nota == null) delete o.lido; }
      if (!exato) f.iv = (o.lido && ivsPelaForca(f, ivt, o.lido.forca)) || Array(6).fill(ivt / 6);
      return o;
    }).filter(Boolean);
  }

  /* ---------- META: vale para a linha toda, do Larvitar ao Mega Tyranitar ---------- */
  function usoNoMeta(sp, M) {
    if (!M) return null; let pvp = 0, hunt = 0;
    for (const n of PS.destinos(sp)) { pvp = Math.max(pvp, M.pvp[n] || 0); hunt = Math.max(hunt, M.hunt[n] || 0); }
    return { pvp, hunt };
  }

  /* ---------- avaliação de um anúncio: a mesma escada de preço do resto do site, com as regras de quem revende ---------- */
  /* quanto se paga num P5 da mesma forma com essa Força, no mesmo level: a régua para saber se um shiny forte está barato */
  function comoP5(f, forca) {
    const g = t => ({ sp: f.sp, alvo: f.alvo, p: 5, sh: 0, q: PS.Q_MIN + t * (PS.Q_MAX - PS.Q_MIN), iv: Array(6).fill(1 + 31 * t), r: [0, 0, 0, 0, 0, 0], lv: f.lv }); let a = 0, b = 1;
    if (PS.forca100(g(1)) > forca) for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (PS.forca100(g(m)) < forca) a = m; else b = m; }
    return PS.precoJusto(g(b)).compra;
  }
  const VENDA_EM_COINS = 0.85; // a comissão em coins é de 15%
  function avaliar(o, conf = {}, META = null) {
    const { f, lido } = o, cat = PS.categoria(f), especie = PS.especies.get(f.alvo), c = PS.precoJusto(f, conf), coins = f.moeda === 'c', at = PS.indicesAtaque(f.alvo), n = conf.nivelPoder;
    const cambio = coins ? PS.MERCADO.vendas[cat === 'N' ? 'N' : 'P5'].cambio * 1e6 : 1, uso = usoNoMeta(f.sp, META), luta = n || !lido?.pve ? PS.luta(n ? { ...f, lv: n } : f) : lido;
    const j = { cat, coins, forca: lido?.forca ?? PS.forca100(f), nota: lido?.nota ?? PS.notaCategoria(f.alvo, f).nota, compra: lido?.compra ?? c.compra * cambio, venda: lido?.venda ?? c.venda * cambio, conjunto: PS.poder100(f),
      jogo: PS.notaJogo(f.sp, PS.statsBase(f.sp, f)), pve: luta.pve, pvp: luta.pvp, hp: luta.hp, ivAtq: PS.ivAtaque(f), at, tipos: especie.tipos, outland: PS.especies.get(f.sp).exclusiva, uso, meta: o.meta != null ? Boolean(o.meta) : Boolean(uso && (uso.pvp || uso.hunt)), nivel: 0, rotulo: 'Sem preço', lucro: null, gemas: null, custo: null };
    const forte = PS.MERCADO.vendas.N.forte, muitoForte = cat === 'N' && Boolean(forte) && j.forca >= forte.de; j.teto = lido ? j.venda * (cat === 'N' && !muitoForte ? 1 : c.teto / c.venda) : c.teto * cambio;
    /* sem os seis IVs nem a Força, só dá para afirmar que é banguela quando nem no melhor caso o IV do ataque chega a 16 */
    j.banguela = o.exato || lido ? j.ivAtq < 16 : (o.ivt - (6 - at.length)) / at.length < 16;
    j.tanque = Boolean(o.exato && (f.iv[0] + f.iv[2] + f.iv[4]) / 3 >= 26); j.cor = PS.corForca(f.alvo, cat, j.forca);
    j.itens = PS.itensDoBuild(f, conf).filter(x => x.conta); const extra = j.itens.reduce((t, x) => t + x.total, 0) + (f.extra || 0);
    if (!(f.preco > 0)) return j;
    j.gemas = PS.emGemas(f, conf); j.custo = Math.round(j.gemas + extra);
    const sobra = v => (coins ? v * VENDA_EM_COINS : PS.liquido(v)), r = PS.conferirTm(PS.julgarPreco(f.preco, j.compra, j.venda, sobra(j.venda), 100 * cambio, j.teto, sobra(j.compra)), f.preco, c, cambio, sobra); j.nivel = r.nivel; j.lucro = r.lucro; j.lucroG = r.lucro / cambio;
    if (j.banguela && !f.sh) j.nivel = cat === 'N' ? Math.min(j.nivel, 2) : j.nivel >= 5 && r.ganho >= 4 ? j.nivel : Math.min(j.nivel, 2); // difícil de revender: só passa muito barato
    else if (!coins && r.lucro > 0 && ((f.p === 5 && f.preco <= 5) || (f.sh && f.preco <= Math.min(350, c.piso * 0.7)))) j.nivel = 6; // preço que quase nunca aparece
    if (f.sh && !j.outland && j.forca >= 650) { j.p5 = comoP5(f, j.forca); j.forte = j.gemas <= j.p5 && j.nivel >= 2; } // barato perto de um P5, e também sem passar do que os próprios shiny vendem
    if (muitoForte && j.nivel >= 2) j.forte = true; // vende bem acima da mediana
    j.rotulo = j.forte && j.nivel < 5 ? (f.sh ? 'Forte e barato' : 'Normal forte') : PS.NIVEIS[j.nivel]; return j;
  }

  /* ---------- quem vence quem ----------
     Entre os da mesma forma final (shiny com shiny, comum com comum), "há melhor" quando outro custa igual ou menos sem perder em Força, conjunto nem level. */
  function marcarMelhores(l) {
    const grupos = new Map(); for (const x of l) { x.vence = null; x.grupo = 1; if (x.j.gemas == null) continue; const k = x.o.f.alvo + x.o.f.sh; grupos.has(k) ? grupos.get(k).push(x) : grupos.set(k, [x]); }
    for (const g of grupos.values()) {
      g.sort((a, b) => a.j.gemas - b.j.gemas);
      g.forEach(x => { x.grupo = g.length; for (const y of g) { if (y.j.gemas > x.j.gemas) break; if (y !== x && y.j.forca >= x.j.forca && y.j.conjunto >= x.j.conjunto && y.o.f.lv >= x.o.f.lv && (y.j.gemas < x.j.gemas || y.j.forca > x.j.forca || y.j.conjunto > x.j.conjunto || y.o.f.lv > x.o.f.lv)) { x.vence = y; break; } } });
    }
    return l;
  }
  /* ---------- o mesmo Pokémon anunciado de novo ----------
     Os seis IVs, a qualidade, a potência e o shiny não mudam: iguais, é o mesmo Pokémon, ainda que tenha evoluído, upado ou trocado de dono.
     Sem os seis IVs, exige linha evolutiva, IV total e também a mesma Força ou o mesmo vendedor. Na dúvida, não junta.
     Devolve chave do anúncio -> todos os anúncios dele, do mais novo ao mais antigo. Quem não se repete não entra */
  function repetidos(itens) {
    const jeito = ({ f, ivt }) => [f.sh, f.p, f.q.toFixed(3), ivt].join('|'), linha = o => PS.destinos(o.f.sp).slice().sort()[0], grupos = new Map(), parciais = [];
    const forca = o => (o.lido ? o.lido.forca : o.exato ? PS.forca100(o.f) : null);
    for (const o of itens) { if (!o.t) continue; if (!o.exato) { parciais.push(o); continue; } const k = jeito(o), l = grupos.get(k) || grupos.set(k, []).get(k), g = l.find(x => x[0].f.iv.every((v, i) => v === o.f.iv[i])); if (g) g.push(o); else l.push([o]); }
    const mesmo = (a, b) => linha(a) === linha(b) && ((a.v && a.v === b.v) || (a.f.alvo === b.f.alvo && forca(a) != null && forca(a) === forca(b)));
    for (const o of parciais) { const k = jeito(o), l = grupos.get(k) || grupos.set(k, []).get(k), g = l.filter(x => x.some(y => mesmo(o, y))); if (g.length === 1) g[0].push(o); else l.push([o]); }
    const r = new Map();
    for (const l of grupos.values()) for (const g of l) if (g.length > 1) { g.sort((a, b) => b.t - a.t || (Number(b.id) || 0) - (Number(a.id) || 0)); for (const o of g) r.set(chave(o), g); }
    return r;
  }
  return { repetidos, lerCsv, paraCsv, paraTexto, deTexto, avaliar, marcarMelhores, chave, usoNoMeta };
})();
