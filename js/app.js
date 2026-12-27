/* Interface do PokeSincero. As contas ficam em nucleo.js. */
(() => {
  'use strict';
  const { STATS, REFERENCIAS, especies, IV_MAX, LEVEL_MAX, LEVEL_TOPO, REFINO_MAX, Q_MIN, Q_MAX } = PS;
  const PASSO_LV = 1000 / Math.log10(LEVEL_TOPO); // escala logarítmica do controle de level
  const $ = id => document.getElementById(id);
  const LADOS = ['A', 'B'], outro = k => (k === 'A' ? 'B' : 'A');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f3 = n => (n == null ? '—' : n.toFixed(3).replace('.', ','));
  const int = n => Math.round(n).toLocaleString('pt-BR');
  const pct = v => (v >= 0.1 ? Math.round(v * 100) : (v * 100).toFixed(1).replace('.', ',')) + '%';
  const TIPOS = { normal: 'Normal', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', ice: 'Gelo', fighting: 'Lutador', poison: 'Venenoso', ground: 'Terrestre', flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto', rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio', steel: 'Aço', fairy: 'Fada' };
  const ATAQUE = { A: 'Físico', S: 'Especial', AS: 'Misto' };

  /* ---------- armazenamento ---------- */
  const ler = (c, d) => { try { return JSON.parse(localStorage.getItem(c)) ?? d; } catch { return d; } };
  const gravar = (c, v) => { try { localStorage.setItem(c, JSON.stringify(v)); return true; } catch { return false; } };

  /* ---------- estado ---------- */
  const EXEMPLO = {
    A: { sp: 'Charmander', alvo: 'Mega Charizard Y', p: 5, q: 1.5, sh: 0, iv: [22, 9, 25, 30, 18, 12], r: [0, 0, 0, 0, 0, 0], lv: 100, preco: 5000 },
    B: { sp: 'Mega Charizard Y', alvo: 'Mega Charizard Y', p: 2, q: 1.726, sh: 1, iv: [31, 19, 28, 18, 32, 5], r: [8, 3, 6, 8, 6, 0], lv: 11986, preco: 20000 }
  };
  const F = {};                          // as duas ofertas em comparação
  const auto = { A: true, B: true };     // true: o usuário ainda não mexeu neste lado
  let ativo = 'A', ladoRef = 'A', ladoMel = 'A', exemplo = true;
  /* fichas salvas; a chave é a da antiga Box, para não perder o que já foi guardado */
  let box = (Array.isArray(ler('ps:box', [])) ? ler('ps:box', []) : []).map(PS.sanear).filter(Boolean);

  const conf = { pedras: { ...PS.PEDRAS }, orcamento: null, base: 'igual', ...(ler('ps:conf', {}) || {}) };
  for (const k in PS.PEDRAS) conf.pedras[k] = PS.num(conf.pedras[k], 0, 1e9, PS.PEDRAS[k]);
  conf.pedras.plano = PS.num(conf.pedras.plano, 0, 1e9, 0);
  const custo = f => PS.custo(f, conf.pedras);
  const formaDe = ler('ps:formas', {}) || {};   // última forma final escolhida no pop-up, por espécie anunciada

  function carregar() {
    const h = location.hash.split('?')[1], q = h && new URLSearchParams(h);
    const a = q && PS.deLink(q.get('a')), b = q && PS.deLink(q.get('b'));
    if (a && b) { F.A = a; F.B = b; auto.A = auto.B = false; exemplo = false; return; }
    const s = ler('ps:duelo', null), sa = s && PS.sanear(s.A), sb = s && PS.sanear(s.B);
    if (sa && sb) { F.A = sa; F.B = sb; Object.assign(auto, { A: !!s.auto?.A, B: !!s.auto?.B }); exemplo = false; return; }
    F.A = PS.sanear(EXEMPLO.A); F.B = PS.sanear(EXEMPLO.B);
  }

  /* o lado ainda não preenchido vira referência: o teto da mesma forma (Normal, P5 ou Shiny), sem preço */
  function espelhar(k) {
    const o = outro(k), f = F[k];
    auto[k] = false; exemplo = false;
    if (!auto[o]) return;
    F[o] = { sp: f.alvo, alvo: f.alvo, p: f.p === 5 ? 5 : 4, q: Q_MAX, sh: f.sh, iv: Array(6).fill(IV_MAX), r: Array(6).fill(0), lv: f.lv, preco: null, extra: null };
    preencher(o);
  }
  function mudou(k) {
    espelhar(k); desenhar(); salvarVersus();
  }
  function salvarVersus() {
    if (location.hash.includes('?')) history.replaceState(null, '', location.hash.split('?')[0]); // o link recebido já não descreve a comparação
    gravar('ps:duelo', { ...F, auto });
  }

  /* ---------- artes ---------- */
  const RAIZ = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const urls = (nome, sh, mini) => {
    const id = especies.get(nome).arte, p = mini ? RAIZ : RAIZ + 'other/official-artwork/';
    return [...(sh ? [p + 'shiny/' + id + '.png'] : []), p + id + '.png', ...(mini ? [RAIZ + 'other/official-artwork/' + id + '.png'] : [])];
  };
  const arte = (nome, sh, px, mini) => {
    const [u, ...resto] = urls(nome, sh, mini);
    return `<img src="${u}" data-resto="${resto.join(' ')}" alt="" width="${px}" height="${px}" ${mini ? 'loading="lazy"' : ''} decoding="async">`;
  };
  document.addEventListener('error', ev => { // tenta a próxima versão da arte; se nenhuma existir, some sem quebrar o layout
    const i = ev.target;
    if (i.tagName !== 'IMG' || i.dataset.resto == null) return;
    const [u, ...resto] = i.dataset.resto.split(' ');
    i.dataset.resto = resto.join(' ');
    if (u) i.src = u; else i.style.visibility = 'hidden';
  }, true);
  const tipos = nome => especies.get(nome).tipos.map(t => `<span class="tipo" style="--t:var(--t-${t})">${TIPOS[t]}</span>`).join('');

  /* ---------- avisos ---------- */
  let tempo;
  function toast(t, desfazer) {
    const el = $('toast');
    el.innerHTML = `<span>${esc(t)}</span>${desfazer ? '<button type="button">Desfazer</button>' : ''}`;
    if (desfazer) el.querySelector('button').onclick = () => { desfazer(); el.classList.remove('on'); };
    el.classList.add('on'); clearTimeout(tempo); tempo = setTimeout(() => el.classList.remove('on'), desfazer ? 7000 : 3500);
  }

  /* ---------- montagem do duelo ---------- */
  for (const k of LADOS) {
    const c = k.toLowerCase();
    $('canto' + k).innerHTML = `<div class="arte" id="arte${k}"></div><div class="quem"><p class="lado">Oferta ${k} <span id="selo${k}"></span></p><h2 id="nome${k}"></h2><div class="tipos" id="tipos${k}"></div>
      <dl class="fatos" id="fatos${k}"></dl><div class="preco"><label for="preco${k}">Preço em gemas</label><input id="preco${k}" type="text" inputmode="numeric" placeholder="0" autocomplete="off"><p id="custo${k}"></p></div>
      <div class="acoes"><button type="button" class="bt cheio" id="colar${k}">Colar ficha</button><button type="button" class="bt" id="evo${k}">Trocar forma final</button><button type="button" class="bt" id="salvar${k}">Salvar oferta</button></div></div>`;
    $('ficha' + k).innerHTML = `<details class="painel editor" id="ed${k}" open><summary><h2>Ficha da oferta ${k}</h2></summary>
      <label class="cola">Texto do jogo<textarea id="txt${k}" rows="2" placeholder="Cole aqui o “Copiar p/ ChatGPT”"></textarea></label>
      <p class="msg" id="msg${k}" role="status"></p><div class="print" id="print${k}" hidden></div>
      <form id="form${k}" autocomplete="off">
        <label>Pokémon anunciado<input name="sp" list="especies" spellcheck="false"></label>
        <label id="alvoL${k}">Forma final avaliada<select name="alvo"></select></label>
        <div class="par"><fieldset><legend>Potência</legend><div class="seg">${[1, 2, 3, 4, 5].map(p => `<label><input type="radio" name="p" value="${p}"><span>P${p}</span></label>`).join('')}</div></fieldset>
        <label class="shiny"><input type="checkbox" name="sh"><span>Shiny</span></label></div>
        <div class="desliza"><label for="q${k}">Qualidade</label><input type="range" name="qr" min="${Q_MIN}" max="${Q_MAX}" step="0.001" aria-label="Qualidade ${k}, controle deslizante"><input id="q${k}" type="number" name="q" min="${Q_MIN}" max="${Q_MAX}" step="0.001" inputmode="decimal"></div>
        <div class="desliza"><label for="lv${k}">Level</label><input type="range" name="lvr" min="0" max="1000" aria-label="Level ${k}, controle deslizante"><input id="lv${k}" type="number" name="lv" min="1" max="${LEVEL_MAX}" inputmode="numeric"></div>
        <label>Gasto extra até a forma final, em gemas<input type="text" name="extra" inputmode="numeric"></label>
        <table class="ivs"><thead><tr><th scope="col">Stat</th><th scope="col">IV</th><th scope="col">Refino</th></tr></thead><tbody>
        ${STATS.map((n, i) => `<tr><th scope="row">${n}</th><td><input type="number" data-iv="${i}" min="1" max="${IV_MAX}" inputmode="numeric" aria-label="IV de ${n}"><i class="medidor"><b></b></i></td><td><input type="number" data-r="${i}" min="0" max="${REFINO_MAX}" inputmode="numeric" aria-label="Refino de ${n}"></td></tr>`).join('')}</tbody></table>
        <div class="acoes"><button type="button" class="bt" data-ac="iv32">IVs em 32</button><button type="button" class="bt" data-ac="r0">Zerar refino</button><button type="button" class="bt" data-ac="lv">Usar level do ${outro(k)}</button></div>
      </form></details>`;
    $('ficha' + k).dataset.c = c;
  }
  $('especies').innerHTML = [...especies.keys()].map(n => `<option value="${esc(n)}">`).join('');

  const LINHAS = [['sinc', 'Nota sincera', 'gr sinc'], ['jogo', 'Nota do jogo', ''], ['poder', 'Força', 'ini'], ['forca', 'Ataque usado', ''], ['res', 'Resistência', ''], ['mil', 'Custo-benefício', 'fim'],
    ...STATS.map((n, i) => ['s' + i, n, '']), ['soma', 'Soma', '']];
  $('barras').innerHTML = LINHAS.map(([id, n, cl]) => `<div class="lin ${cl}" id="l-${id}"><b class="v a"></b><div class="barra a"><i></i></div><p>${n}<small></small></p><div class="barra b"><i></i></div><b class="v b"></b></div>`).join('');

  function preencher(k) {
    const f = F[k], fm = $('form' + k), e = fm.elements, foco = document.activeElement;
    const por = (el, v) => { if (el !== foco) el.value = v; };
    por(e.sp, f.sp);
    const l = PS.opcoes(f.sp);
    e.alvo.innerHTML = l.map(n => `<option>${esc(n)}</option>`).join(''); e.alvo.value = f.alvo;
    $('alvoL' + k).hidden = l.length < 2;
    e.p.value = f.p; e.sh.checked = !!f.sh;
    por(e.q, f.q.toFixed(3)); e.qr.value = f.q; por(e.lv, f.lv); e.lvr.value = Math.round(PASSO_LV * Math.log10(f.lv));
    por(e.extra, f.extra == null ? '' : int(f.extra)); e.extra.placeholder = int(PS.custoExtra({ ...f, extra: null }, conf.pedras));
    por($('preco' + k), f.preco == null ? '' : int(f.preco));
    fm.querySelectorAll('[data-iv]').forEach(x => { const v = f.iv[x.dataset.iv]; por(x, v); x.nextElementSibling.firstChild.style.width = 100 * v / IV_MAX + '%'; });
    fm.querySelectorAll('[data-r]').forEach(x => por(x, f.r[x.dataset.r]));
  }

  /* ---------- desenho do duelo ---------- */
  function desenhar() {
    const igual = conf.base === 'igual', nivel = k => (igual ? 100 : F[k].lv);
    const R = {}; for (const k of LADOS) R[k] = PS.avaliar({ ...F[k], lv: nivel(k) });
    const a = R.A, b = R.B, C = { A: custo(F.A), B: custo(F.B) }, V = { A: PS.valorDaForca(F.A, !igual), B: PS.valorDaForca(F.B, !igual) };
    marcar('base', conf.base);
    for (const k of LADOS) {
      const f = F[k], n = R[k].nome, ch = n + f.sh, el = $('arte' + k);
      $('nome' + k).textContent = n;
      $('selo' + k).textContent = [f.sp !== n ? f.sp : '', exemplo ? 'exemplo' : auto[k] ? 'referência: teto da forma' : ''].filter(Boolean).map(t => '· ' + t).join(' ');
      $('tipos' + k).innerHTML = selo(f) + tipos(n);
      const x = PS.custoExtra(f, conf.pedras), pl = conf.pedras.plano;
      $('custo' + k).textContent = f.preco == null ? '' : x || pl ? [x ? `+ ${int(x)} ${f.extra == null ? (f.sh ? 'da Mega Shiny Stone' : 'da Mega Stone') : 'de gasto extra'}` : '', pl ? `+ ${int(pl)} do seu plano` : ''].filter(Boolean).join(' ') + ` = ${int(C[k])}` : 'Já na forma final';
      $('fatos' + k).innerHTML = [['Nota sincera', notaTag(R[k], true)], ['Potência', 'P' + f.p], ['Qualidade', f3(f.q)], ['IV', f.iv.reduce((x, y) => x + y) + '<small>/192</small>'], ['Level', int(f.lv)]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('');
      if (el.dataset.ch !== ch) { el.dataset.ch = ch; el.innerHTML = arte(n, f.sh, 320); $('canto' + k).style.setProperty('--t', `var(--t-${especies.get(n).tipos[0]})`); }
      $('evo' + k).hidden = PS.opcoes(f.sp).length < 2;
      $('canto' + k).classList.toggle('ativo', ativo === k);
    }

    /* o placar mostra sempre a força: a nota é relativa à categoria e não serve para comparar um P5 com um Shiny */
    $('placarRot').textContent = igual ? 'Força no mesmo level' : 'Força no level atual';
    for (const k of LADOS) $('pl' + k).textContent = int(R[k].poder.geral);
    $('plA').parentElement.classList.toggle('longo', $('plA').textContent.length + $('plB').textContent.length > 12);
    const d = PS.decidir({ poder: a.poder.geral, valor: V.A, custo: C.A }, { poder: b.poder.geral, valor: V.B, custo: C.B });
    const v = d.escolha == null ? null : LADOS[d.escolha], s = d.forte == null ? null : LADOS[d.forte], w = s && outro(s);
    const vt = $('veredito'); vt.className = 'veredito ' + (v || '').toLowerCase(); $('ringue').dataset.v = v || '';
    vt.textContent = d.tipo === 'empate' ? 'Tanto faz' : d.tipo === 'forca' ? `${v} é mais forte` : `Compre o ${v}`;
    $('vereditoSub').textContent = {
      empate: () => (C.A == null ? 'As duas têm a mesma força. Informe os preços para desempatar.' : 'Mesma força e mesmo custo.'),
      forca: () => `${pct(d.vantagem)} mais forte. Informe ${C.A == null && C.B == null ? 'os dois preços' : `o preço do ${C.A == null ? 'A' : 'B'}`} para saber qual comprar.`,
      barato: () => `Mesma força, ${int(Math.abs(C.A - C.B))} gemas a menos.`,
      domina: () => `${pct(d.vantagem)} mais forte e ${C[s] === C[w] ? 'com o mesmo custo' : `${int(C[w] - C[s])} gemas mais barato`}.`,
      compensa: () => `Custa ${int(C[s] - C[w])} gemas a mais, mas é ${pct(d.vantagem)} mais forte. Essa força valeria até ${int(d.justo)}.`,
      troca: () => `O ${s} é ${pct(d.vantagem)} mais forte, mas custa ${int(C[s])}. Por essa força a mais, valeria até ${int(d.justo)}.`
    }[d.tipo]();

    const linha = (id, x, y, fmt, max, o = {}) => {
      const el = $('l-' + id), w = n => (n == null ? 0 : Math.max(1.5, Math.min(100, 100 * n / (max || 1)))) + '%', q = s => el.querySelector(s);
      const nulo = x == null || y == null, g = nulo || Math.abs(x - y) < 1e-9 ? '' : x > y ? 'a' : 'b';
      el.dataset.g = g; el.classList.toggle('fora', !!o.fora);
      q('.v.a').innerHTML = (o.ia ? `<i title="IV">${o.ia}</i>` : '') + fmt(x); q('.v.b').innerHTML = fmt(y) + (o.ib ? `<i title="IV">${o.ib}</i>` : '');
      q('.barra.a i').style.width = w(x); q('.barra.b i').style.width = w(y);
      q('small').textContent = nulo ? o.nulo || 'lendário não tem' : !g ? 'igual' : `${g.toUpperCase()} +${o.pct ? pct(Math.abs(x - y) / Math.min(x, y)) : fmt(Math.abs(x - y))}`;
    };
    linha('jogo', a.jogo, b.jogo, f3, 10); linha('sinc', a.cat.nota, b.cat.nota, f1, 10);
    { const x = $('l-sinc'), m = a.cat.cat === b.cat.cat && a.nome === b.nome; x.querySelector('.v.a').innerHTML = notaTag(a); x.querySelector('.v.b').innerHTML = notaTag(b); if (!m) { x.dataset.g = ''; x.querySelector('small').textContent = 'réguas diferentes'; } }
    linha('forca', a.poder.forca, b.poder.forca, int, Math.max(a.poder.forca, b.poder.forca), { pct: 1 }); linha('res', a.poder.resistencia, b.poder.resistencia, int, Math.max(a.poder.resistencia, b.poder.resistencia), { pct: 1 });
    linha('poder', a.poder.geral, b.poder.geral, int, Math.max(a.poder.geral, b.poder.geral), { pct: 1 });
    const rd = k => (C[k] ? V[k] / C[k] : null), topo = Math.max(rd('A') || 0, rd('B') || 0), cb = k => (rd(k) == null || C[outro(k)] == null ? null : 100 * rd(k) / topo);
    linha('mil', cb('A'), cb('B'), x => (x == null ? '—' : int(x)), 100, { nulo: 'faltam preços' });
    const mx = Math.max(...a.lv, ...b.lv), fora = (r, i) => i === 5 || ((i === 1 || i === 3) && !r.ataque.includes(i));
    STATS.forEach((_, i) => linha('s' + i, a.lv[i], b.lv[i], int, mx, { ia: F.A.iv[i], ib: F.B.iv[i], pct: 1, fora: fora(a, i) && fora(b, i) }));
    linha('soma', a.soma, b.soma, int, Math.max(a.soma, b.soma), { pct: 1 });

    $('radar').innerHTML = radar(a.lv, b.lv);
    $('leitura').innerHTML = leitura(a, b, C, d, s, w).map(t => `<li>${t}</li>`).join('');
    regua(R);
    const cd = LADOS.map(k => PS.card(F[k])), par = (n, v) => `<tr><th scope="row">${n}</th>${cd.map(c => `<td>${v(c)}</td>`).join('')}</tr>`;
    $('card').innerHTML = `<thead><tr><th scope="col"><span class="so-leitor">Número</span></th>${LADOS.map(k => `<th scope="col"><b class="${k.toLowerCase()}">${k}</b> ${esc(F[k].sp)}</th>`).join('')}</tr></thead><tbody>${
      par('Nota do jogo', c => f3(c.nota)) + par('Ranking (Poder)', c => int(c.ranking)) + par('Poder no PvE', c => (c.pve == null ? '—' : int(c.pve))) + par('Poder no PvP', c => (c.pvp == null ? '—' : int(c.pvp))) + par('HP de combate', c => int(c.hpCombate)) + par('No PvP, conta como Nv', c => int(c.levelPvp))}</tbody>`;
    if (tela === 'melhorar') melhorar();
    if (tela === 'formulas') tabelaIv();
  }

  const redondo = v => { const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return int(Math.round(v / p) * p); };
  const f1 = n => n.toFixed(1).replace('.', ',');
  const topo = r => { const t = PS.topo(r.nome, r.cat.cat, r.cat.nota); return 'top ' + (t < 1 ? f1(t) : Math.ceil(t)) + '%'; };
  /* Nota sincera: a etiqueta diz a categoria, o número vai de 0,0 a 10,0 dentro dela */
  const notaTag = (r, comTopo) => { const c = PS.CATEGORIAS[r.cat.cat]; return `<span class="nt c-${r.cat.cat}" title="Nota ${f1(r.cat.nota)} entre os ${c.nome} de ${esc(r.nome)}. Está no ${topo(r)} dos que nascem nessa categoria."><i>${c.nome}</i>${f1(r.cat.nota)}</span>${comTopo ? `<small class="top">${topo(r)}</small>` : ''}`; };
  const mercado = f => { const m = PS.precoDeMercado(f); return m ? `${redondo(m.de)} a ${redondo(m.ate)}` : '—'; };
  const selo = f => { const c = PS.classe(f); return c === 'Normal' ? '' : `<span class="tipo brilho">${c}</span>`; };
  const lado = k => `<b class="${k.toLowerCase()}">${k}</b>`;
  function leitura(a, b, C, d, s, w) {
    const l = [];
    if (d.justo != null) {
      const x = PS.custoExtra(F[s], conf.pedras) + conf.pedras.plano, teto = Math.max(0, d.justo - x);
      l.push(`Preço de equilíbrio do ${lado(s)}: <strong>${int(teto)} gemas</strong>${x ? `, já descontando ${int(x)} de gasto extra` : ''}. Acima disso, o ${lado(w)} é o melhor negócio.`);
      if (d.tipo === 'troca') l.push(`O ${lado(s)} só faz sentido se você precisa da força: cada 1% a mais sai por ${int((C[s] - C[w]) / (d.vantagem * 100))} gemas.`);
    }
    for (const k of LADOS) { const m = PS.precoDeMercado(F[k]), p = F[k].preco; if (m) l.push(`Mercado pede de <strong>${redondo(m.de)} a ${redondo(m.ate)}</strong> por um como o ${lado(k)}${p == null ? '' : p < m.de ? '. Este está barato' : p > m.ate ? '. Este está caro' : '. Este está na faixa'}.`); }
    const m = (n, x, y) => Math.abs(x / y - 1) < 5e-4 ? `${n}: iguais.` : `${n}: ${lado(x > y ? 'A' : 'B')} na frente por ${pct(Math.max(x, y) / Math.min(x, y) - 1)}.`;
    l.push(m('Ataque real', a.poder.forca, b.poder.forca), m('Resistência', a.poder.resistencia, b.poder.resistencia));
    const pa = PS.poder100(F.A), pb = PS.poder100(F.B), fr = pa > pb ? 'A' : 'B', fc = outro(fr), lv = PS.levelDeEmpate(F[fr], F[fc]);
    if (Math.abs(pa / pb - 1) > 5e-4) l.push(`Com o ${lado(fc)} no level ${int(F[fc].lv)}, o ${lado(fr)} já iguala a força dele no level <strong>${int(lv)}</strong>.`);
    const ign = r => `${esc(r.nome)} ataca com ${{ A: 'ATK', S: 'SP.ATK', AS: 'ATK e SP.ATK' }[especies.get(r.nome).ataque]}`;
    l.push((a.nome === b.nome ? ign(a) : ign(a) + '; ' + ign(b)) + '. Os stats que não contam ficam apagados.');
    return l;
  }

  function radar(a, b) {
    const pos = { 0: -90, 1: -30, 2: 30, 5: 90, 4: 150, 3: 210 }, seq = [0, 1, 2, 5, 4, 3], mx = Math.max(...a, ...b);
    const pt = (i, f) => { const g = pos[i] * Math.PI / 180; return [130 + 84 * f * Math.cos(g), 108 + 84 * f * Math.sin(g)]; };
    const poli = f => seq.map(i => pt(i, f(i)).map(v => v.toFixed(1)).join()).join(' ');
    return `<svg viewBox="0 0 260 216" role="img" aria-label="Hexágono com os seis stats dos dois lados no level atual">
      ${[1 / 3, 2 / 3, 1].map(r => `<polygon class="grade" points="${poli(() => r)}"/>`).join('')}
      ${seq.map(i => { const [x, y] = pt(i, 1.2); return `<text x="${x}" y="${y + 4}">${STATS[i]}</text>`; }).join('')}
      <polygon class="pa" points="${poli(i => a[i] / mx)}"/><polygon class="pb" points="${poli(i => b[i] / mx)}"/></svg>`;
  }

  function regua(R) {
    const nome = R[ladoRef].nome, lv = conf.base === 'igual' ? 100 : F[ladoRef].lv;
    marcar('refLado', ladoRef);
    $('refTexto').textContent = `Força de ${nome} em cada categoria. A nota 0,0 é o começo da faixa e 10,0 é o fim. Onde as faixas se cruzam, um Normal ótimo passa um P5 fraco.`;
    const linhas = REFERENCIAS.map(r => ({ nome: r.nome, classe: r.classe, r: PS.avaliar({ ...r, sp: nome, alvo: nome, lv }) }));
    for (const k of LADOS) if (R[k].nome === nome) linhas.push({ nome: 'Oferta ' + k, classe: 'lado-' + k.toLowerCase(), lado: k, r: PS.avaliar({ ...F[k], lv }) });
    linhas.sort((x, y) => x.r.poder.geral - y.r.poder.geral);
    const max = PS.regua(nome, 'SP5')[1] * 1.02, x = v => 100 * v / max;
    $('regua').innerHTML = Object.entries(PS.CATEGORIAS).map(([c, g]) => {
      const [lo, hi] = PS.regua(nome, c), meus = LADOS.filter(k => R[k].nome === nome && R[k].cat.cat === c);
      return `<div class="faixa"><b>${g.nome}</b><div class="fx-t"><i class="c-${c}" style="left:${x(lo)}%;width:${x(hi) - x(lo)}%"></i>${LADOS.filter(k => R[k].nome === nome && !meus.includes(k)).map(k => `<u class="${k.toLowerCase()}" style="left:${x(PS.poder100(F[k]))}%"></u>`).join('')}${meus.map(k => `<span class="pino lado-${k.toLowerCase()}" style="left:${x(PS.poder100(F[k]))}%" title="Nota ${f1(R[k].cat.nota)}"><b>${k}</b></span>`).join('')}</div><small>${int(lo)} a ${int(hi)}</small></div>`;
    }).join('');
    const u = R[ladoRef].ataque, fora = i => i === 5 || ((i === 1 || i === 3) && !u.includes(i));
    $('refs').innerHTML = `<thead><tr><th scope="col" class="esq">Versão</th><th scope="col">Nota</th><th scope="col">Nota do jogo</th><th scope="col">Força</th><th scope="col">Resist.</th>${STATS.map((n, i) => `<th scope="col" class="${fora(i) ? 'fora' : ''}">${n}</th>`).join('')}</tr></thead><tbody>${
      linhas.reverse().map(x => `<tr class="${x.classe}"><th scope="row">${x.nome}</th><td>${notaTag(x.r)}</td><td>${f3(x.r.jogo)}</td><td class="forte">${int(x.r.poder.geral)}</td><td>${int(x.r.poder.resistencia)}</td>${x.r.lv.map((v, i) => `<td class="${fora(i) ? 'fora' : ''}">${int(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }
  const marcar = (id, k) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === k));

  /* ---------- entrada de fichas ---------- */
  const msg = (k, t, ruim, recusa) => { $('msg' + k).textContent = t; $('msg' + k).dataset.recusa = recusa ? 1 : ''; $('msg' + k).classList.toggle('ruim', !!ruim); };
  function ativar(k) { ativo = k; for (const x of LADOS) $('canto' + x).classList.toggle('ativo', x === k); }

  function analisar(k, texto) {
    ativar(k); $('ed' + k).open = true;
    const o = PS.lerTexto(texto);
    if (!o) { msg(k, 'Não reconheci esse texto. No jogo, use o botão “Copiar p/ ChatGPT” da ficha e cole o conteúdo inteiro.', true, true); return; }
    const sp = PS.acharEspecie(o.especie);
    if (!sp) { msg(k, `A espécie “${o.especie}” não está na lista. A ficha anterior foi mantida.`, true, true); return; }
    const falta = [];
    if (!(o.p >= 1 && o.p <= 5)) falta.push('potência');
    if (!(o.q >= Q_MIN && o.q <= Q_MAX)) falta.push('qualidade');
    if (!(o.lv >= 1)) falta.push('level');
    if (!o.iv || o.iv.some(v => v < 1 || v > IV_MAX)) { falta.push('IVs'); o.iv = null; }
    F[k] = PS.sanear({ sp, alvo: formaDe[sp], p: o.p, q: o.q ?? 1, sh: o.sh, iv: o.iv, r: o.r, lv: o.lv ?? F[k].lv });
    preencher(k);
    if (falta.length) msg(k, `Faltou no texto: ${falta.join(', ')}. Complete os campos abaixo antes de comparar.`, true);
    else {
      let t = 'Ficha lida.';
      const c = PS.notaJogo(sp, PS.statsBase(sp, F[k]));
      const ruim = o.nota != null && c != null && Math.abs(c - o.nota) >= 0.0015;
      if (o.nota != null && c != null) t = ruim ? `A ficha diz nota ${f3(o.nota)} e a conta deu ${f3(c)}. Revise os campos.` : `Ficha lida. A nota do jogo confere: ${f3(c)}.`;
      msg(k, t, ruim); toast(`Oferta ${k}: ${t}`);
    }
    $('txt' + k).value = '';
    mudou(k); escolherLado(k, true);
  }
  function anexar(k, arq) {
    ativar(k); $('ed' + k).open = true;
    const el = $('print' + k), im = new Image();
    if (el.dataset.u) URL.revokeObjectURL(el.dataset.u);
    im.src = el.dataset.u = URL.createObjectURL(arq); im.alt = 'Print da ficha ' + k;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'bt'; x.textContent = 'Tirar print';
    x.onclick = () => { el.hidden = true; el.replaceChildren(); msg(k, ''); };
    el.replaceChildren(im, x); el.hidden = false;
    msg(k, 'Print aberto para consulta: preencha os campos olhando para ele. Para preencher sozinho, cole o texto do “Copiar p/ ChatGPT”.');
  }
  const gemas = (t, zero) => { const n = parseInt(String(t).replace(/\D/g, ''), 10); return Number.isFinite(n) && (n || zero) ? Math.min(n, 1e9) : null; };
  const imagem = l => [...(l || [])].find(f => f.type.startsWith('image/'));
  const digitavel = el => el && (el.matches('input,select,textarea') || el.isContentEditable);

  document.addEventListener('paste', ev => { // Ctrl+V em qualquer ponto da tela vai para o lado ativo
    if (tela !== 'duelo' || $('dlg').open) return;
    const f = imagem(ev.clipboardData.files), el = document.activeElement;
    if (f) { ev.preventDefault(); anexar(ativo, f); return; }
    if (digitavel(el) && !el.id.startsWith('txt')) return;
    const t = ev.clipboardData.getData('text');
    if (t.trim()) { ev.preventDefault(); analisar(ativo, t); }
  });
  window.addEventListener('dragover', ev => ev.preventDefault());
  window.addEventListener('drop', ev => ev.preventDefault());

  for (const k of LADOS) {
    const zonas = [$('canto' + k), $('ficha' + k)], fm = $('form' + k);
    for (const z of zonas) {
      z.addEventListener('pointerdown', () => ativar(k)); z.addEventListener('focusin', () => ativar(k));
      z.addEventListener('dragover', () => z.classList.add('sobre'));
      z.addEventListener('dragleave', ev => { if (!z.contains(ev.relatedTarget)) z.classList.remove('sobre'); });
      z.addEventListener('drop', ev => { z.classList.remove('sobre'); const f = imagem(ev.dataTransfer.files), t = ev.dataTransfer.getData('text'); if (f) anexar(k, f); else if (t) analisar(k, t); });
    }
    $('colar' + k).onclick = async () => {
      ativar(k);
      let t = null; try { t = await navigator.clipboard.readText(); } catch { /* sem permissão: cai no campo de texto */ }
      if (t && PS.lerTexto(t)) return analisar(k, t);
      $('ed' + k).open = true; $('txt' + k).focus();
      msg(k, t == null ? 'O navegador não liberou a leitura. Cole aqui com Ctrl+V.' : 'O que está copiado não é uma ficha. No jogo, use “Copiar p/ ChatGPT” e volte aqui.', t != null);
    };
    $('txt' + k).addEventListener('input', ev => { if (PS.lerTexto(ev.target.value)) analisar(k, ev.target.value); });
    $('evo' + k).onclick = () => escolherLado(k);
    $('preco' + k).addEventListener('input', ev => { F[k].preco = gemas(ev.target.value); // preço não mexe na outra oferta
      if (exemplo) { auto.A = auto.B = exemplo = false; } auto[k] = false;
      desenhar(); salvarVersus();
    });
    $('preco' + k).addEventListener('blur', () => preencher(k));
    $('salvar' + k).onclick = () => guardar(F[k]);
    let antes; // o pop-up abre quando a espécie é confirmada, não a cada letra
    fm.elements.sp.addEventListener('focus', () => (antes = F[k].sp));
    fm.elements.sp.addEventListener('change', () => { if (F[k].sp !== antes) { antes = F[k].sp; escolherLado(k, true); } });
    fm.addEventListener('submit', ev => ev.preventDefault());
    fm.addEventListener('input', ev => {
      const t = ev.target, f = F[k], n = t.name;
      if ($('msg' + k).dataset.recusa) msg(k, ''); // o aviso era sobre o texto recusado
      if (t.dataset.iv) f.iv[t.dataset.iv] = Math.round(PS.num(t.value, 1, IV_MAX, 1));
      else if (t.dataset.r) f.r[t.dataset.r] = Math.round(PS.num(t.value, 0, REFINO_MAX, 0));
      else if (n === 'extra') f.extra = gemas(t.value, true);
      else if (n === 'sp') { const s = PS.acharEspecie(t.value); if (!s || s === f.sp) return; Object.assign(f, PS.sanear({ ...f, sp: s, alvo: formaDe[s], extra: null })); }
      else if (n === 'alvo') { f.alvo = t.value; lembrar(f); }
      else if (n === 'p') f.p = +t.value;
      else if (n === 'sh') f.sh = t.checked ? 1 : 0;
      else if (n === 'q' || n === 'qr') f.q = PS.num(t.value, Q_MIN, Q_MAX, f.q);
      else if (n === 'lv') f.lv = Math.round(PS.num(t.value, 1, LEVEL_MAX, f.lv));
      else if (n === 'lvr') f.lv = Math.round(PS.limitar(10 ** (t.value / PASSO_LV), 1, LEVEL_MAX));
      preencher(k); mudou(k);
    });
    fm.addEventListener('focusout', () => setTimeout(() => preencher(k)));
    fm.addEventListener('focusin', ev => { if (ev.target.type === 'number' || ev.target.name === 'sp') ev.target.select(); });
    fm.addEventListener('click', ev => {
      const ac = ev.target.dataset.ac; if (!ac) return;
      if (ac === 'iv32') F[k].iv = Array(6).fill(IV_MAX); else if (ac === 'r0') F[k].r = Array(6).fill(0); else F[k].lv = F[outro(k)].lv;
      preencher(k); mudou(k);
    });
  }

  const lembrar = f => { formaDe[f.sp] = f.alvo; gravar('ps:formas', formaDe); };
  function escolherLado(k, inicio) { escolher(F[k], n => { F[k].alvo = n; preencher(k); mudou(k); }, inicio); }
  /* toda pré-evolução é avaliada na forma final; havendo mais de uma, o pop-up pergunta qual */
  function escolher(f, pronto, inicio) {
    const o = PS.opcoes(f.sp), d = $('dlg');
    if (o.length < 2) return;
    const l = o.map(n => ({ n, r: PS.avaliar({ ...f, alvo: n, lv: 100 }), x: PS.custoExtra({ ...f, alvo: n, extra: null }, conf.pedras) })).sort((x, y) => y.r.poder.geral - x.r.poder.geral);
    d.innerHTML = `<form method="dialog"><div class="cab"><h2 id="dlgT">Qual forma final para ${esc(f.sp)}?</h2><button class="bt" value="">${inicio ? 'Manter ' + esc(f.alvo) : 'Fechar'}</button></div><div class="ops">${l.map(({ n, r, x }, i) =>
      `<button value="${esc(n)}" ${n === f.alvo ? 'aria-current="true"' : ''}>${arte(n, f.sh, 120)}<b>${esc(n)}</b><span>${notaTag(r)}</span><span>Força ${int(r.poder.geral)}${i ? '' : ' · maior'}</span>${x ? `<span>+ ${int(x)} gemas da pedra</span>` : ''}</button>`).join('')}</div></form>`;
    d.returnValue = '';
    d.onclose = () => { if (d.returnValue) { f.alvo = d.returnValue; lembrar(f); pronto(d.returnValue); } };
    d.showModal();
    d.querySelector('[aria-current]')?.focus();
  }
  $('dlg').addEventListener('click', ev => { if (ev.target === $('dlg')) $('dlg').close(''); });
  $('base').onclick = $('baseO').onclick = ev => { if (!ev.target.dataset.l) return; conf.base = ev.target.dataset.l; gravar('ps:conf', conf); desenhar(); if (tela === 'ofertas') ofertas(); };
  $('refLado').onclick = ev => { if (ev.target.dataset.l) { ladoRef = ev.target.dataset.l; desenhar(); } };

  /* ---------- link ---------- */
  $('compartilhar').onclick = async () => {
    const u = location.href.split('#')[0] + '#duelo?' + new URLSearchParams({ a: PS.paraLink(F.A), b: PS.paraLink(F.B) });
    try { await navigator.clipboard.writeText(u); toast('Link copiado. Quem abrir vê esta mesma comparação.'); }
    catch { prompt('Copie o link da comparação:', u); }
  };

  /* ---------- melhorar ---------- */
  $('melLado').onclick = ev => { if (ev.target.dataset.l) { ladoMel = ev.target.dataset.l; melhorar(); } };
  function melhorar() {
    const f = { ...F[ladoMel], lv: 100 }, r = PS.avaliar(f), l = PS.melhorias(f), mx = l[0].ganho || 1, c = custo(f);
    marcar('melLado', ladoMel);
    $('melFicha').className = 'painel mel-ficha ' + ladoMel.toLowerCase();
    $('melFicha').innerHTML = `${arte(r.nome, f.sh, 200)}<h2>${esc(r.nome)}</h2><div class="tipos">${selo(f)}${tipos(r.nome)}</div>
      <p>${notaTag(r, true)}</p><p class="grande">${int(r.poder.geral)}<small>Força no level 100</small></p><a class="bt" href="#duelo">Editar ficha</a>`;
    $('ganhos').innerHTML = l.map(x => `<li><div class="g-t"><b>${x.nome}</b><span>${x.de} → ${x.para}</span></div><div class="g-b"><i style="width:${Math.max(1, 100 * x.ganho / mx)}%"></i></div>
      <div class="g-v"><b>+${pct(x.ganho)}</b><span>força</span></div><div class="g-v"><b>${f1(x.nota)}</b><span>nota ${PS.CATEGORIAS[x.cat].nome}</span></div><div class="g-v"><b>${c ? int(c * x.valor) : '—'}</b><span>gemas</span></div></li>`).join('');
  }

  /* ---------- ranking ---------- */
  const fl = $('filtros').elements, COL = [['poder', 'Força'], ['forca', 'Ataque usado'], ['resistencia', 'Resistência'], ...STATS.map((n, i) => [i, n])];
  let ordem = 'poder', qtd = 50;
  fl.tipo.innerHTML = '<option value="">Todos</option>' + Object.entries(TIPOS).sort((a, b) => a[1].localeCompare(b[1])).map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  fl.cond.innerHTML = '<option value="A">Igual à ficha A</option><option value="B">Igual à ficha B</option>' + REFERENCIAS.map((r, i) => `<option value="${i}">${r.nome}</option>`).join('');
  fl.cond.value = '3';
  function ranking() {
    const c = fl.cond.value, cond = F[c] || REFERENCIAS[c], lv = Math.round(PS.num(fl.lv.value, 1, LEVEL_MAX, 100));
    const b = PS.norm(fl.busca.value), g = fl.grupo.value, t = fl.tipo.value;
    const final = e => !e.mega && !PS.evolucoes[e.nome];
    const todas = [...especies.values()].filter(e => (!t || e.tipos.includes(t)) &&
      (g === 'todas' || (g === 'finais' && (e.mega || final(e))) || (g === 'mega' && e.mega) || (g === 'lendario' && e.lendario) || (g === 'exclusiva' && e.exclusiva) || (g === 'comum' && final(e) && !e.lendario)))
      .map(e => { const a = PS.avaliar({ ...cond, alvo: e.nome, lv }); return { e, s: a.lv, ...a.poder, poder: a.poder.geral }; });
    const val = x => (typeof ordem === 'number' ? x.s[ordem] : x[ordem]);
    todas.sort((x, y) => val(y) - val(x)).forEach((x, i) => (x.pos = i + 1));
    const l = todas.filter(x => !b || PS.norm(x.e.nome).includes(b)), mx = todas.length ? val(todas[0]) : 1;
    $('rankInfo').textContent = l.length ? `${int(l.length)} ${l.length === 1 ? 'espécie' : 'espécies'} no level ${int(lv)}. Toque no nome de uma coluna para reordenar.` : 'Nenhuma espécie com esses filtros. Tente “Todas as formas” ou outro tipo.';
    $('rank').innerHTML = !l.length ? '' : `<thead><tr><th scope="col">#</th><th scope="col" class="esq">Espécie</th>${COL.map(([k, n]) => `<th scope="col" ${ordem === k ? 'aria-sort="descending"' : ''}><button type="button" data-o="${k}">${n}</button></th>`).join('')}<th scope="col">Usar em</th></tr></thead><tbody>${
      l.slice(0, qtd).map(x => `<tr><td class="pos">${x.pos}</td><th scope="row" class="esq"><div class="esp">${arte(x.e.nome, cond.sh, 48, true)}<div><b>${esc(x.e.nome)}</b><div class="tipos">${tipos(x.e.nome)}</div></div></div><i class="fio" style="width:${100 * val(x) / mx}%"></i></th>${
        COL.map(([k]) => `<td class="${ordem === k ? 'forte' : ''}">${int(typeof k === 'number' ? x.s[k] : x[k])}</td>`).join('')}<td class="usar"><button type="button" class="bt a" data-l="A" data-n="${esc(x.e.nome)}" aria-label="Usar ${esc(x.e.nome)} no lado A">A</button><button type="button" class="bt b" data-l="B" data-n="${esc(x.e.nome)}" aria-label="Usar ${esc(x.e.nome)} no lado B">B</button></td></tr>`).join('')}</tbody>`;
    $('mais').hidden = l.length <= qtd;
  }
  $('filtros').addEventListener('input', () => { qtd = 50; ranking(); });
  $('filtros').addEventListener('submit', ev => ev.preventDefault());
  $('mais').onclick = () => { qtd += 50; ranking(); };
  $('rank').onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.o) { ordem = /^\d$/.test(b.dataset.o) ? +b.dataset.o : b.dataset.o; ranking(); $('rank').querySelector(`[data-o="${ordem}"]`).focus(); return; }
    const k = b.dataset.l, c = F[fl.cond.value] || REFERENCIAS[fl.cond.value], n = b.dataset.n;
    F[k] = { preco: null, extra: null, sp: n, alvo: PS.opcoes(n)[0], p: c.p, q: c.q, sh: c.sh, iv: [...c.iv], r: [...c.r], lv: Math.round(PS.num(fl.lv.value, 1, LEVEL_MAX, 100)) };
    preencher(k); msg(k, ''); mudou(k); toast(`${n} é a oferta ${k} no Versus.`);
  };

  /* ---------- ofertas ---------- */
  function salvarBox() { if (!gravar('ps:box', box)) toast('O navegador não deixou salvar. Exporte as ofertas para não perder.'); contar(); }
  const contar = () => { $('boxN').hidden = !box.length; $('boxN').textContent = box.length; };
  function guardar(f) {
    const c = PS.sanear(f), l = PS.paraLink(c);
    if (box.some(x => PS.paraLink(x) === l)) { toast('Essa oferta já está na lista.'); return null; }
    box.push(c); salvarBox(); toast(`${c.sp} entrou nas ofertas.`); return c;
  }
  $('novaOferta').addEventListener('submit', ev => {
    ev.preventDefault();
    const e = ev.target.elements, o = PS.lerTexto(e.texto.value), av = $('avisoOferta'), sp = o && PS.acharEspecie(o.especie);
    const erro = !o ? 'Não reconheci esse texto. No jogo, use o “Copiar p/ ChatGPT” da ficha e cole o conteúdo inteiro.' : !sp ? `A espécie “${o.especie}” não está na lista.`
      : !(o.p >= 1 && o.p <= 5 && o.q >= Q_MIN && o.q <= Q_MAX) || !o.iv || o.iv.some(v => v < 1 || v > IV_MAX) ? 'Faltou potência, qualidade ou IVs no texto. Cole a ficha pelo Versus e complete os campos lá.' : '';
    av.textContent = erro; if (erro) { e.texto.focus(); return; }
    const c = guardar({ ...o, sp, alvo: formaDe[sp], preco: gemas(e.preco.value), lv: o.lv || 1 });
    if (!c) return;
    e.texto.value = e.preco.value = ''; ofertas();
    if (PS.opcoes(sp).length > 1) escolher(c, () => { salvarBox(); ofertas(); }, true); else e.texto.focus();
  });
  function ofertas() {
    const vazio = !box.length; marcar('baseO', conf.base);
    for (const id of ['exportar', 'ajustes', 'painelOfertas']) $(id).hidden = vazio;
    $('semOfertas').hidden = !vazio;
    if (vazio) return;
    const l = PS.analisarOfertas(box.map((f, i) => { const r = PS.avaliar(conf.base === 'igual' ? { ...f, lv: 100 } : f); return { f, i, r, poder: r.poder.geral, valor: PS.valorDaForca(f, conf.base !== 'igual'), custo: custo(f) }; }));
    const o = $('ordBox').value, val = x => (o === 'poder' ? x.poder : o === 'mil' ? x.rende ?? -1 : x.custo == null ? -Infinity : -x.custo);
    l.sort((x, y) => val(y) - val(x)).forEach((x, i) => (x.pos = i + 1));
    const cabe = x => x.custo != null && (conf.orcamento == null || x.custo <= conf.orcamento), ok = l.filter(cabe);
    const melhor = f => ok.reduce((m, x) => (!m || f(x) > f(m) ? x : m), null), forte = melhor(x => x.poder), rende = melhor(x => x.rende);
    const cartao = (t, x, d) => `<div class="pick"><p>${t}</p>${x ? `${arte(x.r.nome, x.f.sh, 84)}<div><h3>#${x.pos} ${esc(x.f.sp)}</h3><b>${int(x.custo)} gemas</b><span>${d(x)}</span></div>` : '<span>Nenhuma oferta com preço cabe no orçamento.</span>'}</div>`;
    $('picks').innerHTML = forte && forte === rende ? cartao(ok.length < 2 ? 'Única oferta com preço até agora' : 'Compre esta: a mais forte e o melhor custo-benefício', forte, x => `Força ${int(x.poder)}`)
      : cartao(conf.orcamento == null ? 'Mais forte' : 'Mais forte no orçamento', forte, x => `Força ${int(x.poder)}`) + cartao('Melhor custo-benefício', rende, x => `Força ${int(x.poder)}`);
    grafico(l.filter(x => x.custo != null));
    const situ = x => x.custo == null ? '<span class="sit">Sem preço</span>' : x.superada ? `<span class="sit ruim">Descarte: #${x.superada.pos} é ${x.superada.poder > x.poder * 1.0005 ? 'mais forte' : 'tão forte quanto'} e ${x.superada.custo < x.custo ? 'custa menos' : 'custa igual'}</span>`
      : !cabe(x) ? '<span class="sit">Acima do orçamento</span>' : `<span class="sit bom">${x === rende ? 'Melhor custo-benefício' : x === forte ? 'Mais forte' : 'Vale considerar'}</span>`;
    $('box').innerHTML = `<thead><tr><th scope="col">#</th><th scope="col" class="esq">Oferta</th><th scope="col">Nota sincera</th><th scope="col">Força</th><th scope="col">Preço</th><th scope="col">Custo total</th><th scope="col">Custo-benefício</th><th scope="col">Mercado pede</th><th scope="col" class="esq">Situação</th><th scope="col">Comparar</th><th scope="col"><span class="so-leitor">Apagar</span></th></tr></thead><tbody>${l.map(x => `<tr class="${x.superada ? 'superada' : ''}">
      <td class="pos">${x.pos}</td><th scope="row" class="esq"><div class="esp">${arte(x.r.nome, x.f.sh, 48, true)}<div><b>${esc(x.f.sp)}</b><div class="tipos">${selo(x.f) || '<span class="tipo comum">Normal</span>'}${x.f.sp !== x.r.nome ? `<small>vira ${esc(x.r.nome)}</small>` : ''}</div></div></div></th>
      <td>${notaTag(x.r)}</td><td class="forte">${int(x.poder)}</td><td><input class="pr" type="text" inputmode="numeric" data-p="${x.i}" value="${x.f.preco == null ? '' : int(x.f.preco)}" placeholder="gemas" aria-label="Preço de ${esc(x.f.sp)}, oferta ${x.pos}"></td><td>${x.custo == null ? '—' : int(x.custo)}</td><td>${x.cb == null ? '—' : int(x.cb)}</td><td>${mercado(x.f)}</td><td class="esq quebra">${situ(x)}</td>
      <td class="usar"><button type="button" class="bt a" data-l="A" data-i="${x.i}" aria-label="Usar como oferta A">A</button><button type="button" class="bt b" data-l="B" data-i="${x.i}" aria-label="Usar como oferta B">B</button></td><td><button type="button" class="bt" data-x="${x.i}" aria-label="Apagar oferta ${x.pos}, ${esc(x.f.sp)}">Apagar</button></td></tr>`).join('')}</tbody>`;
  }

  /* gráfico: custo × Poder; a linha liga as ofertas que nenhuma outra supera */
  function passo(max) { const b = 10 ** Math.floor(Math.log10(max / 4)); return [1, 2, 2.5, 5, 10].map(x => x * b).find(x => max / x <= 5); }
  function grafico(l) {
    const el = $('grafico'); el.hidden = l.length < 2; if (el.hidden) return;
    const W = Math.max(240, (el.clientWidth || 700) - 2 * parseFloat(getComputedStyle(el).paddingLeft)), H = W < 500 ? 260 : 320, m = { e: 58, d: 18, t: 32, b: 44 };
    const px = passo(Math.max(...l.map(x => x.custo), conf.orcamento || 0) * 1.05), py = passo(Math.max(...l.map(x => x.poder)) * 1.05);
    const mx = Math.ceil(Math.max(...l.map(x => x.custo), conf.orcamento || 0) * 1.05 / px) * px, my = Math.ceil(Math.max(...l.map(x => x.poder)) * 1.05 / py) * py;
    const X = v => m.e + v / mx * (W - m.e - m.d), Y = v => H - m.b - v / my * (H - m.t - m.b);
    const curto = v => (v >= 1e6 ? dec1(v / 1e6) + ' mi' : v >= 1e4 ? dec1(v / 1e3) + ' mil' : int(v)), dec1 = v => String(+v.toFixed(1)).replace('.', ',');
    const vivas = l.filter(x => !x.superada).sort((a, b) => a.custo - b.custo);
    const eixo = (n, p) => Array.from({ length: Math.round(n / p) + 1 }, (_, i) => i * p);
    /* rótulo acima do ponto, senão abaixo, senão nenhum: a tabela e a dica completam */
    const postos = [], pts = l.map(x => [X(x.custo), Y(x.poder)]);
    const rotulos = vivas.map(x => {
      const cx = X(x.custo), y0 = Y(x.poder), livre = y => ![...pts.filter(q => q[0] !== cx || q[1] !== y0), ...postos].some(q => Math.abs(q[0] - cx) < 24 && Math.abs(q[1] - y) < 15);
      const y = [y0 - 17, y0 + 18].find(livre); if (y == null) return '';
      postos.push([cx, y]); return `<text class="rot" x="${cx}" y="${y + 5}" text-anchor="middle">#${x.pos}</text>`;
    }).join('');
    el.innerHTML = `<p class="legenda"><span class="bom">Vale considerar</span><span class="ruim">Superada por outra</span></p><div class="plot"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Custo total e força de cada oferta. Os mesmos números estão na tabela abaixo.">
      ${eixo(my, py).map(v => `<line class="gr" x1="${m.e}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.e - 8}" y="${Y(v) + 4}" text-anchor="end">${curto(v)}</text>`).join('')}
      ${eixo(mx, px).map(v => `<text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${curto(v)}</text>`).join('')}
      <text x="${W - m.d}" y="${H - 6}" text-anchor="end">Custo total em gemas</text><text x="${m.e - 50}" y="12">Força</text>
      ${conf.orcamento ? `<line class="orc" x1="${X(conf.orcamento)}" x2="${X(conf.orcamento)}" y1="${m.t}" y2="${H - m.b}"/><text x="${X(conf.orcamento) + (X(conf.orcamento) > W - 150 ? -6 : 6)}" y="${m.t + 10}" text-anchor="${X(conf.orcamento) > W - 150 ? 'end' : 'start'}">Orçamento ${curto(conf.orcamento)}</text>` : ''}
      <polyline class="front" points="${vivas.map(x => X(x.custo) + ',' + Y(x.poder)).join(' ')}"/>
      ${l.map(x => `<circle class="${x.superada ? 'ruim' : 'bom'}" cx="${X(x.custo)}" cy="${Y(x.poder)}" r="6"/>`).join('')}
      ${rotulos}
      </svg><div class="dica" hidden></div></div>`;
    const dica = el.querySelector('.dica'), svg = el.querySelector('svg');
    svg.onpointermove = svg.onpointerdown = ev => { // o ponto mais próximo responde, sem exigir mira
      const b = svg.getBoundingClientRect(), x0 = ev.clientX - b.left, y0 = ev.clientY - b.top, dist = x => Math.hypot(X(x.custo) - x0, Y(x.poder) - y0);
      const x = l.reduce((a, c) => (dist(c) < dist(a) ? c : a));
      dica.hidden = dist(x) > 44; if (dica.hidden) return;
      dica.innerHTML = `<b>#${x.pos} ${esc(x.f.sp)} ${PS.classe(x.f)}</b>${int(x.custo)} gemas · Força ${int(x.poder)}<br>Custo-benefício ${int(x.cb)} de 100`;
      dica.style.left = Math.max(0, Math.min(W - dica.offsetWidth, X(x.custo) - dica.offsetWidth / 2)) + 'px';
      const cima = Y(x.poder) - dica.offsetHeight - 14; dica.style.top = (cima < 0 ? Y(x.poder) + 14 : cima) + 'px';
    };
    svg.onpointerleave = () => (dica.hidden = true);
  }
  $('ordBox').onchange = ofertas;
  for (const [id, campo] of [['pedraN', 'normal'], ['pedraS', 'shiny'], ['plano', 'plano']]) {
    $(id).value = int(conf.pedras[campo]);
    $(id).addEventListener('input', ev => { conf.pedras[campo] = gemas(ev.target.value, true) ?? PS.PEDRAS[campo] ?? 0; gravar('ps:conf', conf); LADOS.forEach(preencher); desenhar(); ofertas(); });
    $(id).addEventListener('blur', ev => (ev.target.value = int(conf.pedras[campo])));
  }
  $('orc').value = conf.orcamento ? int(conf.orcamento) : '';
  $('orc').addEventListener('input', ev => { conf.orcamento = gemas(ev.target.value); gravar('ps:conf', conf); ofertas(); });
  $('orc').addEventListener('blur', ev => (ev.target.value = conf.orcamento ? int(conf.orcamento) : ''));
  $('box').addEventListener('change', ev => { if (ev.target.dataset.p == null) return; box[ev.target.dataset.p].preco = gemas(ev.target.value); salvarBox(); ofertas(); });
  $('box').onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.x) { const antes = [...box], [x] = box.splice(b.dataset.x, 1); salvarBox(); ofertas(); toast(`${x.sp} saiu das ofertas.`, () => { box = antes; salvarBox(); ofertas(); }); return; }
    const k = b.dataset.l; F[k] = PS.sanear(box[b.dataset.i]); preencher(k); msg(k, ''); mudou(k); toast(`${F[k].sp} é a oferta ${k} no Versus.`);
  };
  $('exportar').onclick = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(box, null, 1)], { type: 'application/json' })), a = document.createElement('a');
    a.href = u; a.download = 'pokesincero-ofertas.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
  $('importar').onclick = () => $('arqBox').click();
  $('arqBox').onchange = async ev => {
    const arq = ev.target.files[0]; ev.target.value = ''; if (!arq) return;
    try {
      const l = JSON.parse(await arq.text()).map(PS.sanear).filter(Boolean), tem = new Set(box.map(PS.paraLink));
      const novas = l.filter(f => !tem.has(PS.paraLink(f)) && tem.add(PS.paraLink(f)));
      box.push(...novas); salvarBox(); ofertas();
      toast(novas.length ? `${novas.length} ${novas.length === 1 ? 'ficha importada' : 'fichas importadas'}.` : 'Nenhuma ficha nova nesse arquivo.');
    } catch { toast('Esse arquivo não foi exportado daqui.'); }
  };

  /* ---------- fórmulas ---------- */
  $('ivV').innerHTML = REFERENCIAS.map((r, i) => `<option value="${i}">${r.nome.replace(/( P5)? m[íá].*/, '')} P${r.p} · Q ${f3(r.q)}</option>`).join('');
  $('ivV').value = 7; $('ivV').onchange = tabelaIv;
  function tabelaIv() {
    const r = REFERENCIAS[$('ivV').value], nome = F.A.alvo;
    $('ivTexto').textContent = `Forma da oferta A: ${nome}. Sem refino.`;
    $('ivs').innerHTML = `<thead><tr><th scope="col" class="esq">IV</th>${STATS.map(n => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: IV_MAX }, (_, i) =>
      `<tr><th scope="row">${i + 1}</th>${PS.statsBase(nome, { ...r, iv: Array(6).fill(i + 1) }).map(v => `<td>${int(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }

  /* ---------- navegação ---------- */
  const TELAS = { duelo: null, ofertas, melhorar, ranking: () => { if (!fl.lv.value) fl.lv.value = 100; ranking(); }, formulas: tabelaIv };
  let tela = 'duelo';
  function navegar(inicio) {
    const h = location.hash.slice(1).split('?')[0];
    if (h === 'conteudo') return;
    if (!inicio && location.hash.includes('?')) { carregar(); LADOS.forEach(preencher); desenhar(); }
    const nova = h === 'box' ? 'ofertas' : h in TELAS ? h : 'duelo', trocou = nova !== tela; tela = nova;
    for (const t in TELAS) $('t-' + t).hidden = t !== tela;
    document.querySelectorAll('.abas a').forEach(a => (a.hash === '#' + tela ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $('compartilhar').hidden = tela !== 'duelo';
    TELAS[tela]?.();
    if (trocou) { scrollTo(0, 0); if (!inicio) $('conteudo').focus({ preventScroll: true }); }
  }
  addEventListener('hashchange', () => navegar(false));
  let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => tela === 'ofertas' && ofertas(), 150); });

  if (matchMedia('(max-width:760px)').matches) LADOS.forEach(k => ($('ed' + k).open = false));
  carregar(); LADOS.forEach(preencher); contar(); desenhar(); navegar(true);
})();
