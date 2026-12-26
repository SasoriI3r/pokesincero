/* Interface do PokeSincero. As contas ficam em nucleo.js. */
(() => {
  'use strict';
  const { STATS, REFERENCIAS, especies, IV_MAX, LEVEL_MAX, REFINO_MAX, Q_MIN, Q_MAX } = PS;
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
    A: { sp: 'Mega Charizard Y', alvo: 'Mega Charizard Y', p: 2, q: 1.726, sh: 1, iv: [31, 19, 28, 18, 32, 5], r: [8, 3, 6, 8, 6, 0], lv: 11986 },
    B: { sp: 'Mega Charizard Y', alvo: 'Mega Charizard Y', p: 4, q: 1.8, sh: 1, iv: [32, 32, 32, 32, 32, 32], r: [0, 0, 0, 0, 0, 0], lv: 11986 }
  };
  const F = {};                          // as duas fichas
  const auto = { A: true, B: true };     // true: o usuário ainda não mexeu neste lado
  let ativo = 'A', ladoRef = 'A', ladoMel = 'A', exemplo = true;
  let box = (Array.isArray(ler('ps:box', [])) ? ler('ps:box', []) : []).map(PS.sanear).filter(Boolean);

  function carregar() {
    const h = location.hash.split('?')[1], q = h && new URLSearchParams(h);
    const a = q && PS.deLink(q.get('a')), b = q && PS.deLink(q.get('b'));
    if (a && b) { F.A = a; F.B = b; auto.A = auto.B = false; exemplo = false; return; }
    const s = ler('ps:duelo', null), sa = s && PS.sanear(s.A), sb = s && PS.sanear(s.B);
    if (sa && sb) { F.A = sa; F.B = sb; Object.assign(auto, { A: !!s.auto?.A, B: !!s.auto?.B }); exemplo = false; return; }
    F.A = PS.sanear(EXEMPLO.A); F.B = PS.sanear(EXEMPLO.B);
  }

  /* o lado ainda não preenchido mostra o teto da mesma espécie: Normal, P5 ou Shiny */
  function espelhar(k) {
    const o = outro(k), f = F[k];
    auto[k] = false; exemplo = false;
    if (!auto[o]) return;
    F[o] = { sp: f.sp, alvo: f.alvo, p: f.p === 5 ? 5 : 4, q: Q_MAX, sh: f.sh, iv: Array(6).fill(IV_MAX), r: Array(6).fill(0), lv: f.lv };
    preencher(o);
  }
  function mudou(k) {
    if (location.hash.includes('?')) history.replaceState(null, '', location.hash.split('?')[0]); // o link recebido já não descreve o duelo
    espelhar(k); desenhar(); gravar('ps:duelo', { ...F, auto });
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
    $('canto' + k).innerHTML = `<div class="arte" id="arte${k}"></div><div class="quem"><p class="lado">Lado ${k} <span id="selo${k}"></span></p><h2 id="nome${k}"></h2><div class="tipos" id="tipos${k}"></div>
      <dl class="fatos" id="fatos${k}"></dl><div class="acoes"><button type="button" class="bt cheio" id="colar${k}">Colar ficha</button><button type="button" class="bt" id="evo${k}">Trocar evolução</button><button type="button" class="bt" id="salvar${k}">Salvar na Box</button></div></div>`;
    $('ficha' + k).innerHTML = `<details class="painel editor" id="ed${k}" open><summary><h2>Ficha ${k}</h2></summary>
      <label class="cola">Texto do jogo<textarea id="txt${k}" rows="2" placeholder="Cole aqui o “Copiar p/ ChatGPT”"></textarea></label>
      <p class="msg" id="msg${k}" role="status"></p><div class="print" id="print${k}" hidden></div>
      <form id="form${k}" autocomplete="off">
        <label>Espécie<input name="sp" list="especies" spellcheck="false"></label>
        <label id="alvoL${k}">Avaliar como<select name="alvo"></select></label>
        <div class="par"><fieldset><legend>Potência</legend><div class="seg">${[1, 2, 3, 4, 5].map(p => `<label><input type="radio" name="p" value="${p}"><span>P${p}</span></label>`).join('')}</div></fieldset>
        <label class="shiny"><input type="checkbox" name="sh"><span>Shiny</span></label></div>
        <div class="desliza"><label for="q${k}">Qualidade</label><input type="range" name="qr" min="${Q_MIN}" max="${Q_MAX}" step="0.001" aria-label="Qualidade ${k}, controle deslizante"><input id="q${k}" type="number" name="q" min="${Q_MIN}" max="${Q_MAX}" step="0.001" inputmode="decimal"></div>
        <div class="desliza"><label for="lv${k}">Level</label><input type="range" name="lvr" min="0" max="1000" aria-label="Level ${k}, controle deslizante"><input id="lv${k}" type="number" name="lv" min="1" max="${LEVEL_MAX}" inputmode="numeric"></div>
        <table class="ivs"><thead><tr><th scope="col">Stat</th><th scope="col">IV</th><th scope="col">Refino</th></tr></thead><tbody>
        ${STATS.map((n, i) => `<tr><th scope="row">${n}</th><td><input type="number" data-iv="${i}" min="1" max="${IV_MAX}" inputmode="numeric" aria-label="IV de ${n}"><i class="medidor"><b></b></i></td><td><input type="number" data-r="${i}" min="0" max="${REFINO_MAX}" inputmode="numeric" aria-label="Refino de ${n}"></td></tr>`).join('')}</tbody></table>
        <div class="acoes"><button type="button" class="bt" data-ac="iv32">IVs em 32</button><button type="button" class="bt" data-ac="r0">Zerar refino</button><button type="button" class="bt" data-ac="lv">Usar level do ${outro(k)}</button></div>
      </form></details>`;
    $('ficha' + k).dataset.c = c;
  }
  $('especies').innerHTML = [...especies.keys()].map(n => `<option value="${esc(n)}">`).join('');

  const LINHAS = [['jogo', 'Nota do jogo', 'gr'], ['sinc', 'Nota sincera', 'gr sinc'], ['forca', 'Força', ''], ['res', 'Resistência', ''], ['poder', 'Poder no level', 'corte'],
    ...STATS.map((n, i) => ['s' + i, n, '']), ['soma', 'Soma', '']];
  $('barras').innerHTML = LINHAS.map(([id, n, cl]) => `<div class="lin ${cl}" id="l-${id}"><b class="v a"></b><div class="barra a"><i></i></div><p>${n}<small></small></p><div class="barra b"><i></i></div><b class="v b"></b></div>`).join('');

  function preencher(k) {
    const f = F[k], fm = $('form' + k), e = fm.elements, foco = document.activeElement;
    const por = (el, v) => { if (el !== foco) el.value = v; };
    por(e.sp, f.sp);
    const l = [...new Set([...PS.opcoes(f.sp), f.sp])];
    e.alvo.innerHTML = l.map(n => `<option>${esc(n)}</option>`).join(''); e.alvo.value = f.alvo;
    $('alvoL' + k).hidden = l.length < 2;
    e.p.value = f.p; e.sh.checked = !!f.sh;
    por(e.q, f.q.toFixed(3)); e.qr.value = f.q; por(e.lv, f.lv); e.lvr.value = Math.round(200 * Math.log10(f.lv));
    fm.querySelectorAll('[data-iv]').forEach(x => { const v = f.iv[x.dataset.iv]; por(x, v); x.nextElementSibling.firstChild.style.width = 100 * v / IV_MAX + '%'; });
    fm.querySelectorAll('[data-r]').forEach(x => por(x, f.r[x.dataset.r]));
  }

  /* ---------- desenho do duelo ---------- */
  function desenhar() {
    const R = { A: PS.avaliar(F.A), B: PS.avaliar(F.B) }, a = R.A, b = R.B;
    for (const k of LADOS) {
      const f = F[k], n = R[k].nome, ch = n + f.sh, el = $('arte' + k);
      $('nome' + k).textContent = n;
      $('selo' + k).textContent = exemplo ? '· exemplo' : auto[k] ? '· teto da espécie' : '';
      $('tipos' + k).innerHTML = (f.sh ? '<span class="tipo brilho">Shiny</span>' : '') + tipos(n);
      $('fatos' + k).innerHTML = [['Potência', 'P' + f.p], ['Qualidade', f3(f.q)], ['IV', f.iv.reduce((x, y) => x + y) + '<small>/192</small>'], ['Level', int(f.lv)]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('');
      if (el.dataset.ch !== ch) { el.dataset.ch = ch; el.innerHTML = arte(n, f.sh, 320); $('canto' + k).style.setProperty('--t', `var(--t-${especies.get(n).tipos[0]})`); }
      $('evo' + k).hidden = PS.opcoes(f.sp).length < 2;
      $('canto' + k).classList.toggle('ativo', ativo === k);
    }

    /* veredito: mesma espécie usa a Nota sincera; espécies diferentes, o Poder no mesmo level */
    const mesma = a.nome === b.nome, pa = a.poder.geral / F.A.lv, pb = b.poder.geral / F.B.lv;
    const d = mesma ? a.sincera.geral - b.sincera.geral : pa / pb - 1;
    const v = Math.abs(d) < 5e-4 ? null : d > 0 ? 'A' : 'B', p = v && outro(v);
    const vt = $('veredito'); vt.className = 'veredito ' + (v || '').toLowerCase();
    vt.textContent = v ? `Fique com o ${v}` : 'Empate';
    $('ringue').dataset.v = v || '';
    /* o placar mostra sempre a medida que decide o veredito */
    $('placarRot').textContent = mesma ? 'Nota sincera' : 'Poder no level 100';
    $('placarRot').classList.toggle('poder', !mesma);
    $('plA').textContent = mesma ? f3(a.sincera.geral) : int(pa * 100); $('plB').textContent = mesma ? f3(b.sincera.geral) : int(pb * 100);
    const razao = Math.max(pa, pb) / Math.min(pa, pb) - 1;
    $('vereditoSub').textContent = !v ? 'As duas fichas rendem o mesmo.' : mesma ? `${f3(Math.abs(d))} a mais de Nota sincera.` : `${pct(razao)} a mais. São espécies diferentes, então as notas não se comparam.`;

    const linha = (id, x, y, fmt, max, o = {}) => {
      const el = $('l-' + id), w = n => (n == null ? 0 : Math.max(1.5, Math.min(100, 100 * n / (max || 1)))) + '%', q = s => el.querySelector(s);
      const nulo = x == null || y == null, g = nulo || Math.abs(x - y) < 1e-9 ? '' : x > y ? 'a' : 'b';
      el.dataset.g = g; el.classList.toggle('fora', !!o.fora);
      q('.v.a').innerHTML = (o.ia ? `<i title="IV">${o.ia}</i>` : '') + fmt(x); q('.v.b').innerHTML = fmt(y) + (o.ib ? `<i title="IV">${o.ib}</i>` : '');
      q('.barra.a i').style.width = w(x); q('.barra.b i').style.width = w(y);
      q('small').textContent = nulo ? 'lendário não tem' : !g ? 'igual' : `${g.toUpperCase()} +${o.pct ? pct(Math.abs(x - y) / Math.min(x, y)) : fmt(Math.abs(x - y))}`;
    };
    linha('jogo', a.jogo, b.jogo, f3, 10); linha('sinc', a.sincera.geral, b.sincera.geral, f3, 10);
    linha('forca', a.sincera.forca, b.sincera.forca, f3, 10); linha('res', a.sincera.resistencia, b.sincera.resistencia, f3, 10);
    linha('poder', a.poder.geral, b.poder.geral, int, Math.max(a.poder.geral, b.poder.geral), { pct: 1 });
    const mx = Math.max(...a.lv, ...b.lv), fora = (r, i) => i === 5 || ((i === 1 || i === 3) && !r.ataque.includes(i));
    STATS.forEach((_, i) => linha('s' + i, a.lv[i], b.lv[i], int, mx, { ia: F.A.iv[i], ib: F.B.iv[i], pct: 1, fora: fora(a, i) && fora(b, i) }));
    linha('soma', a.soma, b.soma, int, Math.max(a.soma, b.soma), { pct: 1 });

    $('radar').innerHTML = radar(a.lv, b.lv);
    $('leitura').innerHTML = leitura(a, b, mesma).map(t => `<li>${t}</li>`).join('');
    regua(R);
    if (tela === 'melhorar') melhorar();
    if (tela === 'formulas') tabelaIv();
  }

  const lado = k => `<b class="${k.toLowerCase()}">${k}</b>`;
  function leitura(a, b, mesma) {
    const l = [], ha = a.poder.geral, hb = b.poder.geral;
    const forte = ha === hb ? null : ha > hb ? 'A' : 'B';
    if (forte) {
      const fraco = outro(forte), lv = PS.levelDeEmpate(F[fraco], F[forte]);
      l.push(`Nos levels atuais, o ${lado(forte)} tem ${pct(Math.max(ha, hb) / Math.min(ha, hb) - 1)} mais Poder.`);
      l.push(`O ${lado(fraco)} alcança o Poder do ${lado(forte)} no level <strong>${int(lv)}</strong>${lv > LEVEL_MAX ? ', acima do limite desta ferramenta' : ` (hoje: ${int(F[fraco].lv)})`}.`);
    } else l.push('Nos levels atuais, os dois têm o mesmo Poder.');
    const m = (n, x, y) => Math.abs(x - y) < 0.5 ? `${n}: iguais.` : `${n}: ${lado(x > y ? 'A' : 'B')} na frente por ${pct(Math.max(x, y) / Math.min(x, y) - 1)}.`;
    l.push(m('Ataque usado', a.poder.forca, b.poder.forca), m('Resistência', a.poder.resistencia, b.poder.resistencia));
    if (!mesma) l.push('Espécies diferentes: decida pelo Poder, porque cada nota é relativa à própria espécie.');
    else { const at = especies.get(a.nome).ataque; l.push(`${esc(a.nome)} usa ataque ${ATAQUE[at].toLowerCase()}${at === 'AS' ? '.' : `: ${at === 'A' ? 'SP.ATK' : 'ATK'} não entra na Nota sincera.`}`); }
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
    const nome = R[ladoRef].nome, lv = F[ladoRef].lv;
    marcar('refLado', ladoRef);
    $('refTexto').textContent = `${nome} de 0 a 10 na Nota sincera. A tabela usa o level ${int(lv)}.`;
    const linhas = REFERENCIAS.map(r => ({ nome: r.nome, classe: r.classe, r: PS.avaliar({ ...r, sp: nome, alvo: nome, lv }) }));
    for (const k of LADOS) if (R[k].nome === nome) linhas.push({ nome: 'Lado ' + k, classe: 'lado-' + k.toLowerCase(), lado: k, r: PS.avaliar({ ...F[k], lv }) });
    linhas.sort((x, y) => x.r.sincera.geral - y.r.sincera.geral);
    let prox = 999, nivel = 0; // da direita para a esquerda: rótulo que encostaria no vizinho desce um degrau
    for (const x of [...linhas].reverse()) {
      if (x.lado || x.classe === 'perfeito') continue;
      const p = x.r.sincera.geral * 10;
      nivel = prox - p < 12.5 ? nivel + 1 : 0; prox = p; x.nivel = nivel;
    }
    $('regua').innerHTML = `<div class="trilho">${linhas.map(x => {
      const p = x.r.sincera.geral * 10;
      return x.lado ? `<span class="pino ${x.classe}" style="left:${p}%"><b>${x.lado}</b></span>`
        : `<span class="marco ${x.classe}" style="left:${p}%;--n:${x.nivel || 0}"><em>${x.nome}<small>${f3(x.r.sincera.geral)}</small></em></span>`;
    }).join('')}</div>`;
    const u = R[ladoRef].ataque, fora = i => i === 5 || ((i === 1 || i === 3) && !u.includes(i));
    $('refs').innerHTML = `<thead><tr><th scope="col" class="esq">Versão</th><th scope="col">Sincera</th><th scope="col">Jogo</th><th scope="col">Força</th><th scope="col">Resist.</th>${STATS.map((n, i) => `<th scope="col" class="${fora(i) ? 'fora' : ''}">${n}</th>`).join('')}</tr></thead><tbody>${
      linhas.reverse().map(x => `<tr class="${x.classe}"><th scope="row">${x.nome}</th><td class="forte">${f3(x.r.sincera.geral)}</td><td>${f3(x.r.jogo)}</td><td>${f3(x.r.sincera.forca)}</td><td>${f3(x.r.sincera.resistencia)}</td>${x.r.lv.map((v, i) => `<td class="${fora(i) ? 'fora' : ''}">${int(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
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
    F[k] = PS.sanear({ sp, p: o.p, q: o.q ?? 1, sh: o.sh, iv: o.iv, r: o.r, lv: o.lv ?? F[k].lv });
    preencher(k);
    if (falta.length) msg(k, `Faltou no texto: ${falta.join(', ')}. Complete os campos abaixo antes de comparar.`, true);
    else {
      let t = 'Ficha lida.';
      const c = PS.notaJogo(sp, PS.statsBase(sp, F[k]));
      const ruim = o.nota != null && c != null && Math.abs(c - o.nota) >= 0.0015;
      if (o.nota != null && c != null) t = ruim ? `A ficha diz nota ${f3(o.nota)} e a conta deu ${f3(c)}. Revise os campos.` : `Ficha lida. A nota do jogo confere: ${f3(c)}.`;
      if (F[k].alvo !== sp) t += ` Avaliado como ${F[k].alvo}.`;
      msg(k, t, ruim); toast(`Lado ${k}: ${t}`);
    }
    $('txt' + k).value = '';
    mudou(k);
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
    $('evo' + k).onclick = () => escolher(k);
    $('salvar' + k).onclick = () => guardar(F[k]);
    fm.addEventListener('submit', ev => ev.preventDefault());
    fm.addEventListener('input', ev => {
      const t = ev.target, f = F[k], n = t.name;
      if ($('msg' + k).dataset.recusa) msg(k, ''); // o aviso era sobre o texto recusado
      if (t.dataset.iv) f.iv[t.dataset.iv] = Math.round(PS.num(t.value, 1, IV_MAX, 1));
      else if (t.dataset.r) f.r[t.dataset.r] = Math.round(PS.num(t.value, 0, REFINO_MAX, 0));
      else if (n === 'sp') { const s = PS.acharEspecie(t.value); if (!s || s === f.sp) return; f.sp = s; f.alvo = PS.melhorAlvo(f); }
      else if (n === 'alvo') f.alvo = t.value;
      else if (n === 'p') f.p = +t.value;
      else if (n === 'sh') f.sh = t.checked ? 1 : 0;
      else if (n === 'q' || n === 'qr') f.q = PS.num(t.value, Q_MIN, Q_MAX, f.q);
      else if (n === 'lv') f.lv = Math.round(PS.num(t.value, 1, LEVEL_MAX, f.lv));
      else if (n === 'lvr') f.lv = Math.round(PS.limitar(10 ** (t.value / 200), 1, LEVEL_MAX));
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

  function escolher(k) {
    const f = F[k], d = $('dlg');
    const l = PS.opcoes(f.sp).map(n => ({ n, r: PS.avaliar({ ...f, alvo: n }) })).sort((x, y) => y.r.poder.geral - x.r.poder.geral);
    d.innerHTML = `<form method="dialog"><div class="cab"><h2 id="dlgT">Avaliar ${esc(f.sp)} como</h2><button class="bt" value="">Fechar</button></div><div class="ops">${l.map(({ n, r }, i) =>
      `<button value="${esc(n)}" ${n === f.alvo ? 'aria-current="true"' : ''}>${arte(n, f.sh, 120)}<b>${esc(n)}</b><span>Poder ${int(r.poder.geral)}${i ? '' : ' · maior'}</span><span>Nota sincera ${f3(r.sincera.geral)}</span></button>`).join('')}</div></form>`;
    d.returnValue = '';
    d.onclose = () => { if (d.returnValue && d.returnValue !== f.alvo) { f.alvo = d.returnValue; preencher(k); mudou(k); } };
    d.showModal();
  }
  $('dlg').addEventListener('click', ev => { if (ev.target === $('dlg')) $('dlg').close(''); });
  $('refLado').onclick = ev => { if (ev.target.dataset.l) { ladoRef = ev.target.dataset.l; desenhar(); } };

  /* ---------- link ---------- */
  $('compartilhar').onclick = async () => {
    const u = location.href.split('#')[0] + '#duelo?' + new URLSearchParams({ a: PS.paraLink(F.A), b: PS.paraLink(F.B) });
    try { await navigator.clipboard.writeText(u); toast('Link copiado. Quem abrir vê este mesmo duelo.'); }
    catch { prompt('Copie o link do duelo:', u); }
  };

  /* ---------- melhorar ---------- */
  $('melLado').onclick = ev => { if (ev.target.dataset.l) { ladoMel = ev.target.dataset.l; melhorar(); } };
  function melhorar() {
    const f = F[ladoMel], r = PS.avaliar(f), l = PS.melhorias(f), mx = l[0].ganho || 1;
    marcar('melLado', ladoMel);
    $('melFicha').className = 'painel mel-ficha ' + ladoMel.toLowerCase();
    $('melFicha').innerHTML = `${arte(r.nome, f.sh, 200)}<h2>${esc(r.nome)}</h2><div class="tipos">${f.sh ? '<span class="tipo brilho">Shiny</span>' : ''}${tipos(r.nome)}</div>
      <p class="grande">${f3(r.sincera.geral)}<small>Nota sincera</small></p><p class="grande menor">${int(r.poder.geral)}<small>Poder no level ${int(f.lv)}</small></p><a class="bt" href="#duelo">Editar ficha</a>`;
    $('ganhos').innerHTML = l.map(x => `<li><div class="g-t"><b>${x.nome}</b><span>${x.de} → ${x.para}</span></div><div class="g-b"><i style="width:${Math.max(1, 100 * x.ganho / mx)}%"></i></div>
      <div class="g-v"><b>+${pct(x.ganho)}</b><span>Poder</span></div><div class="g-v"><b>${f3(x.nota)}</b><span>Nota sincera</span></div><div class="g-v"><b>+${int(x.levels)}</b><span>em levels</span></div></li>`).join('');
  }

  /* ---------- ranking ---------- */
  const fl = $('filtros').elements, COL = [['poder', 'Poder'], ['forca', 'Ataque usado'], ['resistencia', 'Resistência'], ...STATS.map((n, i) => [i, n])];
  let ordem = 'poder', qtd = 50;
  fl.tipo.innerHTML = '<option value="">Todos</option>' + Object.entries(TIPOS).sort((a, b) => a[1].localeCompare(b[1])).map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  fl.cond.innerHTML = '<option value="A">Igual à ficha A</option><option value="B">Igual à ficha B</option>' + REFERENCIAS.map((r, i) => `<option value="${i}">${r.nome}</option>`).join('');
  fl.cond.value = '6';
  function ranking() {
    const c = fl.cond.value, cond = F[c] || REFERENCIAS[c], lv = Math.round(PS.num(fl.lv.value, 1, LEVEL_MAX, F.A.lv));
    const b = PS.norm(fl.busca.value), g = fl.grupo.value, t = fl.tipo.value;
    const final = e => !e.mega && !PS.evolucoes[e.nome];
    const todas = [...especies.values()].filter(e => (!t || e.tipos.includes(t)) &&
      (g === 'todas' || (g === 'finais' && (e.mega || final(e))) || (g === 'mega' && e.mega) || (g === 'lendario' && e.lendario) || (g === 'exclusiva' && e.exclusiva) || (g === 'comum' && final(e) && !e.lendario)))
      .map(e => { const s = PS.statsNoLevel(e.nome, cond, lv), p = PS.poder(e.nome, s); return { e, s, poder: p.geral, forca: p.forca, resistencia: p.resistencia }; });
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
    F[k] = { sp: n, alvo: n, p: c.p, q: c.q, sh: c.sh, iv: [...c.iv], r: [...c.r], lv: Math.round(PS.num(fl.lv.value, 1, LEVEL_MAX, F.A.lv)) };
    preencher(k); msg(k, ''); mudou(k); toast(`${n} está no lado ${k} do duelo.`);
  };

  /* ---------- box ---------- */
  function salvarBox() { if (!gravar('ps:box', box)) toast('O navegador não deixou salvar. Exporte a Box para não perder as fichas.'); contar(); }
  const contar = () => { $('boxN').hidden = !box.length; $('boxN').textContent = box.length; };
  function guardar(f) {
    const c = PS.sanear(f), l = PS.paraLink(c);
    if (box.some(x => PS.paraLink(x) === l)) return toast('Essa ficha já está na Box.');
    box.push(c); salvarBox(); toast(`${c.alvo} salvo na Box.`);
  }
  function mostrarBox() {
    $('boxOrdem').hidden = $('exportar').hidden = !box.length;
    if (!box.length) { $('box').innerHTML = '<div class="vazio painel"><h2>Nenhuma ficha salva</h2><p>No duelo, use “Salvar na Box” para guardar seus Pokémon e ver quem é o mais forte do time.</p><a class="bt cheio" href="#duelo">Ir para o duelo</a></div>'; return; }
    const o = $('ordBox').value, val = r => (o === 'nota' ? r.sincera.geral : o === 'hoje' ? r.poder.geral : r.poder.geral / r.f.lv * 100);
    const l = box.map((f, i) => ({ ...PS.avaliar(f), f, i })).sort((x, y) => val(y) - val(x));
    $('box').innerHTML = l.map((r, pos) => `<article class="painel item"><span class="pos">${pos + 1}</span>${arte(r.nome, r.f.sh, 120)}<h2>${esc(r.nome)}</h2><div class="tipos">${r.f.sh ? '<span class="tipo brilho">Shiny</span>' : ''}${tipos(r.nome)}</div>
      <p class="spec">P${r.f.p} · Q ${f3(r.f.q)} · IV ${r.f.iv.reduce((a, b) => a + b)} · Lv ${int(r.f.lv)}</p>
      <dl class="fatos"><div><dt>Nota sincera</dt><dd>${f3(r.sincera.geral)}</dd></div><div><dt>${o === 'hoje' ? 'Poder atual' : 'Poder no Lv 100'}</dt><dd>${int(o === 'hoje' ? r.poder.geral : r.poder.geral / r.f.lv * 100)}</dd></div></dl>
      <div class="acoes"><button type="button" class="bt a" data-l="A" data-i="${r.i}">Lado A</button><button type="button" class="bt b" data-l="B" data-i="${r.i}">Lado B</button><button type="button" class="bt" data-x="${r.i}">Apagar</button></div></article>`).join('');
  }
  $('ordBox').onchange = mostrarBox;
  $('box').onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.x) { const antes = [...box], [x] = box.splice(b.dataset.x, 1); salvarBox(); mostrarBox(); toast(`${x.alvo} saiu da Box.`, () => { box = antes; salvarBox(); mostrarBox(); }); return; }
    const k = b.dataset.l; F[k] = PS.sanear(box[b.dataset.i]); preencher(k); msg(k, ''); mudou(k); toast(`${F[k].alvo} está no lado ${k} do duelo.`);
  };
  $('exportar').onclick = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(box, null, 1)], { type: 'application/json' })), a = document.createElement('a');
    a.href = u; a.download = 'pokesincero-box.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
  $('importar').onclick = () => $('arqBox').click();
  $('arqBox').onchange = async ev => {
    const arq = ev.target.files[0]; ev.target.value = ''; if (!arq) return;
    try {
      const l = JSON.parse(await arq.text()).map(PS.sanear).filter(Boolean), tem = new Set(box.map(PS.paraLink));
      const novas = l.filter(f => !tem.has(PS.paraLink(f)) && tem.add(PS.paraLink(f)));
      box.push(...novas); salvarBox(); mostrarBox();
      toast(novas.length ? `${novas.length} ${novas.length === 1 ? 'ficha importada' : 'fichas importadas'}.` : 'Nenhuma ficha nova nesse arquivo.');
    } catch { toast('Esse arquivo não é uma Box exportada daqui.'); }
  };

  /* ---------- fórmulas ---------- */
  $('ivV').innerHTML = REFERENCIAS.map((r, i) => `<option value="${i}">${r.nome.replace(/ m[íá].*/, '')} P${r.p} · Q ${f3(r.q)}</option>`).join('');
  $('ivV').value = 6; $('ivV').onchange = tabelaIv;
  function tabelaIv() {
    const r = REFERENCIAS[$('ivV').value], nome = F.A.alvo;
    $('ivTexto').textContent = `Espécie do lado A: ${nome}. Sem refino.`;
    $('ivs').innerHTML = `<thead><tr><th scope="col" class="esq">IV</th>${STATS.map(n => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: IV_MAX }, (_, i) =>
      `<tr><th scope="row">${i + 1}</th>${PS.statsBase(nome, { ...r, iv: Array(6).fill(i + 1) }).map(v => `<td>${int(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }

  /* ---------- navegação ---------- */
  const TELAS = { duelo: null, melhorar, ranking: () => { if (!fl.lv.value) fl.lv.value = F.A.lv; ranking(); }, box: mostrarBox, formulas: tabelaIv };
  let tela = 'duelo';
  function navegar(inicio) {
    const h = location.hash.slice(1).split('?')[0];
    if (h === 'conteudo') return;
    if (!inicio && location.hash.includes('?')) { carregar(); LADOS.forEach(preencher); desenhar(); }
    const nova = h in TELAS ? h : 'duelo', trocou = nova !== tela; tela = nova;
    for (const t in TELAS) $('t-' + t).hidden = t !== tela;
    document.querySelectorAll('.abas a').forEach(a => (a.hash === '#' + tela ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $('compartilhar').hidden = tela !== 'duelo';
    TELAS[tela]?.();
    if (trocou) { scrollTo(0, 0); if (!inicio) $('conteudo').focus({ preventScroll: true }); }
  }
  addEventListener('hashchange', () => navegar(false));

  if (matchMedia('(max-width:760px)').matches) LADOS.forEach(k => ($('ed' + k).open = false));
  carregar(); LADOS.forEach(preencher); contar(); desenhar(); navegar(true);
})();
