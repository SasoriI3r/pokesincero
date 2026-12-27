# PokeSincero

Ajuda a escolher o que comprar no Mercado da Comunidade do [pokeidle.io](https://pokeidle.io): quanto cada oferta vale, quanto custa com o build e uma Nota sincera de 0,0 a 10,0 para decidir.

5,0 é preço justo; 9,2, vende por 11 vezes o que custa. A régua é a mesma para Normal, P5, Shiny e Shiny P5.

- **Versus**: duas ofertas lado a lado. Cole o “Copiar p/ ChatGPT” (Ctrl+V), informe o preço em gemas ou coins e veja qual comprar e até quanto pagar.
- **Full Build**: soma ao preço o que falta (Shiny Stone, Mega Stone, TM AoE e Z-Move). Liga e desliga tudo ou item por item.
- **Ofertas**: lista de anúncios com orçamento, gráfico de custo × força e aviso do que descartar.
- **Atributos**: quanto cada atributo pesa, em força e em gemas.
- **Ranking**: as 1.285 formas nas mesmas condições.
- **Fórmulas**: como cada número é calculado.

Pré-evoluções são sempre avaliadas na forma final. Se houver mais de uma, um pop-up pergunta qual.

## Estrutura

Site estático, sem etapa de build. Basta abrir o `index.html`.

| Arquivo | O que tem |
|---|---|
| `js/dados.js` | Espécies, stats base, ataque usado, lendários e evoluções |
| `js/mercado.js` | Curva de preços do mercado e preços dos itens de build, com a data dos dados |
| `js/nucleo.js` | Fórmulas, leitura do texto do jogo e validação das fichas (sem DOM) |
| `js/app.js` | Interface |
| `css/estilo.css` | Visual |
| `tests/` | Testes das fórmulas: `node --test` |

Os preços iniciais dos itens e a cotação das coins ficam em `PS_ITENS`, em `js/mercado.js`. No site, dá para editar ou colar a média de 48 h copiada do PokeGarimpo. Quando o jogo mudar um stat base ou uma evolução, edite a linha da espécie em `js/dados.js`.

Artes e tipos: [PokeAPI](https://pokeapi.co). Fonte: Barlow (SIL OFL, em `fonts/OFL.txt`). Projeto sem vínculo com o pokeidle.io, a Nintendo ou a The Pokémon Company.
