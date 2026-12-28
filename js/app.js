/* Interface do PokeSincero. As contas ficam em nucleo.js. */
(() => {
  'use strict';
  const { STATS, REFERENCIAS, especies, IV_MAX, LEVEL_MAX, LEVEL_TOPO, REFINO_MAX, Q_MIN, Q_MAX } = PS;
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
    A: { sp: 'Charmander', alvo: 'Mega Charizard Y', p: 5, q: 1.5, sh: 0, iv: [22, 9, 25, 30, 18, 12], r: [0, 0, 0, 0, 0, 0], lv: 100, preco: 650 },
    B: { sp: 'Charmander', alvo: 'Mega Charizard Y', p: 1, q: 1.12, sh: 1, iv: [14, 19, 11, 17, 21, 5], r: [0, 0, 0, 0, 0, 0], lv: 1500, preco: 1900 }
  };
  const F = {};                          // as duas ofertas em comparação
  const auto = { A: true, B: true };     // true: o usuário ainda não mexeu neste lado
  let ativo = 'A', ladoRef = 'A', ladoMel = 'A', exemplo = true;
  /* fichas salvas; a chave é a da antiga Box, para não perder o que já foi guardado */
  let box = (Array.isArray(ler('ps:box', [])) ? ler('ps:box', []) : []).map(PS.sanear).filter(Boolean);

  /* preferências: itens que entram no custo, preços deles e cotação das gemas */
  const conf = { orcamento: null, base: 'igual', ...(ler('ps:conf', {}) || {}) };
  const GRUPOS = { evo: ['Shiny Stone', ['shinyStone']], mega: ['Mega', ['mega', 'megaShiny']], aoe: ['TM AoE', ['aoe']], zm: ['Z-Move', ['zm']], lv: ['Level', []] };
  conf.build = { evo: true, mega: true, aoe: true, zm: true, lv: true, ...(conf.build || {}) };
  { const t = conf.itens || {}; conf.itens = {}; for (const k in PS.ITENS.itens) if (Number.isFinite(t[k])) conf.itens[k] = PS.limitar(t[k], 0, 1e9); }
  conf.coins = PS.num(conf.coins, 1, 1e12, PS.ITENS.coinsPorGema);
  if (conf.precos !== 2) { conf.precos = 2; delete conf.level; delete conf.ajuste; } // preços refeitos com vendas reais: larga os valores antigos guardados
  conf.level = PS.num(conf.level, 0, 1e6, PS.ITENS.level); conf.duelo = conf.duelo ? Math.round(PS.num(conf.duelo, 1, LEVEL_MAX, 1)) : null; delete conf.alvo;
  { const a = conf.ajuste || {}; conf.ajuste = { compra: PS.num(a.compra, 0.2, 4, 1), venda: PS.num(a.venda, 0.2, 4, 1), piso: a.piso ? PS.num(a.piso, 20, 1e5, 0) : 0 }; } // correções medidas pelo PokeGarimpo nas vendas reais
  for (const k of ['compra', 'venda', 'f_compra', 'f_venda']) delete conf[k];
  delete conf.pedras; delete conf.base0;
  const nivelDuelo = () => conf.duelo || Math.max(F.A.lv, F.B.lv); // sem escolha, o mais baixo sobe até o mais alto
  const definirDuelo = v => { conf.duelo = v ? Math.min(v, LEVEL_MAX) : null; conf.base = 'igual'; };
  const itens = f => PS.itensDoBuild(f, { ...conf, alvoLv: nivelDuelo() });
  const formaDe = ler('ps:formas', {}) || {};   // última forma final escolhida no pop-up, por espécie anunciada

  function carregar() {
    const h = location.hash.split('?')[1], q = h && new URLSearchParams(h);
    const a = q && PS.deLink(q.get('a')), b = q && PS.deLink(q.get('b'));
    if (a && b) conf.duelo = q.get('n') ? Math.round(PS.num(q.get('n'), 1, LEVEL_MAX, 1)) : null;
    if (a && b) { F.A = a; F.B = b; auto.A = auto.B = false; exemplo = false; return; }
    const s = ler('ps:duelo', null), sa = s && PS.sanear(s.A), sb = s && PS.sanear(s.B);
    if (sa && sb) { F.A = sa; F.B = sb; Object.assign(auto, { A: !!s.auto?.A, B: !!s.auto?.B }); exemplo = false; return; }
    F.A = PS.sanear(EXEMPLO.A); F.B = PS.sanear(EXEMPLO.B);
  }

  /* o lado ainda não preenchido vira o mesmo Pokémon, na mesma forma final: a melhor versão possível dele, sem preço */
  function espelhar(k) {
    const o = outro(k), f = F[k];
    auto[k] = false; exemplo = false;
    if (!auto[o]) return;
    F[o] = { sp: f.sp, alvo: f.alvo, p: f.p === 5 ? 5 : 4, q: Q_MAX, sh: f.sh, iv: Array(6).fill(IV_MAX), r: Array(6).fill(0), lv: f.lv, preco: null, extra: null, moeda: 'g', aoe: f.aoe, zm: f.zm };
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
    if (i.tagName === 'IMG' && i.dataset.sigla) return i.replaceWith(Object.assign(document.createElement('span'), { textContent: i.dataset.sigla, title: i.title })); // ícone fora do ar: fica a sigla
    if (i.tagName !== 'IMG' || i.dataset.resto == null) return;
    const [u, ...resto] = i.dataset.resto.split(' ');
    i.dataset.resto = resto.join(' ');
    if (u) i.src = u; else i.style.visibility = 'hidden';
  }, true);
  /* ícones dos itens, direto do servidor do jogo */
  const ITENS_IMG = 'https://pokeidle.io/img/itens/', SIGLA = { shinyStone: 'SS', mega: 'Mega', megaShiny: 'Mega ✦', aoe: 'AoE', zm: 'Z' };
  const imagemDoItem = (k, f) => ({ shinyStone: 'shiny-stone/' + especies.get(f.sp).tipos[0], mega: 'mega/' + PS_PEDRAS[f.alvo], megaShiny: 'mega-shiny/' + PS_PEDRAS[f.alvo], aoe: 'zmove/aoe-disco', zm: 'zmove/' + especies.get(f.alvo).tipos[0] }[k]);
  const icone = (k, f, dica) => `<img src="${ITENS_IMG}${imagemDoItem(k, f)}.png" alt="${esc(dica)}" title="${esc(dica)}" data-sigla="${SIGLA[k]}" referrerpolicy="no-referrer" decoding="async">`;
  const tipos = nome => especies.get(nome).tipos.map(t => `<span class="tipo" style="--t:var(--t-${t})">${TIPOS[t]}</span>`).join('');

  /* ---------- avisos ---------- */
  let tempo;
  function toast(t, acao, nome = 'Desfazer') {
    const el = $('toast');
    el.innerHTML = `<span>${esc(t)}</span>${acao ? `<button type="button">${esc(nome)}</button>` : ''}`;
    if (acao) el.querySelector('button').onclick = () => { el.classList.remove('on'); acao(); };
    el.classList.add('on'); clearTimeout(tempo); tempo = setTimeout(() => el.classList.remove('on'), acao ? 7000 : 3500);
  }

  /* ---------- montagem do duelo ---------- */
  for (const k of LADOS) {
    const c = k.toLowerCase();
    $('canto' + k).innerHTML = `<div class="cena"><div class="inv" id="inv${k}"></div><div class="arte" id="arte${k}"></div></div><div class="quem"><p class="lado">Oferta ${k} <span id="selo${k}"></span></p><h2 id="nome${k}"></h2><div class="tipos" id="tipos${k}"></div>
      <dl class="fatos" id="fatos${k}"></dl><dl class="luta" id="luta${k}"></dl><div class="preco"><label for="preco${k}">Preço do anúncio</label><input id="preco${k}" type="text" inputmode="numeric" placeholder="0" autocomplete="off"><select id="moeda${k}" aria-label="Moeda do preço da oferta ${k}"><option value="g">gemas</option><option value="c">coins</option></select><p id="custo${k}"></p></div>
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
        <div class="par tem"><label class="mk"><input type="checkbox" name="aoe"><span>Já tem AoE</span></label><label class="mk"><input type="checkbox" name="zm"><span>Já tem Z-Move</span></label></div>
        <label>Outros gastos, em gemas<input type="text" name="extra" inputmode="numeric" placeholder="0"></label>
        <table class="ivs"><thead><tr><th scope="col">Stat</th><th scope="col">IV</th><th scope="col">Refino</th></tr></thead><tbody>
        ${STATS.map((n, i) => `<tr><th scope="row">${n}</th><td><input type="number" data-iv="${i}" min="1" max="${IV_MAX}" inputmode="numeric" aria-label="IV de ${n}"><i class="medidor"><b></b></i></td><td><input type="number" data-r="${i}" min="0" max="${REFINO_MAX}" inputmode="numeric" aria-label="Refino de ${n}"></td></tr>`).join('')}</tbody></table>
        <div class="acoes"><button type="button" class="bt" data-ac="iv32">IVs em 32</button><button type="button" class="bt" data-ac="r0">Zerar refino</button><button type="button" class="bt" data-ac="lv">Usar level do ${outro(k)}</button></div>
      </form></details>`;
    $('ficha' + k).dataset.c = c;
  }
  $('especies').innerHTML = [...especies.keys()].map(n => `<option value="${esc(n)}">`).join('');

  const LINHAS = [['sinc', 'Nota sincera', 'gr sinc'], ['compra', 'Compra', ''], ['venda', 'Venda', ''], ['forca', 'Força', ''], ['jogo', 'Nota do jogo', ''], ['hp', 'HP de combate', 'ini'], ['pve', 'Poder PvE', ''], ['pvp', 'Poder PvP', ''], ['res', 'Resistência', 'fim'],
    ...STATS.map((n, i) => ['s' + i, n, '']), ['soma', 'Soma', '']];
  $('barras').innerHTML = LINHAS.map(([id, n, cl]) => `<div class="lin ${cl}" id="l-${id}"><b class="v a"></b><div class="barra a"><i></i></div><p>${n}<small></small></p><div class="barra b"><i></i></div><b class="v b"></b></div>`).join('');

  const semMega = (sp, n) => !especies.get(n).mega && PS.opcoes(n)[0] !== n; // última evolução de quem ainda teria Mega
  let topoLv = LEVEL_TOPO; // o controle de level estica quando alguém digita um level maior
  function preencher(k) {
    const f = F[k], fm = $('form' + k), e = fm.elements, foco = document.activeElement;
    const por = (el, v) => { if (el !== foco) el.value = v; };
    por(e.sp, f.sp);
    const l = PS.destinos(f.sp);
    e.alvo.innerHTML = l.map(n => `<option value="${esc(n)}">${esc(n)}${semMega(f.sp, n) ? ' (sem Mega)' : ''}</option>`).join(''); e.alvo.value = f.alvo;
    $('alvoL' + k).hidden = l.length < 2;
    e.p.value = f.p; e.sh.checked = !!f.sh;
    por(e.q, f.q.toFixed(3)); e.qr.value = f.q; por(e.lv, f.lv); { const t = Math.log10(topoLv = Math.max(LEVEL_TOPO, topoLv, f.lv)); e.lvr.value = Math.round(1000 * Math.log10(f.lv) / t); }
    por(e.extra, f.extra ? int(f.extra) : ''); e.aoe.checked = !!f.aoe; e.zm.checked = !!f.zm; $('moeda' + k).value = f.moeda || 'g';
    por($('preco' + k), f.preco == null ? '' : int(f.preco));
    fm.querySelectorAll('[data-iv]').forEach(x => { const v = f.iv[x.dataset.iv]; por(x, v); x.nextElementSibling.firstChild.style.width = 100 * v / IV_MAX + '%'; });
    fm.querySelectorAll('[data-r]').forEach(x => por(x, f.r[x.dataset.r]));
  }

  /* ---------- desenho do duelo ---------- */
  function desenhar() {
    const igual = conf.base === 'igual', duelo = nivelDuelo(), nivel = k => (igual ? duelo : F[k].lv);
    const R = {}; for (const k of LADOS) R[k] = PS.avaliar({ ...F[k], lv: nivel(k) });
    const a = R.A, b = R.B, J = {}, P = {}, L = {}, Q = {};
    for (const k of LADOS) { J[k] = PS.precoJusto(F[k], conf); L[k] = PS.luta({ ...F[k], lv: nivel(k) }); Q[k] = PS.forca100(F[k]); const g = PS.emGemas(F[k], conf); P[k] = g ? { gemas: g, ...PS.julgarPreco(g, J[k].compra, J[k].venda, undefined, 100, J[k].teto) } : null; }
    marcar('base', conf.base);
    { const n = $('nivelDuelo'); if (n !== document.activeElement) n.value = int(duelo); n.style.width = Math.max(4, n.value.length) + 2.5 + 'ch'; $('nivelAuto').hidden = !conf.duelo;
      $('nivelTexto').textContent = !igual ? 'Desligado: cada um no level atual.' : conf.duelo ? 'Os dois neste level.' : F.A.lv === F.B.lv ? 'Os dois já estão neste level.' : `O ${F.A.lv < F.B.lv ? 'A' : 'B'} foi igualado ao mais alto.`; }
    for (const k of LADOS) {
      const f = F[k], n = R[k].nome, ch = n + f.sh, el = $('arte' + k);
      $('nome' + k).textContent = n;
      $('selo' + k).textContent = [f.sp !== n ? f.sp : '', exemplo ? 'exemplo' : auto[k] ? 'a melhor versão possível' : ''].filter(Boolean).map(t => '· ' + t).join(' ');
      $('tipos' + k).innerHTML = selo(f) + tipos(n);
      $('custo' + k).innerHTML = P[k] ? `<span class="nv n${P[k].nivel}">${P[k].rotulo}</span> ${P[k].lucro > 0 ? `Vendendo, sobram <b>${redondo(P[k].lucro)}</b> gemas` : P[k].nivel === 1 ? 'Acima do preço justo de venda' : 'Dentro do preço justo'}${f.moeda === 'c' ? ` · ${int(P[k].gemas)} gemas` : ''}` : 'Coloque o preço para saber se compensa.';
      $('fatos' + k).innerHTML = [['Força', tagForca(f, true) + `<small title="IV do ataque que ele usa"> · IV ${PS.indicesAtaque(n).map(i => f.iv[i]).join(' e ')}</small>` + (J[k].banguela ? '<em class="bang" title="IV do ataque abaixo de 16: nasceu com pouco dano">banguela</em>' : '')], ['Nota sincera', notaTag(R[k], true)], ['Nota do jogo', tagJogo(R[k].jogo)], ['Potência', 'P' + f.p], ['Qualidade', f3(f.q)], ['IV', f.iv.reduce((x, y) => x + y) + '<small>/192</small>'], ['Level', cor(corLv(f.lv), int(f.lv)) + (nivel(k) !== f.lv ? `<small title="Poder e HP de combate calculados neste level"> → ${int(nivel(k))}</small>` : '')]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('');
      $('luta' + k).innerHTML = [['HP de combate', L[k].hp], ['Poder PvE', L[k].pve], ['Poder PvP', L[k].pvp]].map(([t, v]) => `<div title="${int(v)}, no level ${int(nivel(k))}"><dt>${t}</dt><dd>${grande(v)}</dd></div>`).join('');
      const inv = itens(f).filter(x => x.conta), anuncio = Math.round(PS.emGemas(f, conf) || 0), total = anuncio + inv.reduce((t, x) => t + x.total, 0) + (f.extra || 0), chE = [ch, f.sp].join();
      $('inv' + k).innerHTML = !total ? '' : `<p>Investimento total<b>${int(total)}<small> gemas</small></b></p><div>${anuncio ? `<span class="an" title="Preço do anúncio: ${int(anuncio)} gemas">Anúncio ${grande(anuncio)}</span>` : ''}${inv.map(x => { const d = `${x.qtd > 1 ? x.qtd + '× ' : ''}${x.nome}: ${int(x.total)} gemas`; return x.k === 'level' ? `<span title="${esc(d)}">Nv ${int(duelo)}</span>` : `<i>${icone(x.k, f, d)}${x.qtd > 1 ? `<em>${x.qtd}</em>` : ''}</i>`; }).join('')}${f.extra ? `<span title="Outros gastos: ${int(f.extra)} gemas">+${int(f.extra)}</span>` : ''}</div>`;
      if (el.dataset.ch !== chE) {
        el.dataset.ch = chE; el.classList.toggle('evolui', f.sp !== n); $('canto' + k).style.setProperty('--t', `var(--t-${especies.get(n).tipos[0]})`);
        el.innerHTML = arte(n, f.sh, 320) + (f.sp === n ? '' : `<div class="evo" title="${esc(f.sp)} evolui para ${esc(n)}">${arte(f.sp, f.sh, 120)}<svg viewBox="0 0 100 60" aria-hidden="true"><path d="M4 50C34 52 62 44 80 18"/><path d="M62 21 82 14 88 35"/></svg></div>`);
      }
      $('evo' + k).hidden = PS.destinos(f.sp).length < 2;
      $('canto' + k).classList.toggle('ativo', ativo === k);
    }

    /* miolo: as quatro respostas do versus, com a Força na frente */
    const est = LADOS.filter(k => !J[k].conhecida), til = k => (J[k].conhecida ? '' : '~');
    $('placar4').innerHTML = [['forca', 'Força', k => Q[k], k => int(Q[k]), k => `IV ${PS.indicesAtaque(R[k].nome).map(i => F[k].iv[i]).join(' e ')} · Máx ${int(PS.faixaForca(R[k].nome, R[k].cat.cat)[1])}`], ['nota', 'Nota sincera', k => R[k].cat.nota, k => f1(R[k].cat.nota), k => PS.CATEGORIAS[R[k].cat.cat].nome], ['compra', 'Compra', k => J[k].compra, k => til(k) + grande(J[k].compra), k => coins(J[k].compra)], ['venda', 'Venda', k => J[k].venda, k => til(k) + grande(J[k].venda), k => coins(J[k].venda)]]
      .map(([id, t, v, mostra, sub]) => { const x = v('A'), y = v('B'), g = Math.abs(x / (y || 1e-9) - 1) < 5e-3 ? '' : x > y ? 'a' : 'b', c = k => `<b class="${k.toLowerCase()}">${mostra(k)}${sub(k) ? `<small>${sub(k)}</small>` : ''}</b>`; return `<div class="pl ${id}" data-g="${g}">${c('A')}<span>${t}${id === 'compra' || id === 'venda' ? '<small>gemas</small>' : ''}</span>${c('B')}</div>`; }).join('');
    $('placarSub').textContent = est.length ? `~ estimativa: há poucos anúncios de ${[...new Set(est.map(k => (especies.get(R[k].nome).lendario ? 'lendário' : PS.CATEGORIAS[R[k].cat.cat].nome)))].join(' e ')} para medir.` : 'Preço justo de cada um, sem contar itens.';

    const linha = (id, x, y, fmt, max, o = {}) => {
      const el = $('l-' + id), w = n => (n == null ? 0 : Math.max(1.5, Math.min(100, 100 * n / (max || 1)))) + '%', q = s => el.querySelector(s);
      const nulo = x == null || y == null, g = nulo || Math.abs(x - y) < 1e-9 ? '' : x > y !== !!o.menor ? 'a' : 'b', rz = nulo ? 0 : Math.max(x, y) / Math.min(x, y);
      el.dataset.g = g; el.classList.toggle('fora', !!o.fora);
      q('.v.a').innerHTML = (o.ia ? `<i title="IV">${o.ia}</i>` : '') + fmt(x); q('.v.b').innerHTML = fmt(y) + (o.ib ? `<i title="IV">${o.ib}</i>` : '');
      q('.barra.a i').style.width = w(x); q('.barra.b i').style.width = w(y);
      q('small').textContent = nulo ? o.nulo || 'lendário não tem' : !g ? 'igual' : o.menor ? `${g.toUpperCase()} custa menos` : `${g.toUpperCase()} ${o.pct && rz > 5 ? int(rz) + '×' : '+' + (o.pct ? pct(rz - 1) : fmt(Math.abs(x - y)))}`;
    };
    linha('sinc', a.cat.nota, b.cat.nota, f1, 10); linha('jogo', a.jogo, b.jogo, f3, 10); for (const [q, x] of [['.v.a', a.jogo], ['.v.b', b.jogo]]) if (x != null) $('l-jogo').querySelector(q).innerHTML = tagJogo(x);
    { const x = $('l-sinc'); x.querySelector('.v.a').innerHTML = notaTag(a); x.querySelector('.v.b').innerHTML = notaTag(b); if (a.cat.cat !== b.cat.cat || a.nome !== b.nome) { x.dataset.g = ''; x.querySelector('small').textContent = 'cada um na sua categoria'; } }
    for (const k of ['compra', 'venda']) linha(k, J.A[k], J.B[k], redondo, Math.max(J.A[k], J.B[k]), { pct: 1 });
    for (const k of ['hp', 'pve', 'pvp']) linha(k, L.A[k], L.B[k], grande, Math.max(L.A[k], L.B[k]), { pct: 1 });
    linha('forca', Q.A, Q.B, int, Math.max(Q.A, Q.B), { pct: 1 }); for (const [q, k] of [['.v.a', 'A'], ['.v.b', 'B']]) $('l-forca').querySelector(q).innerHTML = tagForca(F[k]);
    linha('res', a.poder.resistencia, b.poder.resistencia, int, Math.max(a.poder.resistencia, b.poder.resistencia), { pct: 1 });
    const mx = Math.max(...a.lv, ...b.lv), fora = (r, i) => i === 5 || ((i === 1 || i === 3) && !r.ataque.includes(i));
    STATS.forEach((_, i) => linha('s' + i, a.lv[i], b.lv[i], int, mx, { ia: F.A.iv[i], ib: F.B.iv[i], pct: 1, fora: fora(a, i) && fora(b, i) }));
    linha('soma', a.soma, b.soma, int, Math.max(a.soma, b.soma), { pct: 1 });

    $('radar').innerHTML = radar(a.lv, b.lv);
    $('leitura').innerHTML = leitura(a, b, J, P).map(t => `<li>${t}</li>`).join('');
    regua(R); barraBuild();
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
  const notaTag = (r, comTopo) => { const c = PS.CATEGORIAS[r.cat.cat]; return `<span class="nt c-${r.cat.cat}" title="Nota sincera ${f1(r.cat.nota)} entre os ${c.nome} de ${esc(r.nome)}. Está no ${topo(r)} dos que nascem nessa categoria."><i>${c.nome}</i>${f1(r.cat.nota)}</span>${comTopo ? `<small class="top">${topo(r)}</small>` : ''}`; };
  /* as 10 cores da nota do jogo. Na Força, elas vão do Mín ao Máx daquela espécie na versão dela */
  const corNota = n => PS.limitar(Math.floor(n), 0, 9);
  /* level: até 999, 1.000, 1.500, 2.000 e daí de mil em mil, até 8.000 */
  const corLv = n => (n < 1000 ? 0 : n < 1500 ? 1 : n < 2000 ? 2 : Math.min(9, 1 + Math.floor(n / 1000)));
  const cor = (c, t) => `<span class="q q${c}">${t}</span>`, tagJogo = n => (n == null ? '—' : cor(corNota(n), f3(n))), tagForca = (f, comMax) => { const n = f.alvo || f.sp, c = PS.categoria(f), v = PS.forca100(f), [a, b] = PS.faixaForca(n, c); return `<span class="q q${PS.corForca(n, c, v)}" title="${esc(n)} ${PS.CATEGORIAS[c].nome}: Força de ${int(a)} (Mín) a ${int(b)} (Máx)">${int(v)}</span>${comMax ? `<small>/${int(b)}</small>` : ''}`; };
  const coins = g => { const v = g * conf.coins; return '≈ ' + (v >= 1e12 ? f1(v / 1e12) + ' tri' : v >= 1e9 ? f1(v / 1e9) + ' bi' : int(v / 1e6) + ' mi') + ' coins'; };
  const grande = v => (v >= 1e12 ? casas(v / 1e12) + ' tri' : v >= 1e9 ? casas(v / 1e9) + ' bi' : v >= 1e6 ? casas(v / 1e6) + ' mi' : v >= 1e5 ? int(v / 1e3) + ' mil' : redondoOuInt(v)), casas = v => v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0).replace('.', ','), redondoOuInt = v => int(v);
  const selo = f => { const c = PS.classe(f); return c === 'Normal' ? '' : `<span class="tipo brilho">${c}</span>`; };
  const lado = k => `<b class="${k.toLowerCase()}">${k}</b>`;
  function leitura(a, b, J, P) {
    const l = [];
    for (const k of LADOS) {
      const j = J[k], p = P[k];
      if (p) l.push(`${lado(k)} por ${int(p.gemas)}: ${p.gemas <= j.compra ? 'abaixo do preço justo de compra. Bom para comprar' : p.gemas <= j.teto ? 'dentro do preço justo. Dá para negociar até <strong>' + redondo(j.compra) + '</strong>' : 'acima do preço justo de venda. Está caro'}.`);
      if (j.banguela) l.push(`O ${lado(k)} é banguela: o IV do ataque dele é menor que 16.${F[k].sh ? ' Por ser shiny ainda sai, mas por bem menos.' : F[k].p === 5 ? ' Só compensa barato, porque é difícil de revender.' : ' Normal assim quase ninguém compra: o investimento é o mesmo de um P5.'}`);
      l.push(`Anúncios como o ${lado(k)} pedem de <strong>${redondo(j.de)} a ${redondo(j.ate)}</strong>.${j.level >= 50 ? ` Só o level dele vale <strong>${redondo(j.level)}</strong>.` : ''}`);
    }
    const m = (n, x, y) => Math.abs(x / y - 1) < 5e-4 ? `${n}: iguais.` : `${n}: ${lado(x > y ? 'A' : 'B')} na frente por ${pct(Math.max(x, y) / Math.min(x, y) - 1)}.`;
    l.push(m('Força', PS.forca100(F.A), PS.forca100(F.B)), m('Resistência', a.poder.resistencia, b.poder.resistencia));
    const pa = PS.poder100(F.A), pb = PS.poder100(F.B), fr = pa > pb ? 'A' : 'B', fc = outro(fr), lv = PS.levelDeEmpate(F[fr], F[fc]);
    if (Math.abs(pa / pb - 1) > 5e-4) l.push(`Com o ${lado(fc)} no level ${int(F[fc].lv)}, o ${lado(fr)} já iguala o conjunto dele no level <strong>${int(lv)}</strong>.`);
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
    $('refTexto').textContent = `O conjunto de ${nome} em cada categoria: Força, HP, DEF e SP.DEF. A nota 0,0 é o começo da faixa e 10,0 é o fim. Onde as faixas se cruzam, um Normal ótimo passa um P5 fraco.`;
    const linhas = REFERENCIAS.map(r => ({ nome: r.nome, classe: r.classe, r: PS.avaliar({ ...r, sp: nome, alvo: nome, lv }) }));
    for (const k of LADOS) if (R[k].nome === nome) linhas.push({ nome: 'Oferta ' + k, classe: 'lado-' + k.toLowerCase(), lado: k, r: PS.avaliar({ ...F[k], lv }) });
    linhas.sort((x, y) => x.r.poder.geral - y.r.poder.geral);
    const max = PS.regua(nome, 'SP5')[1] * 1.02, x = v => 100 * v / max;
    $('regua').innerHTML = Object.entries(PS.CATEGORIAS).map(([c, g]) => {
      const [lo, hi] = PS.regua(nome, c), meus = LADOS.filter(k => R[k].nome === nome && R[k].cat.cat === c);
      return `<div class="faixa"><b>${g.nome}</b><div class="fx-t"><i class="c-${c}" style="left:${x(lo)}%;width:${x(hi) - x(lo)}%"></i>${LADOS.filter(k => R[k].nome === nome && !meus.includes(k)).map(k => `<u class="${k.toLowerCase()}" style="left:${x(PS.poder100(F[k]))}%"></u>`).join('')}${meus.map(k => `<span class="pino lado-${k.toLowerCase()}" style="left:${x(PS.poder100(F[k]))}%" title="Nota ${f1(R[k].cat.nota)}"><b>${k}</b></span>`).join('')}</div><small>${int(lo)} a ${int(hi)}</small></div>`;
    }).join('');
    const u = R[ladoRef].ataque, fora = i => i === 5 || ((i === 1 || i === 3) && !u.includes(i));
    $('refs').innerHTML = `<thead><tr><th scope="col" class="esq">Versão</th><th scope="col">Nota sincera</th><th scope="col">Nota do jogo</th><th scope="col">Conjunto</th><th scope="col">Resist.</th>${STATS.map((n, i) => `<th scope="col" class="${fora(i) ? 'fora' : ''}">${n}</th>`).join('')}</tr></thead><tbody>${
      linhas.reverse().map(x => `<tr class="${x.classe}"><th scope="row">${x.nome}</th><td>${notaTag(x.r)}</td><td>${tagJogo(x.r.jogo)}</td><td class="forte">${int(x.r.poder.geral)}</td><td>${int(x.r.poder.resistencia)}</td>${x.r.lv.map((v, i) => `<td class="${fora(i) ? 'fora' : ''}">${int(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }
  const marcar = (id, k) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === k));

  /* ---------- Full Build: o que entra no custo ---------- */
  function barraBuild() {
    const gs = Object.keys(GRUPOS), ligados = gs.filter(g => conf.build[g]), full = ligados.length === gs.length, P = k => PS.precoItem(k, conf), alvo = nivelDuelo();
    const total = k => { const l = itens(F[k]).filter(x => x.conta), an = Math.round(PS.emGemas(F[k], conf) || 0), t = an + l.reduce((s, x) => s + x.total, 0) + (F[k].extra || 0); return `<div class="tot ${k.toLowerCase()}"><small>Investimento total do ${k}</small><b>${int(t)}</b><span>${[...(an ? [`Anúncio (${int(an)})`] : []), ...l.map(x => `${x.qtd > 1 ? x.qtd + '× ' : ''}${x.nome} (${int(x.total)})`), ...(F[k].extra ? [`Outros gastos (${int(F[k].extra)})`] : [])].join(' + ') || (ligados.length ? 'não falta nada' : 'nenhum item ligado')}</span></div>`; };
    const html = v => `<label class="chave"><input type="checkbox" data-full ${full ? 'checked' : ''}><span></span><b>Full Build</b></label>
      ${Object.entries(GRUPOS).map(([g, [n, ks]]) => `<button type="button" data-g="${g}" aria-pressed="${conf.build[g]}">${ks.length ? icone(ks[0], { sp: 'Charmander', alvo: 'Mega Charizard Y' }, '') : ''}${n}<small>${g === 'lv' ? 'até' : ks.map(k => int(P(k))).join(' / ')}</small></button>`).join('')}<input class="ate" type="text" inputmode="numeric" data-alvo aria-label="Upar até o level" title="Upar os dois até este level. Vazio: o maior dos dois" value="${int(alvo)}">
      <button type="button" class="bt" data-precos>Preços dos itens</button>${v ? `<div class="tots">${total('A')}${total('B')}</div>` : ''}<small class="pf">Só para você saber o investimento: não muda Compra nem Venda. Itens: ${esc(conf.itensEm || PS.ITENS.fonte + ' de ' + PS.ITENS.ate)}.</small>`;
    for (const e of document.querySelectorAll('.build')) { const x = html(e.closest('#t-duelo')); if (e.dataset.h === x) continue; const cs = 'button,input', foco = e.contains(document.activeElement) ? [...e.querySelectorAll(cs)].indexOf(document.activeElement) : -1; e.dataset.h = x; e.innerHTML = x; e.querySelector('[data-full]').indeterminate = !full && ligados.length > 0; if (foco >= 0) e.querySelectorAll(cs)[foco]?.focus(); }
  }
  const mudouConf = () => { gravar('ps:conf', conf); LADOS.forEach(preencher); desenhar(); if (tela === 'ofertas') ofertas(); };
  for (const e of document.querySelectorAll('.build')) {
    e.addEventListener('change', ev => { if (ev.target.dataset.alvo != null) { const v = gemas(ev.target.value); definirDuelo(v); delete e.dataset.h; return mudouConf(); } if (ev.target.dataset.full == null) return; for (const g in GRUPOS) conf.build[g] = ev.target.checked; mudouConf(); });
    e.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.g) { conf.build[b.dataset.g] = !conf.build[b.dataset.g]; mudouConf(); } else precosDosItens(); });
  }
  /* preços vindos da extensão: média das vendas das últimas 48 h */
  function lerPrecos(t) {
    t = String(t || '').trim(); if (!t.startsWith('pokegarimpo-itens:')) return false;
    try { const o = JSON.parse(decodeURIComponent(t.slice(18))), n = Object.keys(PS.ITENS.itens).filter(k => Number(o.p && o.p[k]) > 0), v = Number(o.mc) || 0, ps = Number(o.ps) || 0; if (!n.length && !v && !ps) throw 0; if (v) { conf.ajuste.compra = PS.limitar(v, 0.2, 4); conf.ajuste.venda = PS.limitar(Number(o.mv) || v, 0.2, 4); } if (ps) conf.ajuste.piso = PS.limitar(ps, 20, 1e5); for (const k of n) conf.itens[k] = Math.round(PS.limitar(Number(o.p[k]), 1, 1e9)); if (n.length) conf.itensEm = 'média de 48 h em ' + new Date(Number(o.em) || Date.now()).toLocaleDateString('pt-BR'); mudouConf(); toast([n.length && `Preços de ${n.length} itens atualizados`, (v || ps) && 'preço justo ajustado pelo mercado de hoje'].filter(Boolean).join(' e ') + '.'); return true; }
    catch { toast('Esse código de preços não é válido.'); return true; }
  }
  function precosDosItens() {
    const d = $('dlg');
    d.innerHTML = `<form method="dialog"><div class="cab"><h2 id="dlgT">Preços dos itens, em gemas</h2><button class="bt" value="">Fechar</button></div><p class="nota">Item pronto, feito com 10 fragmentos. O level segue a XP do jogo: Nv 2.000 custa 8 vezes o Nv 1.000, e Nv 5.000, 125 vezes. Os valores iniciais são de uma data: troque pelos que você vê no Mercado.</p>
      <div class="itens">${Object.entries(PS.ITENS.itens).map(([k, x]) => `<label>${x.nome}<input type="text" inputmode="numeric" data-item="${k}" value="${int(PS.precoItem(k, conf))}"></label>`).join('')}<label>1 gema em coins<input type="text" inputmode="numeric" data-coins value="${int(conf.coins)}"></label><label>Upar até o Nv 1.000<input type="text" inputmode="numeric" data-level value="${int(conf.level)}"></label></div><button type="button" class="bt" data-volta>Voltar aos preços de referência</button></form>`;
    d.oninput = ev => { const t = ev.target, v = gemas(t.value, true); if (t.dataset.item) { if (v == null) delete conf.itens[t.dataset.item]; else conf.itens[t.dataset.item] = v; conf.itensEm = 'editados por você'; } else if (t.dataset.coins != null) conf.coins = v || PS.ITENS.coinsPorGema; else if (t.dataset.level != null) conf.level = v ?? PS.ITENS.level; mudouConf(); };
    d.querySelector('[data-volta]').onclick = () => { conf.itens = {}; conf.itensEm = ''; conf.coins = PS.ITENS.coinsPorGema; conf.level = PS.ITENS.level; conf.ajuste = { compra: 1, venda: 1, piso: 0 }; mudouConf(); d.close(''); };
    d.onclose = () => { d.oninput = null; }; d.returnValue = ''; d.showModal();
  }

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
    F[k] = PS.sanear({ sp, alvo: formaDe[sp], p: o.p, q: o.q ?? 1, sh: o.sh, iv: o.iv, r: o.r, lv: o.lv ?? F[k].lv, aoe: o.aoe, zm: o.zm });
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
    mudou(k); escolherLado(k, true); mesmoNoOutro(k);
  }
  /* se o outro lado já tem ficha de outra espécie, oferece trocar pelo mesmo Pokémon */
  function mesmoNoOutro(k) {
    const o = outro(k); if (auto[o] || PS.opcoes(F[o].sp).some(n => PS.opcoes(F[k].sp).includes(n))) return;
    toast(`A oferta ${o} é ${F[o].sp}.`, () => { auto[o] = true; mudou(k); }, `Comparar com ${F[k].sp}`);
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
  const gemas = (t, zero) => { const n = parseInt(String(t).replace(/\D/g, ''), 10); return Number.isFinite(n) && (n || zero) ? Math.min(n, 9e15) : null; };
  const imagem = l => [...(l || [])].find(f => f.type.startsWith('image/'));
  const digitavel = el => el && (el.matches('input:not([type=checkbox],[type=radio],[type=range]),textarea') || el.isContentEditable);

  document.addEventListener('paste', ev => { // Ctrl+V em qualquer ponto da tela vai para o lado ativo
    if (lerPrecos(ev.clipboardData.getData('text'))) { ev.preventDefault(); if ($('dlg').open) $('dlg').close(''); return; }
    if (tela !== 'duelo' || $('dlg').open) return;
    const f = imagem(ev.clipboardData.files), el = document.activeElement;
    if (f) { ev.preventDefault(); anexar(ativo, f); return; }
    const t = ev.clipboardData.getData('text');
    if (digitavel(el) && !el.id.startsWith('txt') && !PS.lerTexto(t)) return; // uma ficha inteira entra de qualquer lugar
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
    $('moeda' + k).onchange = ev => { F[k].moeda = ev.target.value; if (exemplo) { auto.A = auto.B = exemplo = false; } auto[k] = false; desenhar(); salvarVersus(); };
    $('preco' + k).addEventListener('blur', () => preencher(k));
    $('salvar' + k).onclick = () => guardar(F[k]);
    let antes; // o pop-up abre quando a espécie é confirmada, não a cada letra
    fm.elements.sp.addEventListener('focus', () => (antes = F[k].sp));
    fm.elements.sp.addEventListener('change', () => { if (F[k].sp !== antes) { antes = F[k].sp; escolherLado(k, true); mesmoNoOutro(k); } });
    fm.addEventListener('submit', ev => ev.preventDefault());
    fm.addEventListener('input', ev => {
      const t = ev.target, f = F[k], n = t.name;
      if ($('msg' + k).dataset.recusa) msg(k, ''); // o aviso era sobre o texto recusado
      if (t.dataset.iv) f.iv[t.dataset.iv] = Math.round(PS.num(t.value, 1, IV_MAX, 1));
      else if (t.dataset.r) f.r[t.dataset.r] = Math.round(PS.num(t.value, 0, REFINO_MAX, 0));
      else if (n === 'aoe' || n === 'zm') f[n] = t.checked ? 1 : 0;
      else if (n === 'extra') f.extra = gemas(t.value, true);
      else if (n === 'sp') { const s = PS.acharEspecie(t.value); if (!s || s === f.sp) return; Object.assign(f, PS.sanear({ ...f, sp: s, alvo: formaDe[s], extra: null })); }
      else if (n === 'alvo') { f.alvo = t.value; lembrar(f); }
      else if (n === 'p') f.p = +t.value;
      else if (n === 'sh') f.sh = t.checked ? 1 : 0;
      else if (n === 'q' || n === 'qr') f.q = PS.num(t.value, Q_MIN, Q_MAX, f.q);
      else if (n === 'lv') f.lv = Math.round(PS.num(t.value, 1, LEVEL_MAX, f.lv));
      else if (n === 'lvr') f.lv = Math.round(PS.limitar(10 ** (t.value / 1000 * Math.log10(topoLv)), 1, LEVEL_MAX));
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
    const o = PS.destinos(f.sp), d = $('dlg');
    if (o.length < 2) return;
    const l = o.map(n => ({ n, r: PS.avaliar({ ...f, alvo: n, lv: 100 }), v: PS.precoJusto({ ...f, alvo: n }, conf), x: PS.itensDoBuild({ ...f, alvo: n }, conf).filter(i => i.grupo === 'mega').reduce((t, i) => t + i.total, 0) })).sort((x, y) => y.r.poder.geral - x.r.poder.geral);
    d.innerHTML = `<form method="dialog"><div class="cab"><h2 id="dlgT">Qual forma final para ${esc(f.sp)}?</h2><button class="bt" value="">${inicio ? 'Manter ' + esc(f.alvo) : 'Fechar'}</button></div><div class="ops">${l.map(({ n, r, x, v }, i) =>
      `<button value="${esc(n)}" ${n === f.alvo ? 'aria-current="true"' : ''}>${arte(n, f.sh, 120)}<b>${esc(n)}</b><span>${notaTag(r)}</span><span>Força ${tagForca({ ...f, alvo: n }, true)}</span><span>Compra ${redondo(v.compra)} · Venda ${redondo(v.venda)}</span>${x ? `<span>+ ${int(x)} gemas da pedra</span>` : semMega(f.sp, n) ? '<span class="sem">Sem Mega: não gasta a pedra</span>' : ''}</button>`).join('')}</div>${l.some(i => semMega(f.sp, i.n)) ? '<p class="nota">Compra e Venda não mudam sem a Mega: o mercado já cobra pelo que o Pokémon pode virar. O que muda é a Força, o Poder e a Nota sincera.</p>' : ''}</form>`;
    d.returnValue = '';
    d.onclose = () => { if (d.returnValue) { f.alvo = d.returnValue; lembrar(f); pronto(d.returnValue); } };
    d.showModal();
    d.querySelector('[aria-current]')?.focus();
  }
  $('dlg').addEventListener('click', ev => { if (ev.target === $('dlg')) $('dlg').close(''); });
  $('nivelDuelo').addEventListener('input', ev => { definirDuelo(gemas(ev.target.value)); mudouConf(); });
  $('nivelDuelo').addEventListener('focus', ev => ev.target.select());
  $('nivelDuelo').addEventListener('blur', () => desenhar());
  $('nivelDuelo').addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.target.blur(); });
  $('nivelAuto').onclick = () => { definirDuelo(null); mudouConf(); };
  $('base').onclick = ev => { if (!ev.target.dataset.l) return; conf.base = ev.target.dataset.l; gravar('ps:conf', conf); desenhar(); if (tela === 'ofertas') ofertas(); };
  $('refLado').onclick = ev => { if (ev.target.dataset.l) { ladoRef = ev.target.dataset.l; desenhar(); } };

  /* ---------- link ---------- */
  $('compartilhar').onclick = async () => {
    const u = location.href.split('#')[0] + '#duelo?' + new URLSearchParams({ a: PS.paraLink(F.A), b: PS.paraLink(F.B), ...(conf.duelo ? { n: conf.duelo } : {}) });
    try { await navigator.clipboard.writeText(u); toast('Link copiado. Quem abrir vê esta mesma comparação.'); }
    catch { prompt('Copie o link da comparação:', u); }
  };

  /* ---------- melhorar ---------- */
  $('melLado').onclick = ev => { if (ev.target.dataset.l) { ladoMel = ev.target.dataset.l; melhorar(); } };
  function melhorar() {
    const f = { ...F[ladoMel], lv: 100 }, r = PS.avaliar(f), l = PS.melhorias({ ...f, lv: F[ladoMel].lv }), mx = l[0].ganho || 1, c = PS.precoJusto(F[ladoMel], conf);
    marcar('melLado', ladoMel);
    $('melFicha').className = 'painel mel-ficha ' + ladoMel.toLowerCase();
    $('melFicha').innerHTML = `${arte(r.nome, f.sh, 200)}<h2>${esc(r.nome)}</h2><div class="tipos">${selo(f)}${tipos(r.nome)}</div>
      <p>${notaTag(r, true)}</p><p class="grande">${redondo(c.compra)} a ${redondo(c.venda)}<small>gemas, preço justo de compra e de venda</small></p><a class="bt" href="#duelo">Editar ficha</a>`;
    $('ganhos').innerHTML = l.map(x => `<li><div class="g-t"><b>${x.nome}</b><span>${x.de} → ${x.para}</span></div><div class="g-b"><i style="width:${Math.max(1, 100 * x.ganho / mx)}%"></i></div>
      <div class="g-v"><b>+${pct(x.ganho)}</b><span>conjunto</span></div><div class="g-v"><b>${f1(x.nota)}</b><span>nota ${PS.CATEGORIAS[x.cat].nome}</span></div><div class="g-v"><b>+${redondo(x.gemas)}</b><span>gemas</span></div></li>`).join('');
  }

  /* ---------- ranking ---------- */
  const fl = $('filtros').elements, COL = [['poder', 'Conjunto'], ['forca', 'Força'], ['resistencia', 'Resistência'], ...STATS.map((n, i) => [i, n])];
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
    F[k] = { preco: null, extra: null, sp: n, alvo: PS.destinos(n).includes(n) ? n : PS.opcoes(n)[0], p: c.p, q: c.q, sh: c.sh, iv: [...c.iv], r: [...c.r], lv: Math.round(PS.num(fl.lv.value, 1, LEVEL_MAX, 100)) };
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
    const c = guardar({ ...o, sp, alvo: formaDe[sp], preco: gemas(e.preco.value), moeda: e.moeda.value, lv: o.lv || 1 });
    if (!c) return;
    e.texto.value = e.preco.value = ''; ofertas();
    if (PS.destinos(sp).length > 1) escolher(c, () => { salvarBox(); ofertas(); }, true); else e.texto.focus();
  });
  function ofertas() {
    const vazio = !box.length; 
    for (const id of ['exportar', 'ajustes', 'painelOfertas']) $(id).hidden = vazio;
    $('semOfertas').hidden = !vazio;
    if (vazio) return;
    const l = PS.analisarOfertas(box.map((f, i) => { const r = PS.avaliar({ ...f, lv: 100 }), g = PS.emGemas(f, conf), pj = PS.precoJusto(f, conf); return { f, i, r, poder: r.poder.geral, custo: g, pj, forca: PS.forca100(f), luta: PS.luta(f), itens: PS.itensDoBuild(f, { ...conf, alvoLv: conf.duelo || 0 }).reduce((t, x) => t + (x.conta ? x.total : 0), 0) + (f.extra || 0), n: g ? { ...PS.julgarPreco(g, pj.compra, pj.venda, undefined, 100, pj.teto), razao: pj.compra / g } : null }; }));
    const o = $('ordBox').value, val = x => (o === 'forca' ? x.forca : o === 'nota' ? x.r.cat.nota : o === 'mil' ? (x.n ? x.n.razao : -1) : x.custo == null ? -Infinity : -x.custo);
    l.sort((x, y) => val(y) - val(x)).forEach((x, i) => (x.pos = i + 1));
    const cabe = x => x.custo != null && (conf.orcamento == null || x.custo <= conf.orcamento), ok = l.filter(cabe);
    const melhor = f => ok.reduce((m, x) => (!m || f(x) > f(m) ? x : m), null), forte = melhor(x => x.poder), rende = melhor(x => x.n.razao), diz = x => `${x.n.rotulo} · compra ${redondo(x.pj.compra)} · venda ${redondo(x.pj.venda)}`;
    const cartao = (t, x, d) => `<div class="pick"><p>${t}</p>${x ? `${arte(x.r.nome, x.f.sh, 84)}<div><h3>#${x.pos} ${esc(x.f.sp)}</h3><b>${int(x.custo)} gemas</b><span>${d(x)}</span></div>` : '<span>Nenhuma oferta com preço cabe no orçamento.</span>'}</div>`;
    $('picks').innerHTML = forte && forte === rende ? cartao(ok.length < 2 ? 'Única oferta com preço até agora' : 'Melhor preço e a mais forte', forte, diz)
      : cartao('Melhor preço', rende, diz) + cartao(conf.orcamento == null ? 'Mais forte' : 'Mais forte no orçamento', forte, diz);
    grafico(l.filter(x => x.custo != null));
    const situ = x => x.custo == null ? '<span class="sit">Sem preço</span>' : x.superada ? `<span class="sit ruim">Descarte: #${x.superada.pos} é ${x.superada.poder > x.poder * 1.0005 ? 'mais forte' : 'tão forte quanto'} e ${x.superada.custo < x.custo ? 'custa menos' : 'custa igual'}</span>`
      : !cabe(x) ? '<span class="sit">Acima do orçamento</span>' : x.n.nivel === 1 ? '<span class="sit">Acima do preço justo de venda</span>' : `<span class="sit bom">${x === rende ? 'Melhor preço' : x === forte ? 'Mais forte' : 'Vale considerar'}</span>`;
    $('box').innerHTML = `<thead><tr><th scope="col">#</th><th scope="col" class="esq">Oferta</th><th scope="col">Nota sincera</th><th scope="col">Nota do jogo</th><th scope="col">Força</th><th scope="col">Preço</th><th scope="col">Compra</th><th scope="col">Venda</th><th scope="col">Poder PvE</th><th scope="col">HP de combate</th><th scope="col">Investimento total</th><th scope="col" class="esq">Situação</th><th scope="col">Comparar</th><th scope="col"><span class="so-leitor">Apagar</span></th></tr></thead><tbody>${l.map(x => `<tr class="${x.superada ? 'superada' : ''}">
      <td class="pos">${x.pos}</td><th scope="row" class="esq"><div class="esp">${arte(x.r.nome, x.f.sh, 48, true)}<div><b>${esc(x.f.sp)}</b><div class="tipos">${selo(x.f) || '<span class="tipo comum">Normal</span>'}${x.f.sp !== x.r.nome ? `<small>vira ${esc(x.r.nome)}</small>` : ''}</div></div></div></th>
      <td>${notaTag(x.r)}</td><td>${tagJogo(x.r.jogo)}</td><td>${tagForca(x.f)}</td><td><input class="pr" type="text" inputmode="numeric" data-p="${x.i}" value="${x.f.preco == null ? '' : int(x.f.preco)}" placeholder="${x.f.moeda === 'c' ? 'coins' : 'gemas'}" title="Em ${x.f.moeda === 'c' ? 'coins' : 'gemas'}" aria-label="Preço de ${esc(x.f.sp)}, oferta ${x.pos}"></td><td title="${coins(x.pj.compra)}">${redondo(x.pj.compra)}</td><td title="${coins(x.pj.venda)}">${redondo(x.pj.venda)}</td><td>${grande(x.luta.pve)}</td><td>${grande(x.luta.hp)}</td><td title="Anúncio ${int(x.custo || 0)} + itens ${int(x.itens)}">${int((x.custo || 0) + x.itens)}</td><td class="esq quebra">${x.n ? `<span class="nv n${x.n.nivel}">${x.n.rotulo}</span> ` : ''}${situ(x)}</td>
      <td class="usar"><button type="button" class="bt a" data-l="A" data-i="${x.i}" aria-label="Usar como oferta A">A</button><button type="button" class="bt b" data-l="B" data-i="${x.i}" aria-label="Usar como oferta B">B</button></td><td><button type="button" class="bt" data-x="${x.i}" aria-label="Apagar oferta ${x.pos}, ${esc(x.f.sp)}" title="Apagar">✕</button></td></tr>`).join('')}</tbody>`;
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
    el.innerHTML = `<p class="legenda"><span class="bom">Vale considerar</span><span class="ruim">Superada por outra</span></p><div class="plot"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Preço e conjunto de cada oferta. Os mesmos números estão na tabela abaixo.">
      ${eixo(my, py).map(v => `<line class="gr" x1="${m.e}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.e - 8}" y="${Y(v) + 4}" text-anchor="end">${curto(v)}</text>`).join('')}
      ${eixo(mx, px).map(v => `<text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${curto(v)}</text>`).join('')}
      <text x="${W - m.d}" y="${H - 6}" text-anchor="end">Preço em gemas</text><text x="${m.e - 50}" y="12">Conjunto</text>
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
      dica.innerHTML = `<b>#${x.pos} ${esc(x.f.sp)} ${PS.classe(x.f)}</b>${int(x.custo)} gemas · ${x.n.rotulo}<br>Nota sincera ${f1(x.r.cat.nota)} · Força ${int(x.forca)}`;
      dica.style.left = Math.max(0, Math.min(W - dica.offsetWidth, X(x.custo) - dica.offsetWidth / 2)) + 'px';
      const cima = Y(x.poder) - dica.offsetHeight - 14; dica.style.top = (cima < 0 ? Y(x.poder) + 14 : cima) + 'px';
    };
    svg.onpointerleave = () => (dica.hidden = true);
  }
  $('ordBox').onchange = ofertas;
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
  $('ivV').innerHTML = REFERENCIAS.map((r, i) => `<option value="${i}">${r.nome.replace(/( P5)? M[íá].*/, '')} P${r.p} · Q ${f3(r.q)}</option>`).join('');
  $('ivV').value = 7; $('ivV').onchange = tabelaIv;
  function tabelaIv() {
    const r = REFERENCIAS[$('ivV').value], nome = F.A.alvo;
    $('ivTexto').textContent = `Forma da oferta A: ${nome}. Sem refino.`;
    $('ivs').innerHTML = `<thead><tr><th scope="col" class="esq">IV</th>${STATS.map(n => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: IV_MAX }, (_, i) =>
      `<tr><th scope="row">${i + 1}</th>${PS.statsBase(nome, { ...r, iv: Array(6).fill(i + 1) }).map(v => `<td>${int(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }

  { const lv = [500, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 8000, 10000]; $('tabLevel').innerHTML = `<thead><tr><th scope="col" class="esq">Level</th><th scope="col">Gemas</th><th scope="col">Coins</th></tr></thead><tbody>${lv.map(n => `<tr><th scope="row">${int(n)}</th><td>${int(PS.precoLevel(n))}</td><td>${coins(PS.precoLevel(n))}</td></tr>`).join('')}</tbody>`; }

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
