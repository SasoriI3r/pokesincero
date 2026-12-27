# PokeSincero

Ajuda a escolher o que comprar no Mercado da Comunidade do [pokeidle.io](https://pokeidle.io): força real, custo até a forma final e custo-benefício.

- **Versus**: duas ofertas lado a lado. Cole o “Copiar p/ ChatGPT” (Ctrl+V), informe o preço e veja qual comprar e o preço de equilíbrio.
- **Ofertas**: lista de anúncios com orçamento, gráfico de custo × Poder e aviso do que descartar.
- **Atributos**: quanto cada atributo pesa, em Poder e em gemas.
- **Ranking**: as 1.285 formas nas mesmas condições.
- **Fórmulas**: como cada número é calculado.

Pré-evoluções são sempre avaliadas na forma final. Se houver mais de uma, um pop-up pergunta qual.

## Estrutura

Site estático, sem etapa de build. Basta abrir o `index.html`.

| Arquivo | O que tem |
|---|---|
| `js/dados.js` | Espécies, stats base, ataque usado, lendários e evoluções |
| `js/mercado.js` | Curva de preços do mercado, com a data dos dados |
| `js/nucleo.js` | Fórmulas, leitura do texto do jogo e validação das fichas (sem DOM) |
| `js/app.js` | Interface |
| `css/estilo.css` | Visual |
| `tests/` | Testes das fórmulas: `node --test` |

O preço inicial das Mega Stones fica em `PEDRAS`, em `js/nucleo.js`. Quando o jogo mudar um stat base ou uma evolução, edite a linha da espécie em `js/dados.js`.

Artes e tipos: [PokeAPI](https://pokeapi.co). Fonte: Barlow (SIL OFL, em `fonts/OFL.txt`). Projeto sem vínculo com o pokeidle.io, a Nintendo ou a The Pokémon Company.
