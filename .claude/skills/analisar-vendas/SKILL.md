---
name: analisar-vendas
description: Analisa a planilha de vendas do Mercado do pokeidle.io (arquivos "pokeidle-tabela-de-precos-pokemon-*.csv", com colunas Data, Item, Valor, Vendedor, Comprador, Nota, IV total, Potência, Qualidade), separa vendas entre contas ligadas, compara o que as pessoas pagam com os preços do PokeSincero e corrige a conta se os dados pedirem. Use sempre que o dono mandar uma planilha dessas, mesmo sem explicar nada ou só dizendo "olha essa planilha", "mais uma das vendas", "faz aquilo de novo", "os preços estão errados" ou "quanto estão pagando nos P5/shinies/normais". Não use para CSV de anúncios (candidatos, PokeGarimpo): esses não têm Comprador e entram só como apoio.
---

# Analisar a planilha de vendas

A planilha traz vendas fechadas, com vendedor e comprador. É a melhor fonte de preço que existe: anúncio diz o que pedem, venda diz o que pagam. O objetivo é responder "quanto o pessoal está pagando" e deixar o site e a extensão com o preço certo.

## 1. Rodar

```bash
node .claude/skills/analisar-vendas/scripts/analisar.js VENDAS.csv --ivs CANDIDATOS.csv
```

- Aceita várias planilhas de uma vez; linhas repetidas contam uma vez só.
- `--ivs` recebe CSVs de anúncios com os seis IVs: o `candidatos_pokeidle_unificado.csv` ou o "Baixar CSV" do PokeSincero. Procure nos anexos da conversa. A planilha do jogo só tem o IV total, e quem compra paga pelo IV do ataque; sem esses arquivos a Força é um chute, e o programa não recomenda gravar. Se faltarem, mostre o que dá para ver e peça o arquivo.
- Ele só mostra. Quem altera é `--gravar`, no passo 3.

## 2. Ler o relatório

- **Contas ligadas:** nome parecido, vai e volta, pares repetidos, trocas entre grupos de contas da mesma pessoa (até 4 contas) e o mesmo Pokémon voltando para quem o vendeu já saem da conta. Preço absurdo perto das vendas parecidas também sai. Muitas pagam várias vezes o normal, porque servem para passar gemas. É indício, não prova: diga "provável".
- **Pago ÷ Venda** perto de 1,00 quer dizer que a Venda está certa. Olhe linha a linha: a média pode esconder erro nos tops, que são os que o dono procura.
- **Acima da Venda** perto de 50% é o normal, porque Venda é a mediana. Isso não quer dizer que a metade pagou caro.
- **Conferência:** a conta nova é medida em vendas que ficaram fora dela. Se quase não melhora, os preços de hoje estão bons, e o certo é manter.
- **Level alto:** olhe a linha "Nv 3.000 ou mais, Força da metade de baixo". O level multiplica o que o Pokémon já vale (`lv` em `js/mercado.js`), então pesa menos num fraco. Acima do Nv 5.000 há poucas vendas: diga isso.
- **Anúncio pede × vendeu:** mostra o que encalha. Anúncio pedindo 10 vezes o valor e vendendo é sinal de transferência entre contas.
- Se o dono tiver uma teoria (preço exponencial, tops valem mais), teste com os números e responda com franqueza, também quando ela não se confirma.

## 3. Aplicar, se o relatório recomendar

1. Rode de novo com `--gravar`. Ele muda `js/mercado.js` e `precos.json`.
2. Rode uma terceira vez sem `--gravar`: deve dar perto de 30% / 50% / 75% e "manter". Se não der, algo está errado; desfaça.
3. Atualize as datas e quantidades nos comentários de `js/mercado.js` e no texto de "Compra e Venda", na seção Fórmulas do `index.html`.
4. Rode `node --test` e siga a seção Publicação do `CLAUDE.md`.

A extensão (3.10 ou mais nova) baixa a tabela sozinha em até 6 horas, ou na hora em Ajustes > Conferir preços. Só precisa de versão nova se você mexer em `js/nucleo.js`.

Planilha com menos de 500 vendas do tipo com os seis IVs não troca a conta: são poucos dados, e um dia fora do comum viraria regra.

## 3b. Página Mercado

Rode sempre `node ferramentas/historico.js VENDAS.csv`, mesmo quando os preços ficarem iguais: é o que põe os dias novos no sobe e desce, e o Shiny só anda por aqui. Nunca use `--refazer`. Depois siga a seção Publicação do `CLAUDE.md`.

## 4. Guardar no manual

O manual é o artefato particular "Manual PokeSincero e PokeGarimpo" do dono. Leia a versão atual, atualize os assuntos de preço que já existem em vez de criar outros iguais, e entregue também o `.md`. Registre período, quantidade, tabela por Nota sincera, contas ligadas, o que mudou e o que se confirmou.

## 5. Responder

Comece pelo veredito: os preços estavam certos ou errados, e onde. Depois, nesta ordem e sem enrolar:

1. o que mudou, se mudou
2. tabela de quanto pagam por Nota sincera (valor central e a faixa da metade das vendas)
3. exponencial: confirmou ou não, e a cada quantos pontos de Força dobra
4. contas ligadas: quantas saíram e por quê
5. o que fazer com isso, em passos práticos

Unidades como no jogo: gemas, K, M, B e T. Poucas vendas numa linha? Diga isso ao lado do número.

## Cuidados

- O repositório é público, e a planilha tem nicks. Ela nunca entra no git, e nick nenhum vai para commit, código ou manual. O relatório do programa já sai sem eles.
- Não mostre lista de "contas suspeitas" com nomes: ligação por nome parecido erra às vezes, e acusar alguém não ajuda no preço.
