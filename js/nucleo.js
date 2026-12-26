/* Núcleo de cálculo do PokeSincero. Sem DOM: roda no navegador e no Node (ver tests/). */
(() => {
  'use strict';
  const STATS = ['HP', 'ATK', 'DEF', 'SP.ATK', 'SP.DEF', 'SPD'];
  const EXPOENTE = [0.95, 0.8, 0.8, 0.8, 0.8, 0.95]; // peso da qualidade em cada stat
  const BONUS_POTENCIA = [0, 0.05, 0.1, 0.25, 1];    // P1 a P5
  const MULT_SHINY = 3, MULT_LENDARIO = 4;
  const Q_MIN = 0.8, Q_MAX = 1.8, IV_MAX = 32, LEVEL_MAX = 100000, REFINO_MAX = 999;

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

  /* ---------- nota sincera: linear, sem SPD e sem o ataque não usado ---------- */
  const indicesAtaque = nome => [...especies.get(nome).ataque].map(k => (k === 'A' ? 1 : 3));
  const compor = (nome, v) => {
    const at = indicesAtaque(nome), forca = at.reduce((s, i) => s + v[i], 0) / at.length;
    const resistencia = (2 * v[0] + v[2] + v[4]) / 4;
    return { geral: (3 * forca + 4 * resistencia) / 7, forca, resistencia };
  };
  function notaSincera(nome, st) {
    const e = especies.get(nome), k = e.lendario ? MULT_LENDARIO : 1;
    return compor(nome, st.map((v, i) => {
      const lo = Math.round(bruto(e.base[i], 1, 0, Q_MIN, i, k));
      const hi = Math.round(bruto(e.base[i], IV_MAX, 0, Q_MAX, i, 6 * k));
      return limitar(10 * (v - lo) / (hi - lo), 0, 10);
    }));
  }
  /* Poder: os mesmos pesos da nota sincera, em stats absolutos. Serve para comparar espécies diferentes. */
  const poder = (nome, st) => compor(nome, st);

  function avaliar(f) {
    const nome = f.alvo || f.sp, base = statsBase(nome, f), lv = statsNoLevel(nome, f);
    return { nome, base, lv, jogo: notaJogo(nome, base), sincera: notaSincera(nome, base), poder: poder(nome, lv),
      soma: lv.reduce((a, b) => a + b, 0), ataque: indicesAtaque(nome) };
  }
  /* level em que x alcança o Poder que y tem hoje (os stats são proporcionais ao level) */
  function levelDeEmpate(x, y) {
    const ref = f => compor(f.alvo || f.sp, statsNoLevel(f.alvo || f.sp, f, 1e6)).geral;
    return Math.ceil(y.lv * ref(y) / ref(x));
  }

  /* ---------- evoluções ---------- */
  function opcoes(nome) {
    if (especies.get(nome).mega) return [nome];
    const finais = evolucoes[nome] || [nome];
    return [...new Set(finais.flatMap(x => {
      const m = [...especies.keys()].filter(n => n.replace(/ [XYZ]$/, '') === 'Mega ' + x || n === 'Primal ' + x);
      return m.length ? m : [x];
    }))];
  }
  /* a nota é relativa a cada espécie, então a escolha entre evoluções usa o Poder */
  const melhorAlvo = f => opcoes(f.sp).reduce((m, n) =>
    avaliar({ ...f, alvo: n }).poder.geral > avaliar({ ...f, alvo: m }).poder.geral ? n : m);

  /* ---------- fichas ---------- */
  const REFERENCIAS = [
    ['Normal mín.', 'normal', 1, Q_MIN, 1, 0], ['Normal máx.', 'normal', 4, Q_MAX, IV_MAX, 0],
    ['P5 mín.', 'p5', 5, Q_MIN, 1, 0], ['P5 máx.', 'p5', 5, Q_MAX, IV_MAX, 0],
    ['Shiny mín.', 'shiny', 1, Q_MIN, 1, 1], ['Shiny máx.', 'shiny', 4, Q_MAX, IV_MAX, 1],
    ['Perfeito', 'perfeito', 5, Q_MAX, IV_MAX, 1]
  ].map(([nome, classe, p, q, iv, sh]) => ({ nome, classe, p, q, sh, iv: rep(iv), r: rep(0) }));

  const num = (v, a, b, d) => { v = parseFloat(v); return Number.isFinite(v) ? limitar(v, a, b) : d; };
  /* valida qualquer ficha vinda de fora: link, arquivo ou armazenamento local */
  function sanear(x) {
    if (!x || typeof x !== 'object') return null;
    const sp = acharEspecie(x.sp); if (!sp) return null;
    const seis = (l, a, b) => rep(0).map((_, i) => Math.round(num(Array.isArray(l) ? l[i] : a, a, b, a)));
    const f = { sp, p: Math.round(num(x.p, 1, 5, 1)), q: num(x.q, Q_MIN, Q_MAX, 1), sh: x.sh && x.sh !== '0' ? 1 : 0,
      iv: seis(x.iv, 1, IV_MAX), r: seis(x.r, 0, REFINO_MAX), lv: Math.round(num(x.lv, 1, LEVEL_MAX, 1)) };
    const alvo = acharEspecie(x.alvo);
    f.alvo = alvo && (alvo === sp || opcoes(sp).includes(alvo)) ? alvo : melhorAlvo(f);
    return f;
  }
  const paraLink = f => [f.sp, f.alvo, f.p, f.q, f.sh, f.iv.join('.'), f.r.join('.'), f.lv].join('_');
  function deLink(t) {
    const [sp, alvo, p, q, sh, iv, r, lv] = String(t || '').split('_');
    return sanear({ sp, alvo, p, q, sh, iv: (iv || '').split('.'), r: (r || '').split('.'), lv });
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
      lv: inteiro(campo('Nível|Level|Nivel')), iv: coluna(/^IV/), r: coluna(/^Refin/),
      nota: decimal(campo('Nota da Calculadora|Calculator Score|Nota de la Calculadora'))
    };
  }

  /* ---------- quanto vale cada melhoria ---------- */
  function melhorias(f) {
    const hoje = avaliar(f), usados = [0, ...hoje.ataque, 2, 4], lista = [];
    const por = (nome, de, para, muda) => {
      const nova = avaliar({ ...f, ...muda }), g = nova.poder.geral / hoje.poder.geral - 1;
      lista.push({ nome, de, para, nota: nova.sincera.geral, dNota: nova.sincera.geral - hoje.sincera.geral, ganho: g, levels: Math.round(f.lv * g) });
    };
    const q3 = q => q.toFixed(3).replace('.', ',');
    if (!f.sh) por('Virar shiny', 'Normal', 'Shiny', { sh: 1 });
    if (f.p < 5) por('Potência P' + (f.p + 1), 'P' + f.p, 'P' + (f.p + 1), { p: f.p + 1 });
    if (f.p < 4) por('Potência P5', 'P' + f.p, 'P5', { p: 5 });
    if (f.q < Q_MAX) por('Qualidade no máximo', q3(f.q), q3(Q_MAX), { q: Q_MAX });
    if (f.iv.some(v => v < IV_MAX)) por('Todos os IVs em 32', f.iv.reduce((a, b) => a + b) + '/192', '192/192', { iv: rep(IV_MAX) });
    for (const i of usados) {
      if (f.iv[i] < IV_MAX) por('IV de ' + STATS[i] + ' em 32', String(f.iv[i]), '32', { iv: f.iv.map((v, j) => (j === i ? IV_MAX : v)) });
      por('+10 de refino em ' + STATS[i], '+' + f.r[i], '+' + (f.r[i] + 10), { r: f.r.map((v, j) => (j === i ? v + 10 : v)) });
    }
    return lista.sort((a, b) => b.ganho - a.ganho);
  }

  globalThis.PS = { STATS, Q_MIN, Q_MAX, IV_MAX, LEVEL_MAX, REFINO_MAX, REFERENCIAS, especies, acharEspecie, norm, limitar, num,
    statsBase, statsNoLevel, notaJogo, notaSincera, poder, avaliar, levelDeEmpate, opcoes, melhorAlvo, sanear, paraLink, deLink,
    lerTexto, melhorias, evolucoes };
})();
