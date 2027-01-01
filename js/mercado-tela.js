/* Página Mercado: desenha o historico.json. As contas ficam em historico.js, que tem testes. */
(() => {
  const X = globalThis.PS_HISTORICO, $ = id => document.getElementById(id), NOME = { N: 'Normal', P5: 'P5', S: 'Shiny' }, CORES = ['var(--l0)', 'var(--l1)', 'var(--l2)', 'var(--l3)'], int = v => Math.round(v).toLocaleString('pt-BR');
  let H = null, pedido = false, tipo = 'N', linhas = {};
  const dm = t => X.data(t).slice(8) + '/' + X.data(t).slice(5, 7), faixa = b => { const a = H.faixas[b], f = H.faixas[b + 1]; return f ? `Nv ${int(a)} a ${int(f - 1)}` : `Nv ${int(a)} ou mais`; };
  const sinal = x => { const v = Math.round(100 * x); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%'; }, el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const svg = (t, a, txt) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  /* azul = caiu (bom para comprar), vermelho = subiu; cinza = ficou parecido. O número vem sempre escrito */
  const tom = x => (Math.abs(x) < 0.05 ? '#383838' : x < 0 ? ['#24405f', '#1f4f86', '#1b64be'][x < -0.5 ? 2 : x < -0.2 ? 1 : 0] : ['#5b3434', '#7c3535'][x > 0.2 ? 1 : 0]);

  function mapa() {
    const t = $('mcMapa'); t.textContent = ''; const h = t.createTHead().insertRow(); h.append(el('td')); h.lastChild.style.background = 'none';
    for (const c in NOME) { const th = el('th', '', NOME[c]); th.scope = 'col'; h.append(th); } const corpo = t.createTBody();
    H.faixas.forEach((_, b) => { const r = corpo.insertRow(), th = el('th', '', faixa(b)); th.scope = 'row'; r.append(th); for (const c in NOME) { const l = linhas[c + b], td = r.insertCell(); if (!l) { td.textContent = 'poucas vendas'; continue; } td.style.background = tom(l.mudou); td.append(el('b', '', sinal(l.mudou)), el('small', '', 'desde ' + dm(l.ini))); } });
    $('mcMapaNota').textContent = 'Última semana medida contra a primeira, comparando Pokémon equivalentes. Não compare o Shiny com os outros: ele só tem dados desde 17/12, depois da queda maior.';
  }
  function grafico() {
    const L = H.faixas.map((_, b) => linhas[tipo + b]).filter(Boolean), cx = $('mcGraf'), W = Math.max(320, cx.clientWidth), cel = W < 620, A = cel ? 270 : 330, e = 40, d = cel ? 12 : 128, topo = 14, pe = 28; cx.textContent = '';
    const t0 = Math.min(...L.map(l => l.ini)), t1 = Math.max(...L.map(l => l.fim)), max = Math.ceil(Math.max(110, ...L.flatMap(l => l.pontos.map(p => p.v))) / 25) * 25, x = t => e + (t - t0) / (t1 - t0) * (W - e - d), y = v => topo + (1 - v / max) * (A - topo - pe);
    const s = svg('svg', { viewBox: `0 0 ${W} ${A}`, width: W, height: A, tabindex: 0, role: 'img', 'aria-label': `Preço do ${NOME[tipo]} por dia, uma linha por level. Setas mudam o dia. Os números estão na tabela abaixo.` });
    for (let v = 0; v <= max; v += 25) if (v % 50 === 0 || !cel) { s.append(svg('line', { x1: e, x2: W - d, y1: y(v), y2: y(v), stroke: v ? 'var(--linha)' : 'var(--linha-f)' }), svg('text', { x: e - 8, y: y(v) + 4, 'text-anchor': 'end' }, v)); }
    const passo = Math.max(1, Math.ceil((t1 - t0) / (cel ? 4 : 8))); for (let t = t0; t <= t1; t += passo) s.append(svg('text', { x: x(t), y: A - 6, 'text-anchor': t === t0 ? 'start' : 'middle' }, dm(t)));
    const fins = []; for (const l of L) { const b = +l.chave.at(-1), cor = CORES[b], f = l.pontos.at(-1); s.append(svg('path', { d: l.pontos.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(''), fill: 'none', stroke: cor, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }), svg('circle', { cx: x(f.t), cy: y(f.v), r: 4, fill: cor, stroke: 'var(--painel)', 'stroke-width': 2 })); fins.push({ y: y(f.v), x: x(f.t), v: f.v, b }); }
    if (!cel) { fins.sort((a, b) => a.y - b.y); fins.forEach((f, i) => { f.r = Math.max(f.y, i ? fins[i - 1].r + 17 : 0); }); const passa = fins.at(-1).r - (A - pe); if (passa > 0) for (const f of fins) f.r -= passa; for (const f of fins) { if (Math.abs(f.r - f.y) > 3) s.append(svg('line', { x1: f.x + 6, x2: W - d + 9, y1: f.y, y2: f.r, stroke: 'var(--linha-f)' })); s.append(svg('text', { x: W - d + 12, y: f.r + 4, class: 'fim' }, faixa(f.b).replace(' ou mais', '+'))); } }
    const mira = svg('line', { y1: topo, y2: A - pe, stroke: 'var(--fraco)', visibility: 'hidden' }), dica = el('div', 'mc-dica'); dica.hidden = true; s.append(mira); cx.append(s, dica);
    let dia = null; const mostra = t => { dia = Math.max(t0, Math.min(t1, t)); mira.setAttribute('x1', x(dia)); mira.setAttribute('x2', x(dia)); mira.setAttribute('visibility', 'visible'); dica.textContent = ''; dica.append(el('p', '', dm(dia))); let tem = 0;
      for (const l of L) { const p = l.pontos.find(z => z.t === dia); if (!p) continue; tem++; const r = el('div'), k = el('i', 'mc-k'); k.style.setProperty('--k', CORES[+l.chave.at(-1)]); r.append(k, el('b', '', int(p.v)), el('span', '', `${faixa(+l.chave.at(-1))} · ${int(p.n)} vendas`)); dica.append(r); } if (!tem) dica.append(el('span', '', 'Poucas vendas nesse dia.'));
      dica.hidden = false; const w = dica.offsetWidth, k = cx.clientWidth / W, px = x(dia) * k; dica.style.left = Math.max(0, px + 14 + w > cx.clientWidth ? px - w - 14 : px + 14) + 'px'; }, some = () => { dica.hidden = true; mira.setAttribute('visibility', 'hidden'); dia = null; };
    const mexe = ev => { const r = s.getBoundingClientRect(); mostra(Math.round(t0 + ((ev.clientX - r.left) * W / r.width - e) / (W - e - d) * (t1 - t0))); }; s.onpointermove = mexe; s.onpointerdown = mexe; s.onpointerleave = some; s.onblur = some;
    s.onkeydown = ev => { const k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (k) { ev.preventDefault(); mostra(dia == null ? t1 : dia + k); } else if (ev.key === 'Escape') some(); };
    $('h-linha').textContent = `${NOME[tipo]}: o sobe e desce por level`; $('mcLinhaNota').textContent = `Preço de Pokémon equivalentes, em ${tipo === 'N' ? 'coins' : 'gemas'}, de ${dm(t0)} a ${dm(t1)}. Cada linha é uma faixa de level, e 100 é a média da primeira semana dela.`;
    const leg = $('mcLeg'); leg.textContent = ''; for (const l of L) { const q = el('span'), k = el('i', 'mc-k'); k.style.setProperty('--k', CORES[+l.chave.at(-1)]); q.append(k, faixa(+l.chave.at(-1))); leg.append(q); }
    const tab = $('mcTab'); tab.textContent = ''; const h = tab.createTHead().insertRow(); for (const n of ['Dia', ...L.map(l => faixa(+l.chave.at(-1)))]) { const th = el('th', '', n); th.scope = 'col'; h.append(th); } const c = tab.createTBody(); for (let t = t1; t >= t0; t--) { const v = L.map(l => l.pontos.find(p => p.t === t)); if (!v.some(Boolean)) continue; const r = c.insertRow(), th = el('th', '', dm(t)); th.scope = 'row'; r.append(th); for (const p of v) r.insertCell().textContent = p ? int(p.v) : '–'; }
  }
  function prever() {
    const P = X.prova(H, tipo), cx = $('mcPrev'); cx.textContent = ''; const F = H.faixas.map((_, b) => [b, X.previsao(H, tipo + b, P)]).filter(z => z[1]), lim = 0.6, pos = v => 50 + 50 * Math.max(-1, Math.min(1, v / lim)) + '%';
    const e = el('div', 'mc-lin mc-esc'), esc = el('div'); esc.append(el('span', '', '−60%'), el('span', '', 'igual'), el('span', '', '+60%')); e.append(el('span'), esc, el('span')); cx.append(e);
    for (const [b, f] of F) { const r = el('div', 'mc-lin'), tr = el('div', 'mc-trilho'); tr.append(el('i', 'mc-zero')); if (P) { const k = el('i', 'mc-faixa'); k.style.left = pos(f.baixo); k.style.right = `calc(100% - ${pos(f.alto)})`; tr.append(k); } const p = el('i', 'mc-ponto'); p.style.left = pos(f.meio); tr.append(p); const t = el('div'); t.append(el('b', '', sinal(f.meio)), el('small', '', P ? `  de ${sinal(f.baixo)} a ${sinal(f.alto)}` : '  margem desconhecida')); r.append(el('span', '', faixa(b)), tr, t); cx.append(r); }
    const u = F.length ? Math.max(...F.map(z => z[1].de)) : 0;
    $('mcPrevNota').textContent = F.length ? `Aposta para ${dm(u + X.PREVE)}, a partir das vendas até ${dm(u)}. O ponto é o mais provável${P ? '; a barra cobre 8 de cada 10 resultados nos testes' : ''}.` : 'Ainda não há dias suficientes.';
    $('mcProva').textContent = P ? `Testei a mesma conta em ${P.n} dias do passado. Ela errou, em média, ${Math.round(100 * (Math.exp(P.erro) - 1))}%; dizer “fica igual” erraria ${Math.round(100 * (Math.exp(P.parado) - 1))}%. Ajuda pouco, e por isso não arrisco mais de uma semana.` : 'Há poucos dias de Shiny para testar a previsão no passado. Trate como palpite.';
  }
  function tudo() { document.querySelectorAll('#mcTipo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === tipo)); grafico(); prever(); }
  function monta() {
    linhas = {}; for (const c in NOME) H.faixas.forEach((_, b) => { const l = X.linha(H, c + b); if (l) linhas[c + b] = l; }); const ate = c => Math.max(...H.faixas.map((_, b) => linhas[c + b]?.fim || 0));
    $('mcQuando').textContent = `${int(H.lidas)} vendas de verdade, já sem as que parecem ser entre contas da mesma pessoa nas planilhas. Normal até ${dm(ate('N'))}, P5 até ${dm(ate('P5'))} e Shiny até ${dm(ate('S'))}.`; mapa(); tudo();
  }
  $('mcTipo').onclick = ev => { const c = ev.target.dataset?.c; if (c) { tipo = c; tudo(); } };
  let larg = 0; addEventListener('resize', () => { const w = $('mcGraf').clientWidth; if (H && w && w !== larg) { larg = w; grafico(); } });
  globalThis.PS_TELA_MERCADO = { abrir() {
    if (H) return grafico(); if (pedido) return; pedido = true;
    fetch('historico.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { H = j; monta(); }).catch(() => { pedido = false; $('mcQuando').textContent = 'Não consegui carregar o histórico. Confira a internet e abra a página de novo.'; });
  } };
})();
