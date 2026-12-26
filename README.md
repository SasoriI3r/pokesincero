# PokeSincero

Assistente de fã para o [pokeidle.io](https://pokeidle.io): compara duas fichas, mostra quanto vale cada melhoria e classifica as espécies.

- **Duelo**: cole o texto do botão “Copiar p/ ChatGPT” do jogo em cada lado (Ctrl+V). O link do duelo pode ser compartilhado.
- **Melhorar**: ganho de Poder e de Nota sincera de cada melhoria, também convertido em levels.
- **Ranking**: as 1.285 formas nas mesmas condições, com filtros.
- **Box**: fichas salvas no navegador, com exportação e importação.
- **Fórmulas**: como cada número é calculado.

## Estrutura

Site estático, sem etapa de build. Basta abrir o `index.html`.

| Arquivo | O que tem |
|---|---|
| `js/dados.js` | Espécies, stats base, ataque usado, lendários e evoluções |
| `js/nucleo.js` | Fórmulas, leitura do texto do jogo e validação das fichas (sem DOM) |
| `js/app.js` | Interface |
| `css/estilo.css` | Visual |
| `tests/` | Testes das fórmulas: `node --test` |

Quando o jogo mudar um stat base ou uma evolução, edite a linha da espécie em `js/dados.js`.

Artes e tipos: [PokeAPI](https://pokeapi.co). Fonte: Barlow (SIL OFL, em `fonts/OFL.txt`). Projeto sem vínculo com o pokeidle.io, a Nintendo ou a The Pokémon Company.
