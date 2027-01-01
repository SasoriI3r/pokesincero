/* Sobe e desce do mercado: as contas da página Mercado, sem tela. Os dados vêm do historico.json, um resumo por dia feito por ferramentas/historico.js.
   Cada ponto é [vendas, quanto o dia pagou em relação à régua (logaritmo), erro, fonte]. */
(() => {
  const DIA = 864e5, num = d => Math.round(Date.parse(d) / DIA), data = n => new Date(n * DIA).toISOString().slice(0, 10), ord = l => [...l].sort((a, b) => a - b), pct = (l, p) => { const o = ord(l); return o[Math.round(p * (o.length - 1))]; };
  const TETO = 300; // um dia com mil vendas não pode calar os outros
  const serie = (H, chave) => Object.entries(H.dias).filter(([, x]) => x[chave]).map(([d, x]) => ({ t: num(d), n: x[chave][0], m: x[chave][1] }));
  function media(S, a, b, minimo = 15) { let s = 0, w = 0, n = 0; for (const x of S) if (x.t >= a && x.t <= b) { const k = Math.min(x.n, TETO); s += x.m * k; w += k; n += x.n; } return n >= minimo ? s / w : NaN; }
  /* inclinação por dia, com peso pelo número de vendas */
  function inclina(S, a, b) {
    const z = S.filter(x => x.t >= a && x.t <= b); if (z.length < 6) return NaN; let w = 0, X = 0, Y = 0, n = 0, d = 0;
    for (const x of z) { const k = Math.min(x.n, TETO); w += k; X += k * x.t; Y += k * x.m; } X /= w; Y /= w; for (const x of z) { const k = Math.min(x.n, TETO); n += k * (x.t - X) * (x.m - Y); d += k * (x.t - X) ** 2; } return n / d;
  }
  /* linha da página: cada dia com a média dele e dos vizinhos, e 100 na primeira semana da própria linha */
  function linha(H, chave) {
    const S = serie(H, chave); if (S.length < 8) return null; const ini = S[0].t, fim = S.at(-1).t, base = media(S, ini, ini + 6), pontos = S.map(x => ({ t: x.t, n: x.n, v: 100 * Math.exp(media(S, x.t - 1, x.t + 1, 1) - base) }));
    return { chave, pontos, ini, fim, mudou: Math.exp(media(S, fim - 6, fim) - base) - 1, semana: Math.exp(media(S, fim - 6, fim) - media(S, fim - 13, fim - 7)) - 1 };
  }
  const PREVE = 7, JANELA = 14, PARTE = 0.5; // segue metade do ritmo das últimas duas semanas: no teste, errou menos do que dizer "fica igual" e do que seguir o ritmo inteiro
  const chute = (S, hoje) => inclina(S, hoje - JANELA + 1, hoje) * PREVE * PARTE;
  /* a prova: refaz a previsão em cada dia do passado e compara com o que aconteceu. Os erros viram a margem */
  function prova(H, cat) {
    const erros = [], parado = []; for (let b = 0; b < H.faixas.length; b++) { const S = serie(H, cat + b); if (!S.length) continue;
      for (let o = S[0].t + 9; o + PREVE < S.at(-1).t; o++) { const hoje = media(S, o - 2, o, 20), real = media(S, o + PREVE - 1, o + PREVE + 1, 20), c = chute(S, o); if (Number.isFinite(hoje + real + c)) { erros.push(real - hoje - c); parado.push(real - hoje); } } }
    const tam = l => l.reduce((s, x) => s + Math.abs(x), 0) / l.length; return erros.length >= 30 ? { n: erros.length, erro: tam(erros), parado: tam(parado), baixo: pct(erros, 0.1), alto: pct(erros, 0.9) } : null;
  }
  function previsao(H, chave, P = prova(H, chave.replace(/\d$/, ''))) { const S = serie(H, chave); if (S.length < 8) return null; const c = chute(S, S.at(-1).t); return Number.isFinite(c) ? { meio: Math.exp(c) - 1, baixo: P && Math.exp(c + P.baixo) - 1, alto: P && Math.exp(c + P.alto) - 1, de: S.at(-1).t, ate: S.at(-1).t + PREVE } : null; }
  globalThis.PS_HISTORICO = { serie, media, inclina, linha, prova, previsao, num, data, PREVE };
})();
