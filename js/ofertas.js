/* Página Ofertas: a lista do PokeGarimpo em tela cheia, com colunas para ordenar, filtros e comparação de preços.
   As contas ficam em lista.js. O app.js entrega aqui as peças comuns e recebe de volta { abrir, guardar, receber }. */
globalThis.PS_OFERTAS = app => {
  'use strict';
  const L = globalThis.PS_LISTA, { $, esc, int, f1, f3, cor, corLv, corNota, arte, TIPOS, gemas, toast, ler, gravar, conf } = app;
  /* números como no jogo: K, M, B e T, até três algarismos e sem zero sobrando */
  const grande = v => { const [n, u] = v >= 1e12 ? [v / 1e12, 'T'] : v >= 1e9 ? [v / 1e9, 'B'] : v >= 1e6 ? [v / 1e6, 'M'] : v >= 1e5 ? [v / 1e3, 'K'] : [v, '']; return u ? String(Number(n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0))).replace('.', ',') + u : int(v); };
  const curto = v => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1); return grande(Math.round(v / p) * p); };
  const NOMES = PS.STATS.map(n => n.replace('SP.', 'S.'));

  /* ---------- estado ---------- */
  const LIMPO = { N: true, P5: true, S: true, meta: true, off: true, melhores: false, banguela: true, outland: false, aval: 0, forca: null, nota: null, iv: null, lvMin: null, lvMax: null, preco: null, moeda: '', horas: 0, tipos: {} };
  const st = { vista: 'rmt', ordem: [{ k: 'forca', d: -1 }], nivelPoder: null, ...LIMPO, ...ler('ps:ofertas', {}) }; st.tipos = { ...st.tipos }; st.fonte = 'todas'; // a página sempre abre com tudo
  let busca = '', aberta = null, qtd = 100, META = null, pediuMeta = false, naTela = [];
  const salvarEstado = () => gravar('ps:ofertas', st);

  /* ofertas salvas: a chave é a da antiga Box, para não perder o que já foi guardado */
  const daBox = x => { const f = PS.sanear(x); if (!f) return null; const o = x.oferta || {}; f.oferta = { v: String(o.v || '').slice(0, 60), t: Number(o.t) || 0, id: String(o.id || '').slice(0, 40), exato: o.exato !== false, ivt: Number(o.ivt) || f.iv.reduce((a, b) => a + b), lido: o.lido?.forca > 0 ? o.lido : undefined }; return f; };
  const guardadas = ler('ps:box', []); let box = (Array.isArray(guardadas) ? guardadas : []).map(daBox).filter(Boolean);
  const contar = () => { const n = itensDa('todas').length; $('boxN').hidden = !n; $('boxN').textContent = int(n); }; // salvas e listas abertas, sem contar duas vezes o mesmo anúncio
  function salvarBox() { if (!gravar('ps:box', box)) toast('O navegador não deixou salvar. Baixe o CSV para não perder.'); fontes.delete('salvas'); fontes.delete('todas'); contar(); }
  const mesma = f => { const l = PS.paraLink(PS.sanear(f)); return box.findIndex(x => PS.paraLink(x) === l); };
  function guardar(f, oferta) {
    if (mesma(f) >= 0) { toast('Essa oferta já está salva.'); return null; }
    const c = daBox({ ...f, oferta }); box.push(c); salvarBox(); toast(`${c.sp} foi para as ofertas salvas.`); return c;
  }

  /* ---------- listas abertas: PokeGarimpo e CSVs. Ficam só neste navegador ---------- */
  let listas = ler('ps:listas', []); if (!Array.isArray(listas)) listas = [];
  const fontes = new Map(), textoDa = id => { try { return localStorage.getItem('ps:lista:' + id); } catch { return null; } };
  function itensDa(id) { // ofertas cruas, lidas uma vez
    let l = fontes.get(id); if (l) return l;
    if (id === 'salvas') l = box.map((f, i) => ({ ...f.oferta, f, box: i }));
    else if (id === 'todas') { const m = new Map(); for (const x of ['salvas', ...listas.map(y => y.id)]) for (const o of itensDa(x)) { const k = L.chave(o), a = m.get(k); if (!a || a.t <= o.t) m.set(k, o); } l = [...m.values()]; }
    else l = L.deTexto(textoDa(id)) || [];
    fontes.set(id, l); return l;
  }
  function porLista(id, nome, itens) {
    const em = Math.max(...itens.map(o => o.t)) || Date.now(), antes = listas.findIndex(x => x.id === id), x = { id, nome, em, n: itens.length };
    if (antes >= 0) listas[antes] = x; else listas.push(x);
    fontes.set(id, itens); fontes.delete('todas'); avaliadas.clear(); busca = ''; aberta = null; qtd = 100; salvarEstado();
    let coube = true; try { localStorage.setItem('ps:lista:' + id, L.paraTexto(itens)); } catch { coube = false; try { localStorage.removeItem('ps:lista:' + id); } catch { /* bloqueado */ } }
    gravar('ps:listas', listas.filter(y => y.id !== id || coube)); contar(); return coube;
  }
  function tirarLista(id) {
    const i = listas.findIndex(x => x.id === id), [x] = listas.splice(i, 1), itens = itensDa(id); fontes.delete(id); fontes.delete('todas'); avaliadas.clear();
    try { localStorage.removeItem('ps:lista:' + id); } catch { /* bloqueado */ } gravar('ps:listas', listas); const onde = st.fonte; if (onde === id) st.fonte = 'todas'; contar(); abrir();
    toast(`${x.nome} saiu da página.`, () => { porLista(id, x.nome, itens); st.fonte = onde; abrir(); });
  }
  function receber(txt) { // o botão PokeSincero do PokeGarimpo manda a lista no próprio link
    const l = L.deTexto(txt); if (!l || !l.length) { toast('Não consegui ler a lista do PokeGarimpo. Baixe o CSV lá e abra aqui.'); return; }
    st.outland = l.some(o => PS.especies.get(o.f.sp).exclusiva); // os filtros de lá já decidiram se ela entra
    porLista('garimpo', 'PokeGarimpo', l); st.fonte = 'garimpo'; // quem clicou lá quer ver aquela lista toast(`${int(l.length)} ${l.length === 1 ? 'oferta' : 'ofertas'} do PokeGarimpo.`);
  }
  function abrirTexto(txt, nome) {
    let r = null; try { r = L.lerCsv(txt); } catch { /* não é CSV */ }
    if (r && r.itens.length) {
      const coube = porLista('csv-' + PS.norm(nome).slice(0, 60), nome.replace(/\.(csv|txt)$/i, ''), r.itens); st.fonte = 'todas'; abrir();
      toast(`${int(r.itens.length)} ofertas abertas.` + (r.fora ? ` ${int(r.fora)} ${r.fora === 1 ? 'linha ficou' : 'linhas ficaram'} de fora${r.nomes.length ? ': não conheço ' + r.nomes.slice(0, 3).join(', ') : ''}.` : '') + (coube ? '' : ' A lista é grande demais para o navegador guardar: vale até fechar a página.')); return;
    }
    try { // o arquivo que esta página exportava antes
      const novas = JSON.parse(txt).map(daBox).filter(f => f && mesma(f) < 0); box.push(...novas); salvarBox(); st.fonte = 'salvas'; abrir(); toast(novas.length ? `${novas.length} ${novas.length === 1 ? 'oferta importada' : 'ofertas importadas'}.` : 'Nenhuma oferta nova nesse arquivo.');
    } catch { toast('Não reconheci esse arquivo. Abra o CSV do PokeGarimpo ou o dos candidatos.'); }
  }
  const abrirArquivo = async arq => { if (arq) abrirTexto(await arq.text(), arq.name); };

  /* ---------- avaliação: guardada por lista, refeita só quando algo que muda a conta muda ---------- */
  const avaliadas = new Map(); let rep = null, repDe = null;
  const repetidos = () => { const l = itensDa('todas'); if (repDe !== l) { repDe = l; rep = L.repetidos(l); avaliadas.clear(); } return rep; }; // olha todas as listas: o anúncio novo pode estar em outra
  function linhasDa(id) {
    repetidos();
    const c = { ...conf, alvoLv: conf.duelo || 0, nivelPoder: st.nivelPoder }, k = JSON.stringify([conf.build, conf.itens, conf.coins, conf.level, conf.ajuste, conf.duelo, st.nivelPoder, Boolean(META)]), l = itensDa(id), g = avaliadas.get(id);
    if (g && g.k === k && g.l === l) return g.r;
    const rep = repetidos(), r = l.map((o, i) => { const g = rep.get(L.chave(o)); return { o, i, j: L.avaliar(o, c, META), vezes: g, nova: g && L.chave(g[0]) !== L.chave(o) ? g[0] : null }; }); avaliadas.set(id, { k, l, r }); return r;
  }

  /* ---------- colunas ---------- */
  const quando = t => { if (!t) return ''; const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} ${m < 2880 ? 'dia' : 'dias'}`; };
  const aprox = x => (x.o.exato || x.o.lido ? '' : '<i class="ap" title="Aproximado: esta lista só trouxe o IV total">≈</i>');
  const dinheiro = (v, coins) => `<b class="${coins ? 'co' : 'gm'}">${v}</b>`;
  const pedido = o => (o.f.preco ? grande(o.f.preco) + (o.f.moeda === 'c' ? ' coins' : '') : 'sem preço');
  const etiqueta = j => `<span class="sel n${j.nivel}${j.forte && j.nivel < 5 ? ' forte' : ''}">${j.rotulo}</span>`;
  const DESENHO = [0, 1, 2, 5, 4, 3];
  function hexagono(o, j, grande) { // os seis IVs, na ordem da ficha do jogo; o ataque usado ganha um ponto
    const pt = (i, v) => { const a = (-90 + i * 60) * Math.PI / 180; return [(Math.cos(a) * 40 * v).toFixed(1), (Math.sin(a) * 40 * v).toFixed(1)]; }, pol = f => DESENHO.map((_, i) => pt(i, f(i)).join()).join(' '), v = k => Math.max(0.06, o.f.iv[k] / 32);
    return `<svg class="rd${grande ? ' gde' : ''}" viewBox="${grande ? '-84 -62 168 124' : '-43 -43 86 86'}" role="img" aria-label="IVs: ${DESENHO.map(k => PS.STATS[k] + ' ' + o.f.iv[k]).join(', ')}"><polygon class="rf" points="${pol(() => 1)}"/><polygon class="rm" points="${pol(() => 0.5)}"/><polygon class="ri" points="${pol(i => v(DESENHO[i]))}"/>${DESENHO.map((k, i) => (j.at.includes(k) ? `<circle cx="${pt(i, v(k))[0]}" cy="${pt(i, v(k))[1]}" r="${grande ? 3 : 7}"/>` : '') + (grande ? `<text class="${j.at.includes(k) ? 'us' : ''}" x="${pt(i, i % 3 ? 1.42 : 1.25)[0]}" y="${Number(pt(i, 1.25)[1]) + 4}">${NOMES[k]} ${o.f.iv[k]}</text>` : '')).join('')}</svg>`;
  }
  function nomeDe({ o, j }) {
    const f = o.f, u = j.uso, vira = f.alvo === f.sp ? '' : f.alvo.replace(new RegExp('^(Mega|Primal) ' + f.sp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?= |$)'), '$1'), mostra = f.sh ? (f.p === 5 ? 'Shiny P5' : 'Shiny') : 'P' + f.p;
    return `<button type="button" class="po" title="${esc(f.sp)}${vira ? ', avaliado como ' + esc(f.alvo) : ''}" aria-expanded="false">${arte(f.alvo, f.sh, 44, true)}<span><b>${esc(f.sp)}${vira ? ` <small>→ ${esc(vira)}</small>` : ''}</b><span class="us"><i class="u${f.sh ? ' sh' : f.p === 5 ? ' p5' : ''}">${mostra}</i>${j.meta ? '<i class="u me">META</i>' : ''}${j.banguela ? '<i class="u bg" title="IV do ataque menor que 16">banguela</i>' : j.tanque ? '<i class="u tq" title="HP, DEF e SP.DEF muito altos">tanque</i>' : ''}${u?.pvp ? `<i class="u pvp" title="Quanto do top 100 do PvP usa">PvP ${Math.round(u.pvp)}%</i>` : ''}${u?.hunt ? '<i class="u hu" title="Está entre os que mais farmam">Hunt</i>' : ''}</span></span></button>`;
  }
  /* chave: [título, explicação, valor para ordenar, célula, vistas onde aparece, começa do menor] */
  const V = { rmt: 'Revender', hunt: 'Hunt', pvp: 'PvP', tudo: 'Tudo' };
  const COLUNAS = {
    pk: ['Pokémon', 'Ordena pela forma final', x => x.o.f.alvo + ' ' + x.o.f.sp, null, '', true],
    forca: ['Força', 'Ataque que ele usa, na forma final e sem level. A cor vai do Mín ao Máx da espécie', x => x.j.forca, x => aprox(x) + `<b class="q q${x.j.cor} fo">${int(x.j.forca)}</b>`, ''],
    nota: ['Nota sincera', 'De 0,0 a 10,0 dentro da categoria dele', x => x.j.nota, x => `<b class="q q${corNota(x.j.nota)} ns">★ ${f1(x.j.nota)}</b>`, ''],
    iv: ['IVs', 'IV do ataque que ele usa e o desenho dos seis. Ordena pelo IV do ataque', x => x.j.ivAtq, x => `<span class="ivs-c">${x.o.exato || x.o.lido ? `<b title="IV do ataque">${Math.round(x.j.ivAtq)}</b>` : '<b title="Esta lista só trouxe o IV total">?</b>'}${x.o.exato ? hexagono(x.o, x.j) : ''}</span>`, ''],
    lv: ['Nível', '', x => x.o.f.lv, x => cor(corLv(x.o.f.lv), int(x.o.f.lv)), ''],
    preco: ['Preço', 'Preço do anúncio. Coins e gemas são ordenados juntos, tudo em gemas', x => x.j.gemas, x => (x.o.f.preco ? dinheiro(grande(x.o.f.preco), x.j.coins) + (x.j.coins ? `<small>= ${x.j.gemas < 100 ? f1(x.j.gemas) : grande(x.j.gemas)} gemas</small>` : '') : '<small>sem preço</small>'), '', true],
    justo: ['Compra – Venda', 'Pague até o primeiro número e peça o segundo. Ordena pela Venda', x => x.j.venda * (x.j.coins ? 1 / conf.coins : 1), x => `${curto(x.j.compra)} – <b>${curto(x.j.venda)}</b>`, 'rmt tudo'],
    lucro: ['Lucro', 'Vendendo pela Venda, já sem a comissão', x => x.j.lucroG, x => (x.j.lucro == null ? '—' : `<span class="${x.j.lucro > 0 ? 'mais' : 'menos'}">${x.j.lucro > 0 ? '+' : '−'}${curto(Math.abs(x.j.lucro))}</span>`), 'rmt tudo'],
    pve: ['Poder PvE', '', x => x.j.pve, x => `<b>${grande(x.j.pve)}</b>`, 'hunt tudo'],
    pvp: ['Poder PvP', '', x => x.j.pvp, x => `<b>${grande(x.j.pvp)}</b>`, 'pvp tudo'],
    hp: ['HP de combate', '', x => x.j.hp, x => grande(x.j.hp), 'hunt pvp tudo'],
    custo: ['Investimento', 'O anúncio mais os itens ligados em Filtros, em gemas', x => x.j.custo, x => (x.j.custo == null ? '—' : grande(x.j.custo)), 'hunt pvp tudo', true],
    aval: ['Avaliação', 'Do melhor para o pior preço', x => (x.nova ? -1 : x.j.nivel + (x.j.forte && x.j.nivel < 5 ? 0.5 + x.j.nivel / 100 : 0)), x => (x.nova ? `<span class="sel" title="Este mesmo Pokémon foi anunciado de novo depois">Antiga</span><small>última: ${pedido(x.nova)}</small>` : etiqueta(x.j)) + (x.nova ? '' : x.grupo > 1 ? x.vence ? '<small title="Outro da mesma forma final custa igual ou menos, sem perder em Força, conjunto nem level. Clique na linha para ver">há melhor</small>' : x.j.nivel < 2 ? '' : `<small class="mais" title="São ${int(x.grupo)} da mesma forma final na tela, e nenhum custa igual ou menos sem perder em Força, conjunto ou level">nenhum melhor</small>` : ''), ''],
    ivt: ['IV total', '', x => x.o.ivt, x => int(x.o.ivt), 'tudo'],
    q: ['Qualidade', '', x => x.o.f.q, x => f3(x.o.f.q), 'tudo'],
    jogo: ['Nota do jogo', '', x => x.j.jogo, x => (x.j.jogo == null ? '—' : cor(corNota(x.j.jogo), f3(x.j.jogo))), 'tudo'],
    vend: ['Vendedor', 'Clique no nome para copiar', x => x.o.v.toLowerCase() || null, x => (x.o.v ? `<button type="button" class="nick" data-nick="${esc(x.o.v)}" title="Copiar ${esc(x.o.v)}">${esc(x.o.v)}</button>` : '—'), ''],
    t: ['Visto', 'Quando este anúncio foi visto', x => x.o.t || null, x => `<small>${quando(x.o.t) || '—'}</small>`, ''],
    vs: ['Versus', 'Manda para um dos lados do Versus', null, () => '<span class="lados"><button type="button" class="bt a" data-l="A" aria-label="Usar como oferta A">A</button><button type="button" class="bt b" data-l="B" aria-label="Usar como oferta B">B</button></span>', '']
  };
  const colunas = () => Object.keys(COLUNAS).filter(k => !COLUNAS[k][4] || COLUNAS[k][4].split(' ').includes(st.vista));

  /* ---------- filtro e ordem ---------- */
  function passa(x) {
    const { o: { f, v, t }, j } = x, cat = f.sh ? 'S' : f.p === 5 ? 'P5' : 'N', ge = (a, b) => b == null || (a != null && a >= b);
    if (!st[cat] || !(j.meta ? st.meta : st.off) || (!st.banguela && j.banguela && !j.tanque)) return false;
    if (busca && !busca.every(b => PS.norm(f.sp).includes(b) || PS.norm(f.alvo).includes(b) || v.toLowerCase().includes(b))) return false;
    if (st.aval && x.nova) return false; // a avaliação de um anúncio antigo não vale mais
    if (st.aval === 'forte' ? !j.forte : st.aval && j.nivel < st.aval) return false;
    const inclui = Object.keys(st.tipos).filter(k => st.tipos[k] === 1); if ((inclui.length && !j.tipos.some(k => inclui.includes(k))) || j.tipos.some(k => st.tipos[k] === -1)) return false;
    if (st.moeda && st.moeda !== f.moeda) return false;
    if (st.preco != null && !(j.gemas != null && j.gemas <= st.preco)) return false;
    if (st.horas && !(t >= Date.now() - st.horas * 36e5)) return false;
    return ge(j.forca, st.forca) && ge(j.nota, st.nota) && ge(j.ivAtq, st.iv) && ge(f.lv, st.lvMin) && (st.lvMax == null || f.lv <= st.lvMax);
  }
  function comparar(a, b) {
    for (const { k, d } of st.ordem) {
      const v = COLUNAS[k]?.[2]; if (!v) continue; const x = v(a), y = v(b); if (x == null || y == null) { if (x == null && y == null) continue; return x == null ? 1 : -1; } // sem valor fica no fim nos dois sentidos
      const c = typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y; if (c) return c * d;
    }
    return Boolean(a.nova) - Boolean(b.nova) || b.o.t - a.o.t || a.i - b.i; // empatou: o anúncio que vale vem antes dos antigos
  }
  function ordenarPor(k) { // a coluna anterior vira o desempate: clique em Preço e depois em Pokémon para ver cada espécie do mais barato ao mais caro
    const a = st.ordem[0]; st.ordem = [{ k, d: a?.k === k ? -a.d : COLUNAS[k][5] ? 1 : -1 }, ...st.ordem.filter(x => x.k !== k)].slice(0, 3); salvarEstado(); qtd = 100; pintar();
  }

  /* ---------- barra de filtros ---------- */
  const NUMEROS = [['forca', 'Força mínima', '0'], ['nota', 'Nota sincera mínima', '0,0'], ['iv', 'IV do ataque mínimo', '1'], ['lvMin', 'Nível de', '1'], ['lvMax', 'Nível até', 'sem limite'], ['preco', 'Preço até, em gemas', 'sem limite'], ['nivelPoder', 'Comparar Poder no nível', 'o de cada um']];
  const ativos = () => NUMEROS.filter(([k]) => st[k] != null).length + (st.aval ? 1 : 0) + (st.moeda ? 1 : 0) + (st.horas ? 1 : 0) + Object.values(st.tipos).filter(Boolean).length;
  const lerNumero = (k, t) => { if (k !== 'nota') return gemas(t); const n = parseFloat(String(t).replace(',', '.')); return n > 0 ? Math.min(n, 10) : null; }, mostrar = (k, v) => (v == null ? '' : k === 'nota' ? String(v).replace('.', ',') : int(v));
  $('ofNumeros').innerHTML = `<label>Avaliação<select id="ofAval"><option value="0">Todas</option><option value="2">Justo ou melhor</option><option value="4">Vale conferir ou melhor</option><option value="5">Compre ou melhor</option><option value="6">Só Imperdível</option><option value="forte">Forte e barato, Normal forte</option></select></label>` + NUMEROS.map(([k, t, v]) => `<label>${t}<input type="text" inputmode="${k === 'nota' ? 'decimal' : 'numeric'}" data-num="${k}" placeholder="${v}" autocomplete="off"></label>`).join('')
    + '<label>Moeda<select id="ofMoeda"><option value="">Gemas e coins</option><option value="g">Só gemas</option><option value="c">Só coins</option></select></label><label>Visto<select id="ofHoras"><option value="0">Quando for</option><option value="1">Na última hora</option><option value="6">Nas últimas 6 horas</option><option value="24">Nas últimas 24 horas</option><option value="72">Nos últimos 3 dias</option></select></label>';
  const CHAVES = [['N', 'Normal'], ['P5', 'P5'], ['S', 'Shiny'], null, ['meta', 'META', 'Os mais usados no PvP e no Hunt'], ['off', 'Off-meta', 'Quem não está no META'], null, ['banguela', 'Banguelas', 'IV do ataque menor que 16'], ['outland', 'Outland'], null, ['melhores', 'Só os melhores', 'Tira quem perde para outro da mesma forma final: igual ou mais caro, sem ganhar em Força, conjunto nem level']];
  $('ofVistas').innerHTML = Object.entries(V).map(([k, t]) => `<button type="button" data-v="${k}">${t}</button>`).join('');
  $('ofChaves').innerHTML = CHAVES.map(c => (c ? `<button type="button" class="ch" data-ch="${c[0]}" title="${c[2] || ''}">${c[1]}</button>` : '<i></i>')).join('');
  $('ofTipos').innerHTML = '<span>Tipos: um clique mostra só ele, dois tiram.</span>' + Object.entries(TIPOS).map(([k, t]) => `<button type="button" class="ch" data-tipo="${k}">${t}</button>`).join('');
  function pintarBarra() {
    for (const b of $('ofVistas').children) b.setAttribute('aria-pressed', b.dataset.v === st.vista);
    for (const b of $('ofChaves').querySelectorAll('button')) b.setAttribute('aria-pressed', Boolean(st[b.dataset.ch]));
    for (const b of $('ofTipos').querySelectorAll('button')) { const v = st.tipos[b.dataset.tipo] || 0; b.dataset.e = v; b.setAttribute('aria-pressed', v === 1); b.setAttribute('aria-label', TIPOS[b.dataset.tipo] + (v === 1 ? ', só ele' : v === -1 ? ', fora' : '')); }
    for (const i of $('ofNumeros').querySelectorAll('[data-num]')) if (i !== document.activeElement) i.value = mostrar(i.dataset.num, st[i.dataset.num]);
    $('ofAval').value = String(st.aval); $('ofMoeda').value = st.moeda; $('ofHoras').value = String(st.horas); const n = ativos(); $('ofMaisN').textContent = n || ''; $('ofMaisN').hidden = !n;
    const abas = [{ id: 'todas', nome: 'Todas as listas', n: itensDa('todas').length }, ...listas, { id: 'salvas', nome: 'Salvas', n: box.length }];
    $('ofFontes').innerHTML = abas.map(x => `<span class="${x.id === st.fonte ? 'on' : ''}"><button type="button" data-fonte="${esc(x.id)}" aria-pressed="${x.id === st.fonte}" ${x.em ? `title="Vista em ${new Date(x.em).toLocaleString('pt-BR')}"` : ''}>${esc(x.nome)}${x.n != null ? ` <b>${int(x.n)}</b>` : ''}</button>${x.em ? `<button type="button" class="x" data-tirar="${esc(x.id)}" aria-label="Tirar ${esc(x.nome)} da página" title="Tirar da página">✕</button>` : ''}</span>`).join('');
  }

  /* ---------- tabela ---------- */
  function abrir() {
    if (!pediuMeta) { pediuMeta = true; fetch('precos.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(t => { if (t?.meta?.pvp && t.meta.hunt) { META = t.meta; if (!$('t-ofertas').hidden) pintar(); } }).catch(() => { /* sem a lista de META: segue sem ela */ }); }
    if (!['todas', 'salvas'].includes(st.fonte) && !listas.some(x => x.id === st.fonte)) st.fonte = 'todas';
    pintar();
  }
  function pintar() {
    const todas = linhasDa(st.fonte), nada = !box.length && !listas.length; pintarBarra(); $('ofVazio').hidden = !nada; $('ofUso').hidden = nada; $('ofBaixar').hidden = nada; if (nada) return;
    const deFora = !st.outland ? todas.filter(x => x.j.outland && passa(x)).length : 0;
    let l = todas.filter(x => (st.outland || !x.j.outland) && passa(x)); L.marcarMelhores(l.filter(x => !x.nova)); if (st.melhores) l = l.filter(x => !x.nova && !x.vence); const antigas = l.filter(x => x.nova).length;
    naTela = l.sort(comparar); const cs = colunas(), prim = st.ordem.find(o => cs.includes(o.k));
    $('ofInfo').innerHTML = `<b>${int(l.length)}</b> ${l.length === todas.length ? (l.length === 1 ? 'oferta' : 'ofertas') : 'de ' + int(todas.length)}${deFora ? ` · ${int(deFora)} de Outland ${deFora === 1 ? 'escondida' : 'escondidas'}` : ''}${antigas ? ` · ${int(antigas)} ${antigas === 1 ? 'antiga' : 'antigas'}` : ''}`;
    $('ofLimpar').hidden = !(ativos() || busca || CHAVES.some(c => c && st[c[0]] !== LIMPO[c[0]]));
    $('ofCab').innerHTML = `<tr>${cs.map(k => { const [t, dica, v] = COLUNAS[k], o = st.ordem.find(y => y.k === k); return `<th scope="col" class="c-${k}" ${o && o === prim ? `aria-sort="${o.d < 0 ? 'descending' : 'ascending'}"` : ''}>${v ? `<button type="button" data-k="${k}" title="${esc(dica)}">${t}</button>` : `<span title="${esc(dica)}">${t}</span>`}</th>`; }).join('')}</tr>`;
    if (aberta != null && !l.some(x => idDe(x) === aberta)) aberta = null;
    $('ofCorpo').innerHTML = l.length ? '' : `<tr class="nada"><td colspan="${cs.length}">${todas.length ? 'Nenhuma oferta com esses filtros.' : 'Nenhuma oferta salva ainda. Abra uma linha de outra lista e clique em Salvar.'}</td></tr>`; feitas = 0; maisLinhas();
  }
  const idDe = x => st.fonte + '|' + x.i; let feitas = 0;
  function maisLinhas() {
    const cs = colunas(); $('ofCorpo').insertAdjacentHTML('beforeend', naTela.slice(feitas, qtd).map((x, n) => { const ab = idDe(x) === aberta; return linha(x, feitas + n, cs, ab) + (ab ? detalhe(x, cs) : ''); }).join('')); feitas = Math.min(qtd, naTela.length); $('ofMaisLinhas').hidden = naTela.length <= qtd; ligarDetalhe();
  }
  const linha = (x, n, cs, ab) => `<tr data-n="${n}" class="${x.j.meta ? 'meta' : ''}${x.nova ? ' velha' : ''}${ab ? ' ab' : ''}">${cs.map(k => (k === 'pk' ? `<th scope="row" class="c-pk">${ab ? nomeDe(x).replace('aria-expanded="false"', 'aria-expanded="true"') : nomeDe(x)}</th>` : `<td class="c-${k}">${COLUNAS[k][3](x)}</td>`)).join('')}</tr>`;
  function alternar(n) { const x = naTela[n], id = idDe(x); aberta = aberta === id ? null : id; redesenhar(n); }
  function redesenhar(n) { // troca só as linhas que mudaram, sem perder o lugar da rolagem
    const cs = colunas(); for (const d of $('ofCorpo').querySelectorAll('.det')) d.remove();
    for (const tr of $('ofCorpo').querySelectorAll('tr[data-n]')) { const x = naTela[tr.dataset.n], ab = idDe(x) === aberta; tr.classList.toggle('ab', ab); tr.querySelector('.po').setAttribute('aria-expanded', ab); if (ab) tr.insertAdjacentHTML('afterend', detalhe(x, cs)); }
    ligarDetalhe(); if (n != null) $('ofCorpo').querySelector(`tr[data-n="${n}"] .po`)?.focus({ preventScroll: true });
  }

  /* ---------- a oferta aberta: números, gráfico e as outras da mesma forma final ---------- */
  const parecidas = x => naTela.filter(y => y.o.f.alvo === x.o.f.alvo && y.j.gemas != null && (!y.nova || y === x)); // preço de anúncio antigo não entra na comparação
  function detalhe(x, cs) {
    const { o, j } = x, f = o.f, l = parecidas(x), salva = o.box != null ? o.box : mesma(f), un = j.coins ? 'coins' : 'gemas', q = (t, v, s) => `<div><dt>${t}</dt><dd>${v}</dd>${s ? `<small>${s}</small>` : ''}</div>`, [a, b] = PS.faixaForca(f.alvo, j.cat);
    /* os que ganham dele vêm primeiro; o resto, pela Força mais próxima */
    const ganha = y => y !== x && x.j.gemas != null && y.j.gemas <= x.j.gemas && y.j.forca >= x.j.forca, outras = l.filter(y => y !== x).sort((c, d) => ganha(d) - ganha(c) || Math.abs(c.j.forca - j.forca) - Math.abs(d.j.forca - j.forca)).slice(0, 6), meio = l.length > 2 ? [...l].sort((c, d) => c.j.gemas - d.j.gemas)[l.length >> 1].j.gemas : null;
    const dif = y => { const p = Math.round((y.j.gemas / j.gemas - 1) * 100); return j.gemas == null ? '' : p === 0 ? 'mesmo preço' : p < 0 ? `<span class="mais">${-p}% mais barato</span>` : `${p > 999 ? grande(y.j.gemas / j.gemas) + ' vezes o preço' : p + '% mais caro'}`; };
    return `<tr class="det"><td colspan="${cs.length}"><div class="dt">
      <div class="dt-a">${o.exato ? hexagono(o, j, true) : ''}<dl>${q('Força', aprox(x) + int(j.forca), `de ${int(a)} a ${int(b)}${f.alvo !== f.sp ? ' como ' + esc(f.alvo) : ''}`)}${q('Nota sincera', f1(j.nota), PS.CATEGORIAS[j.cat].nome)}${q('Compra', curto(j.compra), 'pague até, em ' + un)}${q('Venda', curto(j.venda), 'dá para pedir')}${q('Lucro', j.lucro == null ? '—' : (j.lucro > 0 ? '+' : '−') + curto(Math.abs(j.lucro)), 'sem a comissão')}${q('HP de combate', grande(j.hp))}${q('Poder PvE', grande(j.pve), 'no nível ' + int(st.nivelPoder || f.lv))}${q('Poder PvP', grande(j.pvp), 'no nível ' + int(st.nivelPoder || f.lv))}${j.custo == null ? '' : q('Investimento', grande(j.custo), j.itens.length ? 'gemas, com ' + j.itens.map(i => (i.qtd > 1 ? i.qtd + '× ' : '') + i.nome).join(', ') : 'gemas')}</dl>
        ${j.contra ? `<p>${j.contra.alcanca ? `Pronto, com as pedras: este ${curto(j.contra.este)}, P5 igual ${curto(j.contra.outro)}.` : 'Nenhum P5 chega nessa Força.'}</p>` : ''}${o.exato ? '' : '<p>Esta lista não trouxe os seis IVs. No Versus, eles entram aproximados: confira na ficha do jogo.</p>'}
        <div class="acoes"><button type="button" class="bt cheio" data-l="A">Usar como A</button><button type="button" class="bt cheio" data-l="B">Usar como B</button>${salva >= 0 ? `<button type="button" class="bt" data-apagar="${salva}">Tirar das salvas</button>` : '<button type="button" class="bt" data-salvar>Salvar</button>'}${o.v ? `<button type="button" class="bt" data-nick="${esc(o.v)}">Copiar vendedor</button>` : ''}${o.box != null ? `<label class="linha">Preço<input class="pr" type="text" inputmode="numeric" data-preco="${o.box}" value="${f.preco == null ? '' : int(f.preco)}" placeholder="${un}"></label>` : ''}</div></div>
      <div class="dt-b">${x.vezes ? `<h2>Este mesmo Pokémon, ${int(x.vezes.length)} anúncios</h2><p>${x.nova ? 'Você está vendo um antigo. ' : ''}O mais novo vem primeiro.</p><table class="hist"><thead><tr><th scope="col">Visto</th><th scope="col">Vendedor</th><th scope="col">Nível</th><th scope="col">Preço</th></tr></thead><tbody>${x.vezes.slice(0, 8).map((y, i) => `<tr class="${i ? '' : 'ultima'}"><th scope="row">${new Date(y.t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${L.chave(y) === L.chave(o) ? ' · este' : ''}</th><td>${y.v ? `<button type="button" data-nick="${esc(y.v)}" title="Copiar ${esc(y.v)}">${esc(y.v)}</button>` : '—'}</td><td>${int(y.f.lv)}</td><td>${y.f.preco ? dinheiro(grande(y.f.preco), y.f.moeda === 'c') : '—'}</td></tr>`).join('')}</tbody></table>${x.vezes.length > 8 ? `<p>E mais ${int(x.vezes.length - 8)}.</p>` : ''}` : ''}<h2>Preço dos outros ${esc(f.alvo)}</h2>${l.length < 2 ? '<p>É o único com preço nesta lista. Abra mais anúncios para comparar.</p>' : `<p>${int(l.length)} na tela${meio ? `, com preço do meio em ${curto(meio)} gemas` : ''}. ${x.nova ? 'Os anúncios antigos não entram na conta.' : x.vence ? 'Há melhor: outro custa igual ou menos, sem perder em Força, conjunto nem level.' : j.gemas == null ? '' : 'Nenhum ganha deste em tudo.'}</p>
        <div class="gr-of"></div><table><thead><tr><th scope="col">Oferta</th><th scope="col">Força</th><th scope="col">Nota</th><th scope="col">Nível</th><th scope="col">Preço</th><th scope="col"><span class="so-leitor">Diferença de preço</span></th></tr></thead><tbody>${outras.map(y => `<tr><th scope="row"><button type="button" data-ir="${naTela.indexOf(y)}">${y.o.f.sh ? (y.o.f.p === 5 ? 'Shiny P5' : 'Shiny') : 'P' + y.o.f.p}${y.o.f.sp !== f.sp ? ' ' + esc(y.o.f.sp) : ''}</button></th><td>${cor(y.j.cor, int(y.j.forca))}</td><td>${f1(y.j.nota)}</td><td>${int(y.o.f.lv)}</td><td>${dinheiro(grande(y.o.f.preco), y.j.coins)}</td><td>${dif(y)}</td></tr>`).join('')}</tbody></table>`}</div></div></td></tr>`;
  }
  /* preço × Força, em escala logarítmica: anúncio bom fica em cima e à esquerda */
  function grafico(el, x) {
    const l = parecidas(x).filter(y => y.j.gemas > 0).slice(0, 800); if (!l.includes(x) && x.j.gemas) l.push(x); if (l.length < 2) return el.remove();
    const W = Math.max(260, el.clientWidth), H = 200, m = { e: 40, d: 14, t: 12, b: 34 }, gs = l.map(y => y.j.gemas), fs = l.map(y => y.j.forca), g0 = Math.log10(Math.min(...gs) * 0.8), g1 = Math.log10(Math.max(...gs) * 1.25), folga = Math.max(10, (Math.max(...fs) - Math.min(...fs)) * 0.1), f0 = Math.max(0, Math.min(...fs) - folga), f1_ = Math.max(...fs) + folga;
    const X = v => m.e + (Math.log10(v) - g0) / (g1 - g0) * (W - m.e - m.d), Y = v => H - m.b - (v - f0) / (f1_ - f0) * (H - m.t - m.b);
    let marcas = []; for (let p = Math.floor(g0); p <= g1; p++) for (const n of [1, 2, 5]) { const v = n * 10 ** p; if (Math.log10(v) >= g0 && Math.log10(v) <= g1) marcas.push(v); } const cabem = Math.floor((W - 60) / 58); if (marcas.length > cabem) marcas = marcas.filter(v => /^1/.test(v.toExponential())); if (marcas.length > cabem) marcas = marcas.filter((_, i) => i % 2 === 0);
    const bruto = (f1_ - f0) / 4, b10 = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 5, 10].map(n => n * b10).find(n => n >= bruto), ys = []; for (let v = Math.ceil(f0 / passo) * passo; v <= f1_; v += passo) ys.push(v);
    const cats = Object.entries(PS.CATEGORIAS).filter(([k]) => l.some(y => y !== x && y.j.cat === k));
    el.innerHTML = `<p class="lg">${cats.map(([k, c]) => `<span class="c-${k}">${c.nome}</span>`).join('')}<span class="este">este</span></p><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Preço e Força dos ${esc(x.o.f.alvo)} desta lista. A tabela abaixo traz os mais parecidos.">${ys.map(v => `<line x1="${m.e}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.e - 7}" y="${Y(v) + 4}" text-anchor="end">${int(v)}</text>`).join('')}${marcas.map(v => `<text x="${X(v)}" y="${H - m.b + 16}" text-anchor="middle">${v < 1 ? f1(v) : grande(v)}</text>`).join('')}<text x="${W - m.d}" y="${H - 3}" text-anchor="end">Preço em gemas</text>${l.filter(y => y !== x).map(y => `<circle class="c-${y.j.cat}" cx="${X(y.j.gemas).toFixed(1)}" cy="${Y(y.j.forca).toFixed(1)}" r="5"/>`).join('')}${x.j.gemas ? `<circle class="este" cx="${X(x.j.gemas)}" cy="${Y(x.j.forca)}" r="8"/>` : ''}</svg><div class="dica" hidden></div>`;
    const svg = el.querySelector('svg'), dica = el.querySelector('.dica'); let perto = null;
    svg.onpointermove = svg.onpointerdown = ev => { // o ponto mais próximo responde, sem exigir mira
      const b = svg.getBoundingClientRect(), d = y => Math.hypot(X(y.j.gemas) - (ev.clientX - b.left) * W / b.width, Y(y.j.forca) - (ev.clientY - b.top) * H / b.height); perto = l.reduce((p, y) => (d(y) < d(p) ? y : p)); dica.hidden = d(perto) > 36; svg.style.cursor = dica.hidden ? '' : 'pointer'; if (dica.hidden) { perto = null; return; }
      dica.innerHTML = `<b>${esc(perto.o.f.sp)} ${PS.CATEGORIAS[perto.j.cat].nome}</b>${grande(perto.j.gemas)} gemas · Força ${int(perto.j.forca)} · Nv ${int(perto.o.f.lv)}`;
      dica.style.left = Math.max(0, Math.min(W - dica.offsetWidth, X(perto.j.gemas) - dica.offsetWidth / 2)) + 'px'; const y = svg.offsetTop + Y(perto.j.forca) - dica.offsetHeight - 12; dica.style.top = (y < 0 ? y + dica.offsetHeight + 26 : y) + 'px';
    };
    svg.onpointerleave = () => (dica.hidden = true); svg.onclick = () => { if (perto && perto !== x) irPara(naTela.indexOf(perto)); };
  }
  function ligarDetalhe() { const el = $('ofCorpo').querySelector('.gr-of'); if (el && !el.firstChild) grafico(el, naTela.find(x => idDe(x) === aberta)); }
  function irPara(n) { if (n >= qtd) { qtd = Math.ceil((n + 1) / 100) * 100; maisLinhas(); } aberta = idDe(naTela[n]); redesenhar(n); $('ofCorpo').querySelector(`tr[data-n="${n}"]`).scrollIntoView({ block: 'center' }); }

  /* ---------- cliques ---------- */
  const mudar = () => { salvarEstado(); qtd = 100; pintar(); $('ofRola').scrollTop = 0; };
  const copiar = async t => { try { await navigator.clipboard.writeText(t); toast(`${t} copiado. Cole na busca do Mercado.`); } catch { prompt('Copie o vendedor:', t); } };
  $('ofFontes').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.tirar) return tirarLista(b.dataset.tirar); st.fonte = b.dataset.fonte; aberta = null; mudar(); };
  $('ofVistas').onclick = ev => { if (ev.target.dataset.v) { st.vista = ev.target.dataset.v; mudar(); } };
  $('ofChaves').onclick = ev => { const k = ev.target.dataset.ch; if (k) { st[k] = !st[k]; mudar(); } };
  $('ofTipos').onclick = ev => { const k = ev.target.dataset.tipo; if (!k) return; const v = st.tipos[k] || 0; if (v === -1) delete st.tipos[k]; else st.tipos[k] = v === 1 ? -1 : 1; mudar(); };
  $('ofNumeros').addEventListener('input', ev => { const t = ev.target; if (t.dataset.num) st[t.dataset.num] = lerNumero(t.dataset.num, t.value); else if (t.id === 'ofAval') st.aval = t.value === 'forte' ? 'forte' : Number(t.value); else if (t.id === 'ofMoeda') st.moeda = t.value; else st.horas = Number(t.value); mudar(); });
  $('ofNumeros').addEventListener('focusout', () => setTimeout(pintarBarra));
  $('ofBusca').oninput = ev => { busca = ev.target.value.trim() ? ev.target.value.toLowerCase().split(/[\s,]+/).map(x => x.trim()).filter(Boolean) : ''; mudar(); };
  $('ofLimpar').onclick = () => { Object.assign(st, LIMPO, { tipos: {}, nivelPoder: null }); busca = $('ofBusca').value = ''; mudar(); };
  $('ofMais').onclick = () => { const p = $('ofPainel'); p.hidden = !p.hidden; $('ofMais').setAttribute('aria-expanded', !p.hidden); };
  $('ofCab').onclick = ev => { const k = ev.target.dataset.k; if (k) { ordenarPor(k); $('ofCab').querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); $('ofRola').scrollTop = 0; } };
  $('ofMaisLinhas').onclick = () => { qtd += 100; maisLinhas(); };
  new IntersectionObserver(l => { if (l.some(x => x.isIntersecting) && naTela.length > qtd) { qtd += 100; maisLinhas(); } }, { root: $('ofRola'), rootMargin: '600px' }).observe($('ofMaisLinhas'));
  $('ofCorpo').onclick = ev => {
    const b = ev.target.closest('button'), det = ev.target.closest('.det'), tr = det ? det.previousElementSibling : ev.target.closest('tr[data-n]'); if (!tr) return; const n = Number(tr.dataset.n), x = naTela[n], { o } = x;
    if (!b || b.classList.contains('po')) { if (!det && (b || !getSelection().toString())) alternar(n); return; }
    if (b.dataset.nick) return copiar(b.dataset.nick);
    if (b.dataset.ir) return irPara(Number(b.dataset.ir));
    if (b.dataset.l) { app.usar(b.dataset.l, o.f); toast(`${o.f.sp} é a oferta ${b.dataset.l} no Versus.${o.exato ? '' : ' IVs aproximados.'}`, () => { location.hash = '#duelo'; }, 'Ver o Versus'); return; }
    if (b.dataset.salvar != null) { if (guardar(o.f, { v: o.v, t: o.t, id: o.id, exato: o.exato, ivt: o.ivt, lido: o.lido })) { pintarBarra(); redesenhar(); } return; }
    if (b.dataset.apagar) { const antes = [...box], [y] = box.splice(b.dataset.apagar, 1); salvarBox(); if (st.fonte === 'salvas') aberta = null; abrir(); toast(`${y.sp} saiu das salvas.`, () => { box = antes; salvarBox(); abrir(); }); }
  };
  $('ofCorpo').addEventListener('change', ev => { const i = ev.target.dataset.preco; if (i == null) return; box[i].preco = gemas(ev.target.value); salvarBox(); pintar(); });

  /* ---------- entrada e saída ---------- */
  for (const id of ['ofAbrir', 'ofAbrir2']) $(id).onclick = () => $('ofArq').click();
  $('ofArq').onchange = ev => { const a = ev.target.files[0]; ev.target.value = ''; abrirArquivo(a); };
  $('ofBaixar').onclick = () => { if (!naTela.length) return toast('Não há nada na lista para baixar.'); const u = URL.createObjectURL(new Blob([L.paraCsv(naTela)], { type: 'text/csv' })), a = document.createElement('a'); a.href = u; a.download = 'pokesincero_' + new Date().toLocaleDateString('sv-SE') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  const tela = $('t-ofertas'); let entrou = 0;
  addEventListener('dragenter', ev => { if (!tela.hidden && [...ev.dataTransfer.types].includes('Files')) { entrou++; tela.classList.add('solta'); } }); addEventListener('dragleave', () => { if (entrou && !--entrou) tela.classList.remove('solta'); });
  addEventListener('drop', ev => { entrou = 0; tela.classList.remove('solta'); if (!tela.hidden) abrirArquivo([...ev.dataTransfer.files].find(a => /\.(csv|json|txt)$/i.test(a.name))); });
  document.addEventListener('paste', ev => { if (tela.hidden || $('dlg').open || ev.defaultPrevented || ev.target.closest?.('input,textarea')) return; const t = ev.clipboardData.getData('text'); if (PS.lerTexto(t)) { ev.preventDefault(); mostrarForm(true); $('novaOferta').elements.texto.value = t; $('novaOferta').elements.preco.focus(); } else if (/^\ufeff?[^\n]*pokemon[^\n]*preco/i.test(t)) { ev.preventDefault(); abrirTexto(t, 'Colado'); } });
  const mostrarForm = v => { $('novaOferta').hidden = !v; $('ofColar').setAttribute('aria-expanded', v); };
  for (const id of ['ofColar', 'ofColar2']) $(id).onclick = () => { mostrarForm($('novaOferta').hidden); if (!$('novaOferta').hidden) $('novaOferta').elements.texto.focus(); };
  $('novaOferta').addEventListener('submit', ev => {
    ev.preventDefault();
    const e = ev.target.elements, o = PS.lerTexto(e.texto.value), av = $('avisoOferta'), sp = o && PS.acharEspecie(o.especie);
    const erro = !o ? 'Não reconheci esse texto. No jogo, use o “Copiar p/ ChatGPT” da ficha e cole o conteúdo inteiro.' : !sp ? `A espécie “${o.especie}” não está na lista.`
      : !(o.p >= 1 && o.p <= 5 && o.q >= PS.Q_MIN && o.q <= PS.Q_MAX) || !o.iv || o.iv.some(v => v < 1 || v > PS.IV_MAX) ? 'Faltou potência, qualidade ou IVs no texto. Cole a ficha pelo Versus e complete os campos lá.' : '';
    av.textContent = erro; if (erro) { e.texto.focus(); return; }
    const c = guardar({ ...o, sp, alvo: app.formaDe[sp], preco: gemas(e.preco.value), moeda: e.moeda.value, lv: o.lv || 1 }, { t: Date.now() }); if (!c) return;
    e.texto.value = e.preco.value = ''; st.fonte = 'salvas'; abrir();
    if (PS.destinos(sp).length > 1) app.escolher(c, () => { salvarBox(); abrir(); }, true); else e.texto.focus();
  });
  let largura = 0; new ResizeObserver(() => { // a oferta aberta ocupa só o que está à vista, e o gráfico acompanha
    const w = $('ofRola').clientWidth; if (!w || w === largura) return; largura = w; $('ofRola').style.setProperty('--vis', w + 'px'); const g = $('ofCorpo').querySelector('.gr-of'); if (g) { g.replaceChildren(); ligarDetalhe(); }
  }).observe($('ofRola'));

  (globalThis.requestIdleCallback || setTimeout)(contar); return { abrir, guardar, receber };
};
