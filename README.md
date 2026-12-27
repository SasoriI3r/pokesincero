# PokeSincero

Ajuda a escolher o que comprar no Mercado da Comunidade do [pokeidle.io](https://pokeidle.io): Nota sincera, preço justo de compra e de venda, Força e números de luta de cada oferta.

- **Versus**: cole o “Copiar p/ ChatGPT” (Ctrl+V). O outro lado vira o mesmo Pokémon, na mesma forma final, até você colar outra ficha.
- **Nota sincera**: de 0,0 a 10,0 dentro da categoria (Normal, P5, Shiny ou Shiny P5). Conta Força, HP, DEF e SP.DEF.
- **Nível do duelo**: Poder e HP de combate dos dois no mesmo level. Por padrão, o do mais alto.
- **Compra e Venda**: até quanto pagar e quanto dá para pedir, em gemas e coins, já com o level.
- **Full Build**: quanto falta investir em pedras, TM AoE, Z-Move e level. É informação, não muda os preços justos.
- **Ofertas**: lista de anúncios com orçamento, gráfico e aviso do que descartar.
- **Atributos**, **Ranking** e **Fórmulas**: quanto cada atributo soma, as 1.285 formas e como cada número é calculado.

Pré-evoluções são sempre avaliadas na forma final. Se houver mais de uma, um pop-up pergunta qual: cada Mega ou a última evolução sem Mega.

## Estrutura

Site estático, sem etapa de build. Basta abrir o `index.html`.

| Arquivo | O que tem |
|---|---|
| `js/dados.js` | Espécies, stats base, ataque usado, lendários e evoluções |
| `js/mercado.js` | Modelo de preço (força e level) e preços dos itens de build, com a data dos dados |
| `precos.json` | A mesma tabela em JSON, com a lista de META, gerada por `ferramentas/precos.js` |
| `js/nucleo.js` | Fórmulas, leitura do texto do jogo e validação das fichas (sem DOM) |
| `js/app.js` | Interface |
| `css/estilo.css` | Visual |
| `tests/` | Testes das fórmulas: `node --test` |

Os preços iniciais dos itens, do level e a cotação das coins ficam em `PS_ITENS`, em `js/mercado.js`. No site, dá para editar. Quando o jogo mudar um stat base ou uma evolução, edite a linha da espécie em `js/dados.js`.

Artes e tipos: [PokeAPI](https://pokeapi.co). Ícones dos itens: carregados do [pokeidle.io](https://pokeidle.io), sem cópia aqui. Vendas reais de Normal e P5: [pokeidleguide.io](https://pokeidleguide.io). Fonte: Barlow (SIL OFL, em `fonts/OFL.txt`). Projeto sem vínculo com o pokeidle.io, a Nintendo ou a The Pokémon Company.
