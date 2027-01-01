# PokeSincero

## Publicação

O dono do projeto autorizou publicar sempre na `main`, sem perguntar a cada vez:

1. Rode `node --test`. Com teste falhando, não publique.
2. Faça o commit na branch de trabalho e envie.
3. Leve para a `main` só por avanço direto (`git push origin HEAD:main`), nunca com force-push. Se a `main` tiver commits que a branch não tem, junte antes.
4. Confirme que o deploy do GitHub Pages terminou com sucesso e avise o que foi publicado.

Continua precisando de confirmação: apagar dados ou histórico e mudar configurações do repositório.

## Cuidados

- O repositório é público. Não suba CSVs do mercado (têm nicks de vendedores) nem o código da extensão PokeGarimpo.
- Os termos do pokeidle.io (seção 5, texto lido em 29/12/2026) permitem extensões e sites que servem só para consultar e analisar, e proíbem qualquer programa de fora que jogue, clique, negocie ou mande comandos. A extensão só pode ler a tela: nada de clicar, buscar, comprar ou atualizar o Mercado. Releia pokeidle.io/terms antes de cada versão dela.
- O manual do projeto (regras, preços, META, o que foi aprovado e reprovado) é particular: artefato “Manual PokeSincero e PokeGarimpo” do dono.
- `precos.json` é a tabela de preços e META que a extensão baixa sozinha. Mudou `js/mercado.js`? Rode `node ferramentas/precos.js` e publique: não precisa de versão nova da extensão. A lista de META se edita no próprio `precos.json`; depois rode com `--meta`.
- Em `js/mercado.js`, `vendas.P5.justo` é até onde 3 em cada 4 vendas fecham (o Caro começa depois) e `pedra` é o que se paga a mais por quem já é Mega. O programa diário ajusta o primeiro junto com a Venda e não mexe no segundo, em `vendas.S` (Shiny) nem em `lv`. `lv` é o quanto o level multiplica o valor do Pokémon: quem o mede é a skill `analisar-vendas`; no Normal, foi medido à mão em 01/01/2027.
- Planilha de vendas do jogo (`pokeidle-tabela-de-precos-pokemon-*.csv`): use a skill `analisar-vendas`. É ela que atualiza o Shiny.
- `js/dados.js` e `js/nucleo.js` também são usados pela extensão: mudou aqui, avise que ela precisa de versão nova.

## Página Ofertas

- `js/lista.js` abre CSV e a lista que o PokeGarimpo manda no link (`#ofertas?garimpo=1!…`), avalia e compara. Não tem tela e tem testes. Mudou o formato do link? A extensão monta o mesmo texto em `comLista`: os dois mudam juntos.
- `js/ofertas.js` é a tela, e `css/ofertas.css` vale só dentro dela. As listas ficam no localStorage de quem abriu; nada vai ao servidor.
- Aberta, começa em Todas as listas; pelo botão do PokeGarimpo, na lista dele. O número do menu é o total sem repetir anúncio.
- O mesmo Pokémon anunciado de novo (seis IVs, qualidade, potência e shiny iguais) deixa os anúncios anteriores apagados e fora das comparações: `repetidos`, no `lista.js`.
- A avaliação de lá tem que dar o mesmo resultado da extensão (`PG.julgar`).

## Página Mercado

- `historico.json` guarda só o resumo de cada dia (vendas, preço em relação à régua, erro e fonte), feito por `ferramentas/historico.js`. Nenhuma venda e nenhum nick.
- A régua (`ref`) é a tabela de 01/01/2027 e não muda quando os preços mudam: senão os dias antigos deixariam de ser comparáveis.
- As fontes só mostram 30 dias. Nunca use `--refazer` sem todas as planilhas antigas: os dias sem fonte somem para sempre.
- Planilha nova do dono? `node ferramentas/historico.js PLANILHA.csv`. O Shiny só anda com ela; Normal e P5 andam na tarefa diária.
- `js/historico.js` faz as contas e tem testes; `js/mercado-tela.js` desenha; `css/mercado.css` é só dessa página.
- Os cartões de mitos são texto no `index.html`, com data. Atualize os números e a data juntos, e só afirme o que foi medido.

## Tarefa diária de preços

Uma sessão agendada roda `node ferramentas/atualizar-precos.js` (precisa de acesso a pokeidleguide.io e iampiscis.github.io):

- **0**: atualizou `js/mercado.js`, `precos.json` e/ou `historico.json`. Siga a seção Publicação.
- **3**: nada novo. Encerre sem commit.
- **2**: recusou a tabela. Não publique, não afrouxe as travas e avise o motivo.
- **1**: erro de rede ou de formato. Tente mais uma vez; se repetir, não publique preços e avise.
