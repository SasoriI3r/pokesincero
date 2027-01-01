/* Núcleo de cálculo do PokeSincero. Sem DOM: roda no navegador e no Node (ver tests/). */
(() => {
  'use strict';
  const STATS = ['HP', 'ATK', 'DEF', 'SP.ATK', 'SP.DEF', 'SPD'];
  const EXPOENTE = [0.95, 0.8, 0.8, 0.8, 0.8, 0.95]; // peso da qualidade em cada stat
  const BONUS_POTENCIA = [0, 0.05, 0.1, 0.25, 1];    // P1 a P5
  const MULT_SHINY = 3, MULT_LENDARIO = 4;
  const Q_MIN = 0.8, Q_MAX = 1.8, IV_MAX = 32, LEVEL_MAX = 1e7, REFINO_MAX = 9999;
  const LEVEL_TOPO = 20000; // alcance inicial do controle deslizante; cresce sozinho com o que for digitado

  const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
  const norm = n => String(n || '').toLowerCase().replace('♀', 'f').replace('♂', 'm')
    .replace(/^shiny /, '').replace(/[^a-z0-9]/g, '');

  const especies = new Map(), porNorm = new Map();
  for (const [nome, arte, base, tipos, ataque, lendario, exclusiva] of globalThis.PS_ESPECIES) {
    especies.set(nome, { nome, arte, base, tipos: tipos.split('/'), ataque, lendario: !!lendario, exclusiva: !!exclusiva,
      mega: /^(Mega|Primal) /.test(nome) });
    porNorm.set(norm(nome), nome);
  }
  porNorm.set('nidoranm', 'Nidoran Male').set('nidoranf', 'Nidoran Female'); // ♂ e ♀
  const evolucoes = globalThis.PS_EVOLUCOES;
  const acharEspecie = n => porNorm.get(norm(n)) || null;

  /* ---------- stats ---------- */
  const mult = (p, shiny) => (1 + BONUS_POTENCIA[p - 1]) * (shiny ? MULT_SHINY : 1);
  /* valor sem arredondar, no level 100 */
  const bruto = (base, iv, refino, q, i, m) => (base + refino + 2 * iv) * Math.pow(q, EXPOENTE[i]) * m;

  function statsBase(nome, f) {
    const e = especies.get(nome), m = mult(f.p, f.sh) * (e.lendario ? MULT_LENDARIO : 1);
    return e.base.map((b, i) => Math.round(bruto(b, f.iv[i], f.r[i], f.q, i, m)));
  }
  function statsNoLevel(nome, f, lv = f.lv) {
    const e = especies.get(nome), m = mult(f.p, f.sh) * (e.lendario ? MULT_LENDARIO : 1);
    return e.base.map((b, i) => Math.round(bruto(b, f.iv[i], f.r[i], f.q, i, m) * lv / 100));
  }

  /* ---------- nota do jogo ---------- */
  const rep = v => Array(6).fill(v);
  const soma = (base, iv, q, p, sh) => base.reduce((s, b, i) => s + Math.round(bruto(b, iv, 0, q, i, mult(p, sh))), 0);
  const REF = { min: soma(rep(80), 1, Q_MIN, 1, false), max: soma(rep(80), IV_MAX, Q_MAX, 5, true) };
  const mil3 = v => Math.round(v * 1000) / 1000;
  function escore(s) { // escala logarítmica em relação a uma espécie de base 80
    const v = limitar(s, REF.min, REF.max), lo = Math.log(REF.min), hi = Math.log(REF.max);
    return mil3(limitar(10 * (Math.log(v) - lo) / (hi - lo), 0, 10)) / 10;
  }
  function notaJogo(nome, st) {
    const e = especies.get(nome);
    if (e.lendario) return null;
    const min = escore(soma(e.base, 1, Q_MIN, 1, false));
    const max = Math.max(min, escore(soma(e.base, IV_MAX, Q_MAX, 5, true)));
    if (max <= min) return 0;
    return mil3(10 * (limitar(escore(st.reduce((a, b) => a + b, 0)), min, max) - min) / (max - min));
  }

  /* ---------- números do card do jogo, conferidos com uma ficha real (ver tests/) ---------- */
  const levelPvp = lv => (lv <= 150 ? lv : 150 * Math.pow(lv / 150, 0.45)); // acima de 150, o PvP ranqueado comprime o level
  /* Poder no PvE e no PvP: dano do golpe mais forte × HP de combate × defesa média. Golpe: { poder, segundos }.
     Toda última evolução tem golpe de 600 a cada 60 s; o Z-Move vale 2.800 na caça e 1.800 no PvP, também a cada 60 s. */
  function poderDeLuta(nome, f, lv, golpe = 600) {
    const l = Math.max(1, Math.round(lv)), [hp, atk, def, spa, spd] = statsNoLevel(nome, f, l);
    return Math.max(1, Math.round((2 * l / 5 + 2) * golpe * Math.max(atk, spa) / 50 / 60 * Math.max(24, 12 * hp) * ((def + spd) / 2) / 1e7));
  }
  const formaFinal = nome => !(globalThis.PS_EVOLUCOES[nome]);
  function card(f) {
    const st = statsBase(f.sp, f), hp = statsNoLevel(f.sp, f)[0], pvp = Math.round(levelPvp(f.lv));
    return { nota: notaJogo(f.sp, st), hpCombate: Math.max(24, 12 * hp), levelPvp: pvp,
      pve: formaFinal(f.sp) ? poderDeLuta(f.sp, f, f.lv) : null, pvp: formaFinal(f.sp) ? poderDeLuta(f.sp, f, pvp) : null,
      ranking: Math.round(10 * escore(st.reduce((a, b) => a + b, 0)) * f.lv) };
  }

  /* ---------- nota sincera: linear, sem SPD e sem o ataque não usado ---------- */
  const indicesAtaque = nome => [...especies.get(nome).ataque].map(k => (k === 'A' ? 1 : 3));
  const compor = (nome, v) => {
    const at = indicesAtaque(nome), forca = at.reduce((s, i) => s + v[i], 0) / at.length;
    const resistencia = (2 * v[0] + v[2] + v[4]) / 4;
    return { geral: (3 * forca + 4 * resistencia) / 7, forca, resistencia };
  };
  const limites = nome => { // pior e melhor valor possível de cada stat, sem refino
    const e = especies.get(nome), k = e.lendario ? MULT_LENDARIO : 1;
    return e.base.map((b, i) => [Math.round(bruto(b, 1, 0, Q_MIN, i, k)), Math.round(bruto(b, IV_MAX, 0, Q_MAX, i, 6 * k))]);
  };
  function notaSincera(nome, st) {
    const l = limites(nome);
    return compor(nome, st.map((v, i) => limitar(10 * (v - l[i][0]) / (l[i][1] - l[i][0]), 0, 10)));
  }
  /* Poder: a Nota sincera em escala absoluta, no level 100. Dentro de uma forma, a ordem é sempre a mesma da nota;
     entre formas diferentes, permite comparar. Sem o teto de 10, para o refino acima do máximo continuar contando. */
  function poder(nome, st) {
    const l = limites(nome), n = compor(nome, st.map((v, i) => (v - l[i][0]) / (l[i][1] - l[i][0]))).geral;
    const min = compor(nome, l.map(x => x[0])).geral, max = compor(nome, l.map(x => x[1])).geral;
    return min + n * (max - min);
  }

  /* ---------- Nota sincera por categoria ----------
     Só contam o ataque que a forma usa (peso 3), HP (2), DEF (1) e SP.DEF (1): 7 partes. SPD e o ataque não usado ficam de fora.
     Cada categoria tem a própria régua: 0,0 é o pior nascimento possível daquela forma na categoria; 10,0, o melhor. */
  const CATEGORIAS = {
    N: { nome: 'Normal', curto: 'N', sh: 0, pmin: 1, pmax: 4 }, P5: { nome: 'P5', curto: 'P5', sh: 0, pmin: 5, pmax: 5 },
    S: { nome: 'Shiny', curto: '✦', sh: 1, pmin: 1, pmax: 4 }, SP5: { nome: 'Shiny P5', curto: '✦P5', sh: 1, pmin: 5, pmax: 5 }
  };
  const categoria = f => (f.sh ? (f.p === 5 ? 'SP5' : 'S') : f.p === 5 ? 'P5' : 'N');
  const ficha = (nome, p, sh, q, iv) => ({ sp: nome, alvo: nome, p, q, sh, iv, r: [0, 0, 0, 0, 0, 0], lv: 100 });
  const poderDe = f => poder(f.alvo, statsBase(f.alvo, f));
  const reguas = new Map();
  function regua(nome, cat) { // [pior, melhor] Poder possível da forma na categoria
    const k = cat + nome; let r = reguas.get(k);
    if (!r) { const c = CATEGORIAS[cat]; r = [poderDe(ficha(nome, c.pmin, c.sh, Q_MIN, Array(6).fill(1))), poderDe(ficha(nome, c.pmax, c.sh, Q_MAX, Array(6).fill(IV_MAX)))]; reguas.set(k, r); }
    return r;
  }
  function notaCategoria(nome, f, p = poder(nome, statsBase(nome, f))) {
    const cat = categoria(f), [a, b] = regua(nome, cat);
    return { cat, nota: limitar(10 * (p - a) / (b - a), 0, 10) };
  }
  /* "top 3%": sorteia nascimentos com as chances do próprio jogo e vê quantos são melhores. Uma amostra por categoria e porte da forma. */
  const CHANCE_Q = [[0.8, 0.9, 5], [0.9, 1, 5], [1, 1.1, 34.03846], [1.1, 1.2, 20], [1.2, 1.3, 10], [1.3, 1.4, 10], [1.4, 1.5, 10], [1.5, 1.6, 5], [1.7, 1.8, 0.67308], [1.8, 1.8, 0.28846]];
  const CHANCE_P = [0.75, 0.94, 0.99, 1]; // P1 a P4, pela frequência no mercado
  const amostras = new Map();
  function topo(nome, cat, nota) {
    const b = especies.get(nome).base, k = cat + Math.round((b[0] + b[2] + b[4]) / 60); let l = amostras.get(k);
    if (!l) {
      let s = 9973; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, c = CATEGORIAS[cat], [lo, hi] = regua(nome, cat); l = new Float32Array(600);
      for (let i = 0; i < 600; i++) {
        let x = R() * 100, q = 1; for (const [qa, qb, ch] of CHANCE_Q) { if ((x -= ch) <= 0) { q = qa + R() * (qb - qa); break; } }
        const y = R(), p = c.pmax === 5 ? 5 : 1 + CHANCE_P.findIndex(v => y <= v);
        l[i] = 10 * (poderDe(ficha(nome, p, c.sh, q, Array.from({ length: 6 }, () => 1 + Math.floor(R() * 32)))) - lo) / (hi - lo);
      }
      l.sort(); amostras.set(k, l);
    }
    let a = 0, z = l.length; while (a < z) { const m = (a + z) >> 1; if (l[m] <= nota) a = m + 1; else z = m; }
    return Math.max(0.1, 100 * (l.length - a) / l.length); // em %
  }

  function avaliar(f) {
    const nome = f.alvo || f.sp, base = statsBase(nome, f), lv = statsNoLevel(nome, f), c = compor(nome, lv);
    return { nome, base, lv, jogo: notaJogo(nome, base), sincera: notaSincera(nome, base), cat: notaCategoria(nome, f, poder(nome, base)),
      poder: { geral: poder(nome, base) * f.lv / 100, forca: c.forca, resistencia: c.resistencia },
      soma: lv.reduce((a, b) => a + b, 0), ataque: indicesAtaque(nome) };
  }
  /* Força: média dos ataques que a forma usa, sem level (como a Calculadora do jogo mostra) */
  const forca100 = f => { const n = f.alvo || f.sp, s = statsBase(n, f), at = indicesAtaque(n); return Math.round(at.reduce((t, i) => t + s[i], 0) / at.length); };
  /* a Força só diz algo comparada com o que aquela forma alcança naquela versão (Normal, P5, Shiny ou Shiny P5): [Mín, Máx], sem refino */
  const faixas = new Map();
  function faixaForca(nome, cat) {
    const k = cat + nome; let l = faixas.get(k);
    if (!l) { const c = CATEGORIAS[cat]; l = [forca100(ficha(nome, c.pmin, c.sh, Q_MIN, Array(6).fill(1))), forca100(ficha(nome, c.pmax, c.sh, Q_MAX, Array(6).fill(IV_MAX)))]; faixas.set(k, l); }
    return l;
  }
  /* 0 (cinza, o Mín) a 9 (rosa, a um passo do Máx) */
  const corForca = (nome, cat, v) => { const [a, b] = faixaForca(nome, cat); return limitar(Math.floor(10 * (v - a) / (b - a)), 0, 9); };
  /* números de luta da forma final no level atual; o Z-Move entra se o Pokémon já tem */
  const luta = f => { const n = f.alvo || f.sp; return { hp: Math.max(24, 12 * statsNoLevel(n, f)[0]), pve: poderDeLuta(n, f, f.lv, f.zm ? 2800 : 600), pvp: poderDeLuta(n, f, Math.round(levelPvp(f.lv)), f.zm ? 1800 : 600) }; };
  const poder100 = f => poder(f.alvo || f.sp, statsBase(f.alvo || f.sp, f));
  /* level em que x alcança o Poder que y tem hoje (o Poder é proporcional ao level) */
  const levelDeEmpate = (x, y) => Math.ceil(y.lv * poder100(y) / poder100(x));

  /* ---------- evoluções ---------- */
  /* formas que o usuário pode escolher: as Megas e também a última evolução, para quem não vai gastar com a pedra */
  const destinos = nome => (especies.get(nome).mega ? [nome] : [...new Set([...opcoes(nome), ...(evolucoes[nome] || [nome])])]);
  const guardadas = new Map(); // varre a lista de espécies uma vez por nome
  function opcoes(nome) { let l = guardadas.get(nome); if (!l) guardadas.set(nome, (l = calcularOpcoes(nome))); return l; }
  function calcularOpcoes(nome) {
    if (especies.get(nome).mega) return [nome];
    const finais = evolucoes[nome] || [nome];
    return [...new Set(finais.flatMap(x => {
      const m = [...especies.keys()].filter(n => n.replace(/ [XYZ]$/, '') === 'Mega ' + x || n === 'Primal ' + x);
      return m.length ? m : [x];
    }))];
  }
  /* a nota é relativa a cada espécie, então a escolha entre evoluções usa o Poder */
  const melhorAlvo = f => opcoes(f.sp).reduce((m, n) => (poder100({ ...f, alvo: n }) > poder100({ ...f, alvo: m }) ? n : m));

  /* ---------- mercado ---------- */
  /* Itens que faltam para o Pokémon ficar pronto. conf: { itens: { chave: preço }, build: { evo, mega, aoe, zm } } */
  const ITENS = globalThis.PS_ITENS, DUAS = new Set(globalThis.PS_DUAS_EVOLUCOES);
  const precoItem = (k, conf) => conf?.itens?.[k] ?? ITENS.itens[k].preco;
  /* quanto o level vale, em gemas: segue a XP total do jogo, que cresce ao cubo */
  const precoLevel = (lv, conf) => (conf?.level ?? ITENS.level) * (lv / 1000) ** 3;
  function itensDoBuild(f, conf) {
    const l = [], por = (grupo, k, qtd) => l.push({ grupo, k, nome: ITENS.itens[k].nome, qtd, total: qtd * precoItem(k, conf), conta: Boolean(conf?.build?.[grupo]) });
    if (f.sh && evolucoes[f.sp]) por('evo', 'shinyStone', DUAS.has(f.sp) ? 2 : 1); // shiny só evolui com Shiny Stone, uma por evolução
    if (/^Mega /.test(f.alvo) && !/^Mega /.test(f.sp)) por('mega', f.sh ? 'megaShiny' : 'mega', 1);
    if (!f.aoe) por('aoe', 'aoe', 1);
    if (!f.zm) por('zm', 'zm', 1);
    const alvo = conf?.alvoLv || 0; if (alvo > f.lv) l.push({ grupo: 'lv', k: 'level', nome: 'Level até ' + alvo.toLocaleString('pt-BR'), qtd: 1, total: Math.round(precoLevel(alvo, conf) - precoLevel(f.lv, conf)), conta: Boolean(conf?.build?.lv) });
    return l;
  }
  const custoBuild = (f, conf) => itensDoBuild(f, conf).reduce((t, x) => t + (x.conta ? x.total : 0), 0) + (f.extra || 0);
  const emGemas = (f, conf) => (f.preco == null ? null : f.moeda === 'c' ? f.preco / (conf?.coins || ITENS.coinsPorGema) : f.preco);
  const classe = f => CATEGORIAS[categoria(f)].nome;

  /* O preço não cresce em linha reta: cresce com a 5ª potência da força (10% mais forte vale uns 60% mais) e com o cubo do level. */
  const MERCADO = globalThis.PS_MERCADO;
  /* preço justo, em gemas, sem contar item nenhum:
     compra = pague até isso; venda = dá para pedir isso; de e ate = o que os anúncios parecidos pedem.
     conhecida: a forma aparece bastante no mercado. Normal, Shiny P5 e lendário raro têm poucos anúncios: saem da mesma curva, como estimativa. */
  function precoJusto(f, conf) {
    /* o anúncio custa o mesmo para quem vai ou não fazer a Mega: o preço sai sempre da forma mais forte que ele pode ter */
    if (f.alvo && !especies.get(f.alvo).mega && opcoes(f.alvo)[0] !== f.alvo) f = { ...f, alvo: melhorAlvo({ ...f, sp: f.alvo }) };
    const M = MERCADO, nome = f.alvo || f.sp, cat = categoria(f), fama = M.formas[nome], cubo = (Math.max(1, f.lv) / 1000) ** 3, x = conf?.ajuste || {}, fator = M.fator[cat];
    const forca = Math.exp(M.a + M.poder * Math.log(poder100(f)) + (f.sh ? M.shiny : 0) + (M.pos + (f.sh ? M.posShiny : 0)) * posicaoForca(f)) * (fama || 1);
    const lv25 = (conf?.level ?? ITENS.level) / ITENS.level * cubo, [pc, pv, pt] = (/^Mega /.test(f.sp) && M.pedra?.[f.sh ? 'shiny' : 'comum']) || [0, 0, 0]; // já é Mega: a pedra colocada entra no preço
    /* AoE e Z-Move já aplicados valem uma parte do que custam, maior quanto melhor o Pokémon. Como nenhuma venda mostra quem tem, na Compra entra só metade disso */
    const discos = (f.aoe ? precoItem('aoe', conf) : 0) + (f.zm ? precoItem('zm', conf) : 0), tm = discos && M.tm ? discos * limitar(M.tm[0] + M.tm[1] * (notaCategoria(nome, f).nota - 2.5), M.tm[2], 1) : 0;
    /* quanto pagar e quanto pedir, sem AoE nem Z-Move. Comprar: do achado até a Compra. Vender: da Compra, que sai rápido, até o preço que 1 em cada 4 ainda paga */
    const faixas = (o, compra, venda) => ({ comprar: [Math.min(compra * 0.9, (o.min || o.compra * 0.6) + pc * 0.8), compra], vender: [compra, Math.max(venda, (o.teto || o.venda) + (V?.justo ? pt : pv), (o.max || 0) + pv)] });
    const V = M.vendas[f.sh ? 'S' : cat], sai = o => { const compra = o.compra + pc, venda = o.venda + pv; return { ...o, compra: compra + tm / 2, venda: venda + tm, teto: (o.teto || o.venda) + (V?.justo ? pt : pv) + tm, pede: o.pede + pv + tm, de: o.de + pv + tm, ate: o.ate + pv + tm, pedra: pv, tm, semTm: { compra, venda }, ...faixas(o, compra, venda), forca, banguela: banguela(f) }; };
    if (V) { // direto das vendas reais. No Shiny, poucas espécies fogem da curva (V.formas), e o piso é o que a pessoa vê no Mercado
      const g = ex => (forca <= V.joelho ? forca ** ex : V.joelho ** ex * (forca / V.joelho) ** V.depois), rf = V.forte?.reforco, ramo = (v, a, b) => limitar((v - a) / (b - a), 0, 1), so = (V.formas?.[nome] || 1) * (rf ? 1 + rf[0] * ramo(forca100(f), rf[1], rf[2]) * ramo(f.lv, rf[3], rf[4]) * ramo(f.lv, rf[6], rf[5]) : 1);
      /* o level vale de dois jeitos: multiplica o que o Pokémon já vale (V.lv) e soma a parte fixa da XP. Por isso, num fraco ele rende bem menos */
      const ganho = V.lv ? V.lv[0] * (f.lv / 1000) ** V.lv[1] * (cubo ? lv25 / cubo : 1) : 0, sobe = b => b + ganho * Math.min(b, V.lv?.[2] ?? Infinity), conta = ([a, b, ex, l]) => (sobe(a + b * g(ex)) + l * lv25) * so, level = conta(V.venda) - (V.venda[0] + V.venda[1] * g(V.venda[2])) * so;
      if (f.sh) {
        const p = x.piso || M.piso.shiny, venda = Math.max(p, conta(V.venda) * (x.venda || 1)), pede = Math.max(venda * 1.15, forca + M.nivel * cubo);
        return sai({ compra: Math.max(p * 0.75, conta(V.compra) * (x.compra || 1)), venda, teto: Math.max(venda, conta(V.justo) * (x.venda || 1)), min: V.min && conta(V.min) * (x.compra || 1), pede, level, de: Math.max(p, pede * M.faixa[0]), ate: Math.max(p * 1.3, pede * M.faixa[1]), piso: p, conhecida: f.p < 5 });
      }
      const compra = conta(V.compra), venda = conta(V.venda), pede = Math.max(venda * 1.15, forca + (cat === 'N' ? M.nivelNormal : M.nivel) * cubo);
      return sai({ compra, venda, teto: V.justo && !especies.get(nome).exclusiva ? Math.max(venda, conta(V.justo)) : V.forte && forca100(f) >= V.forte.de ? (V.max ? Math.max(venda, conta(V.max)) : venda * V.forte.teto) : venda, min: V.min && conta(V.min), max: V.max && conta(V.max), pede, level, de: pede * M.faixa[0], ate: pede * M.faixa[1], piso: V.venda[0], fator: so, conhecida: true });
    }
    const level = M.levelShiny * lv25, p = x.piso || M.piso.shiny, pede = Math.max(p, forca + M.nivel * cubo);
    return sai({ compra: Math.max(p * 0.75, forca * fator[0] * (x.compra || 1) + level), venda: Math.max(p, forca * fator[1] * (x.venda || 1) + level), pede, level, de: Math.max(p, pede * M.faixa[0]), ate: Math.max(p * 1.3, pede * M.faixa[1]), piso: p, conhecida: Boolean(fama) && f.p < 5 });
  }
  /* posição da Força entre o Mín e o Máx da versão, de 0 a 1. O Normal é medido na régua do P5: quem procura Força compara com ele, e o investimento é o mesmo */
  const posicaoForca = f => { const [a, b] = faixaForca(f.alvo || f.sp, f.sh ? categoria(f) : 'P5'); return limitar((forca100(f) - a) / (b - a), 0, 1); };
  /* IV do ataque que a forma final usa: a média, quando usa os dois. Banguela é quem nasceu sem dano: menos de 16, a metade do máximo */
  const ivAtaque = f => { const at = indicesAtaque(f.alvo || f.sp); return at.reduce((t, i) => t + f.iv[i], 0) / at.length; };
  const banguela = f => ivAtaque(f) < 16;
  /* comissão do jogo na venda de Pokémon em gemas, por faixas */
  const liquido = v => v - Math.ceil(Math.min(v, 500) * 0.13 + Math.min(Math.max(v - 500, 0), 4500) * 0.1 + Math.max(v - 5000, 0) * 0.075);
  const NIVEIS = ['Sem base', 'Caro', 'Justo', '', 'Vale conferir', 'Compre', 'Imperdível'];
  /* Vale conferir pede folga: mesmo revendendo pelo preço de Compra, o mais baixo dos justos, ainda sobram 10% depois da comissão (base).
     mesma escada no site e na extensão. ganho = lucro ÷ preço, vendendo pelo preço justo de venda e já sem a comissão */
  function julgarPreco(preco, compra, venda, livre = liquido(venda), minimo = 100, teto = venda, base = liquido(compra)) {
    const lucro = Math.floor(livre - preco), ganho = livre / preco - 1;
    const nivel = ganho >= 10 && lucro >= minimo ? 6 : ganho >= 2 && lucro >= minimo ? 5 : preco <= base * 0.9 ? 4 : preco <= teto ? 2 : 1;
    return { nivel, rotulo: NIVEIS[nivel], lucro, ganho };
  }

  /* Compre e Imperdível precisam se sustentar sem contar AoE e Z-Move, que são estimativa: senão, fica em Vale conferir */
  function conferirTm(r, preco, c, cambio = 1, sobra = liquido) {
    if (!c.tm || r.nivel < 5) return r; const v = c.semTm.venda * cambio, x = c.semTm.compra * cambio;
    return julgarPreco(preco, x, v, sobra(v), 100 * cambio, v, sobra(x)).nivel >= 5 ? r : { ...r, nivel: 4, rotulo: NIVEIS[4] };
  }

  /* shiny contra um P5 da mesma forma, com a mesma Força e no mesmo level, os dois prontos: preço mais as pedras que faltam.
     Quando nenhum P5 chega nessa Força, o shiny é o único caminho, e barato é pagar até o que metade dos shiny iguais custou */
  function contraP5(f, gemas, conf, forca = forca100(f)) {
    const pronto = g => itensDoBuild({ ...g, aoe: 1, zm: 1 }, { itens: conf?.itens, build: { evo: 1, mega: 1 } }).reduce((t, x) => t + x.total, 0), P = t => ({ ...f, p: 5, sh: 0, q: Q_MIN + t * (Q_MAX - Q_MIN), iv: rep(1 + 31 * t), r: rep(0), aoe: 0, zm: 0, extra: null });
    if (forca > faixaForca(f.alvo, 'P5')[1]) return { alcanca: false, barato: gemas <= precoJusto(f, conf).semTm.venda };
    let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (forca100(P(m)) < forca) a = m; else b = m; }
    const p5 = precoJusto(P(b), conf).compra, este = gemas + pronto(f), outro = p5 + pronto(P(b)); return { alcanca: true, p5, este, outro, barato: este <= outro };
  }

  /* marca as ofertas superadas: existe outra tão forte quanto, ou mais, que não custa mais */
  function analisarOfertas(lista) {
    const comPreco = lista.filter(x => x.custo != null);
    for (const x of lista) {
      x.superada = x.custo == null ? null : comPreco.filter(y => y !== x && y.poder >= x.poder && y.custo <= x.custo && (y.poder > x.poder || y.custo < x.custo))
        .sort((a, b) => b.poder - a.poder)[0] || null;
    }
    return lista;
  }

  /* ---------- fichas ---------- */
  const REFERENCIAS = [
    ['Normal Mín', 'normal', 1, Q_MIN, 1, 0], ['Normal Máx', 'normal', 4, Q_MAX, IV_MAX, 0],
    ['P5 Mín', 'p5', 5, Q_MIN, 1, 0], ['P5 Máx', 'p5', 5, Q_MAX, IV_MAX, 0],
    ['Shiny Mín', 'shiny', 1, Q_MIN, 1, 1], ['Shiny Máx', 'shiny', 4, Q_MAX, IV_MAX, 1],
    ['Shiny P5 Mín', 'shinyp5', 5, Q_MIN, 1, 1], ['Shiny P5 Máx', 'shinyp5', 5, Q_MAX, IV_MAX, 1]
  ].map(([nome, classe, p, q, iv, sh]) => ({ nome, classe, p, q, sh, iv: rep(iv), r: rep(0) }));

  const num = (v, a, b, d) => { v = parseFloat(v); return Number.isFinite(v) ? limitar(v, a, b) : d; };
  const gemas = (v, min) => { const n = v === '' || v == null ? NaN : Math.round(Number(v)); return Number.isFinite(n) && n >= min ? Math.min(n, 9e15) : null; };
  /* valida qualquer ficha vinda de fora: link, arquivo ou armazenamento local */
  function sanear(x) {
    if (!x || typeof x !== 'object') return null;
    const sp = acharEspecie(x.sp); if (!sp) return null;
    const seis = (l, a, b) => rep(0).map((_, i) => Math.round(num(Array.isArray(l) ? l[i] : a, a, b, a)));
    const f = { sp, p: Math.round(num(x.p, 1, 5, 1)), q: num(x.q, Q_MIN, Q_MAX, 1), sh: x.sh && x.sh !== '0' ? 1 : 0,
      iv: seis(x.iv, 1, IV_MAX), r: seis(x.r, 0, REFINO_MAX), lv: Math.round(num(x.lv, 1, LEVEL_MAX, 1)),
      preco: gemas(x.preco, 1), moeda: x.moeda === 'c' ? 'c' : 'g', extra: gemas(x.extra, 0), aoe: x.aoe && x.aoe !== '0' ? 1 : 0, zm: x.zm && x.zm !== '0' ? 1 : 0 };
    const alvo = acharEspecie(x.alvo);
    f.alvo = alvo && destinos(sp).includes(alvo) ? alvo : melhorAlvo(f);
    return f;
  }
  const paraLink = f => [f.sp, f.alvo, f.p, f.q, f.sh, f.iv.join('.'), f.r.join('.'), f.lv, f.preco ?? '', f.extra ?? '', f.moeda === 'c' ? 'c' : '', f.aoe ? 1 : '', f.zm ? 1 : ''].join('_');
  function deLink(t) {
    const [sp, alvo, p, q, sh, iv, r, lv, preco, extra, moeda, aoe, zm] = String(t || '').split('_');
    return sanear({ sp, alvo, p, q, sh, iv: (iv || '').split('.'), r: (r || '').split('.'), lv, preco, extra, moeda, aoe, zm });
  }

  /* Lê o texto do botão "Copiar p/ ChatGPT" do jogo (pt, en, es). */
  function lerTexto(t) {
    t = String(t || '');
    const campo = r => (t.match(new RegExp('^\\s*-\\s*(?:' + r + '):\\s*(.+)$', 'mi')) || [])[1];
    const decimal = v => (v == null ? null : parseFloat(v.replace(/[+P\s]/gi, '').replace(',', '.')));      // 1.726 ou 1,726
    const inteiro = v => (v == null ? null : parseFloat(v.replace(/[+P\s]/gi, '').replace(/[.,](?=\d{3}(\D|$))/g, ''))); // 11986, 11.986 ou 11,986
    const sp = campo('Espécie|Species|Especie');
    if (!sp) return null;
    const linhas = t.split('\n').filter(x => x.trim().startsWith('|')).map(x => x.split('|').slice(1, -1).map(c => c.trim()));
    const cab = linhas[0] || [];
    const coluna = r => {
      const c = cab.findIndex(x => r.test(x));
      if (c < 0) return null;
      const v = STATS.map(n => inteiro((linhas.find(x => x[0] === n) || [])[c]));
      return v.every(Number.isFinite) ? v : null;
    };
    return {
      especie: sp.split(/ \(#| — /)[0].trim(), sh: /^(sim|yes|sí)/i.test(campo('Shiny') || '') ? 1 : 0,
      p: inteiro(campo('Potência|Potency|Potencia')), q: decimal(campo('Qualidade|Quality|Calidad')),
      aoe: /^(sim|yes|sí)/i.test(campo('TM AoE|AoE TM') || '') ? 1 : 0, zm: /^Z-Move/i.test(campo('Z-Move') || '') ? 1 : 0,
      lv: inteiro(campo('Nível|Level|Nivel')), iv: coluna(/^IV/), r: coluna(/^Refin/),
      nota: decimal(campo('Nota da Calculadora|Calculator Score|Nota de la Calculadora'))
    };
  }

  /* ---------- quanto vale cada melhoria ---------- */
  function melhorias(f) {
    const hoje = avaliar(f), usados = [0, ...hoje.ataque, 2, 4], lista = [];
    const por = (nome, de, para, muda) => {
      const nova = avaliar({ ...f, ...muda }), g = nova.poder.geral / hoje.poder.geral - 1, pj = precoJusto({ ...f, ...muda }).venda - precoJusto(f).venda;
      lista.push({ nome, de, para, gemas: pj, nota: nova.cat.nota, cat: nova.cat.cat, ganho: g, levels: Math.round(f.lv * g) });
    };
    const q3 = q => q.toFixed(3).replace('.', ',');
    if (!f.sh) por('Se fosse shiny', 'Normal', 'Shiny', { sh: 1 });
    if (f.p < 5) por('Se fosse P' + (f.p + 1), 'P' + f.p, 'P' + (f.p + 1), { p: f.p + 1 });
    if (f.p < 4) por('Se fosse P5', 'P' + f.p, 'P5', { p: 5 });
    if (f.q < Q_MAX) por('Qualidade no máximo', q3(f.q), q3(Q_MAX), { q: Q_MAX });
    if (f.iv.some(v => v < IV_MAX)) por('Todos os IVs em 32', f.iv.reduce((a, b) => a + b) + '/192', '192/192', { iv: rep(IV_MAX) });
    for (const i of usados) {
      if (f.iv[i] < IV_MAX) por('IV de ' + STATS[i] + ' em 32', String(f.iv[i]), '32', { iv: f.iv.map((v, j) => (j === i ? IV_MAX : v)) });
      por('+10 de refino em ' + STATS[i], '+' + f.r[i], '+' + (f.r[i] + 10), { r: f.r.map((v, j) => (j === i ? v + 10 : v)) });
    }
    return lista.sort((a, b) => b.ganho - a.ganho);
  }

  globalThis.PS = { STATS, LEVEL_TOPO, Q_MIN, Q_MAX, IV_MAX, LEVEL_MAX, REFINO_MAX, REFERENCIAS, especies, acharEspecie, norm, limitar, num,
    ITENS, itensDoBuild, custoBuild, emGemas, precoItem, precoLevel, precoJusto, posicaoForca, banguela, ivAtaque, indicesAtaque, julgarPreco, conferirTm, contraP5, liquido, NIVEIS, forca100, faixaForca, corForca, luta, CATEGORIAS, categoria, notaCategoria, regua, topo, card, levelPvp, poderDeLuta, classe, MERCADO, analisarOfertas, poder100, statsBase, statsNoLevel, notaJogo, notaSincera, poder, avaliar, levelDeEmpate, opcoes, destinos, melhorAlvo, sanear, paraLink, deLink,
    lerTexto, melhorias, evolucoes };
})();
