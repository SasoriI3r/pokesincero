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
- Desde 27/12/2026 os termos do pokeidle.io proíbem automação de fora do jogo. A extensão só pode ler a tela: nada de clicar, buscar, comprar ou mandar comandos. Releia pokeidle.io/terms antes de cada versão dela.
- O manual do projeto (regras, preços, META, o que foi aprovado e reprovado) é particular: artefato “Manual PokeSincero e PokeGarimpo” do dono.
- `precos.json` é a tabela de preços e META que a extensão baixa sozinha. Mudou `js/mercado.js`? Rode `node ferramentas/precos.js` e publique: não precisa de versão nova da extensão. A lista de META se edita no próprio `precos.json`; depois rode com `--meta`.
- `js/dados.js` e `js/nucleo.js` também são usados pela extensão: mudou aqui, avise que ela precisa de versão nova.

## Tarefa diária de preços

Uma sessão agendada roda `node ferramentas/atualizar-precos.js` (precisa de acesso a pokeidleguide.io e iampiscis.github.io):

- **0**: atualizou `js/mercado.js` e/ou `precos.json`. Siga a seção Publicação.
- **3**: nada novo. Encerre sem commit.
- **2**: recusou a tabela. Não publique, não afrouxe as travas e avise o motivo.
- **1**: erro de rede ou de formato. Tente mais uma vez; se repetir, não publique preços e avise.
