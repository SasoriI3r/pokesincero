/* Modelo de preço em gemas, medido em 12.636 anúncios de P5 e shiny de 18 a 26/12/2026 (1.199 com venda conhecida).
   pedido = força + level
   - força: e^(a + poder × ln(conjunto) + shiny + pos × posição) × fama da forma
   - posição: onde a Força está entre o Mín e o Máx da versão, de 0 a 1:
     com o mesmo conjunto, quem está perto do Máx pede umas 2,6 vezes mais do que quem está perto do Mín.
   - level: nivel × (level ÷ 1000)³. O preço do level acompanha a XP total do jogo, que também cresce ao cubo.
   fator: quanto da parte da força se paga de verdade. 7 em cada 10 vendas fecharam acima do primeiro número e metade acima do segundo.
   piso: o shiny mais barato que sempre acha comprador (27/12/2026).
   queda: quanto o preço cai por dia. */
globalThis.PS_MERCADO={ate:'01/01/2027',vendasAte:1798361993355,n:12636,a:-21.104,poder:4.386,shiny:1.144,pos:2.40,posShiny:-0.47,nivel:63,nivelNormal:15,levelShiny:50,
fator:{P5:[0.32,0.51],S:[0.48,0.64],SP5:[0.48,0.64]},piso:{shiny:400},queda:{S:0.028,P5:0.015,N:0},faixa:[0.66,1.61],formas:{"Ancient Dragonite":0.98,
"Annihilape":1.04,
"Arcanine":1.34,
"Bastiodon":1.16,
"Blissey":1.4,
"Brave Charizard":1.62,
"Brave Nidoking":0.84,
"Brave Tyranitar":0.43,
"Cacturne":1.47,
"Camerupt":0.97,
"Dragonite":1.16,
"Electivire":1.53,
"Empoleon":1.45,
"Enraged Typhlosion":0.47,
"Flareon":1.56,
"Floatzel":0.97,
"Flygon":1.29,
"Forretress":0.79,
"Furious Scizor":0.42,
"Glaceon":1.64,
"Golem":0.94,
"Hard Golem":0.79,
"Hisuian Typhlosion":1.04,
"Infernape":1.07,
"Jynx":1.06,
"Kabutops":1.25,
"Leafeon":1.32,
"Leavanny":0.7,
"Luxray":1.27,
"Machamp":0.95,
"Magmortar":1.15,
"Magnezone":1.32,
"Mamoswine":1.0,
"Mantine":1.26,
"Mega Abomasnow":0.48,
"Mega Aerodactyl":1.34,
"Mega Alakazam":0.88,
"Mega Ampharos":1.09,
"Mega Blastoise":1.33,
"Mega Blaziken":1.08,
"Mega Camerupt":0.55,
"Mega Chandelure":1.24,
"Mega Charizard X":1.54,
"Mega Charizard Y":1.35,
"Mega Chimecho":0.65,
"Mega Clefable":1.1,
"Mega Dragonite":1.39,
"Mega Feraligatr":0.89,
"Mega Froslass":1.56,
"Mega Gallade":1.1,
"Mega Garchomp":1.3,
"Mega Garchomp Z":1.01,
"Mega Gardevoir":1.1,
"Mega Gengar":1.21,
"Mega Gyarados":1.1,
"Mega Lucario":1.14,
"Mega Lucario Z":1.81,
"Mega Meganium":1.15,
"Mega Metagross":1.61,
"Mega Pinsir":0.76,
"Mega Raichu X":1.1,
"Mega Raichu Y":1.23,
"Mega Salamence":1.12,
"Mega Sceptile":1.22,
"Mega Scizor":1.01,
"Mega Staraptor":0.82,
"Mega Steelix":0.75,
"Mega Swampert":1.06,
"Mega Tyranitar":0.88,
"Mega Venusaur":1.11,
"Mega Victreebel":0.77,
"Milotic":1.09,
"Mr. Rime":1.53,
"Ninjask":0.84,
"Poliwrath":0.94,
"Psy Jynx":1.38,
"Rampardos":1.1,
"Rhyperior":0.81,
"Roserade":1.19,
"Shiftry":1.05,
"Slaking":1.39,
"Snorlax":1.4,
"Tangrowth":0.89,
"Togekiss":0.96,
"Torterra":0.88,
"Toxic Toxicroak":0.84,
"Toxicroak":1.23,
"Typhlosion":1.26,
"Vespiquen":0.6,
"Volcarona":0.92,
"Whiscash":1.0,
"Yanmega":0.97}};
/* Vendas reais de Normal e P5: 157.851 vendas publicadas pelo pokeidleguide.io, de 27/11 a 27/12/2026; o ajuste usa os últimos 15 dias.
   Preços absurdos, baratos ou caros, ficam de fora: em cada faixa de força e level, sai quem está a mais de 3 desvios da mediana.
   base = piso + fator × força^expo; preço = base + ganho × base + level × (level ÷ 1000)³, com [piso, fator, expo, level].
   lv = [a, b, limite]: ganho = a × (level ÷ 1000)^b, sobre a base até o limite. O level multiplica o que o Pokémon já vale: num fraco rende pouco, num forte rende muito. compra: 7 em cada 10 fecharam acima; venda: metade.
   forte: Normal com Força 360 ou mais varia muito; 3 em cada 10 fecharam acima de 2,3 vezes a venda. Até o teto, o preço ainda é justo.
   justo: até onde o P5 ainda é justo. 3 em cada 4 vendas fecharam abaixo disso. P5: 3.942 vendas de 12/12/2026 a 01/01/2027, sem contas ligadas, preços absurdos nem Outland; 1.871 com os seis IVs.
   S (Shiny): 6.356 vendas de 17/12/2026 a 01/01/2027, com a mesma limpeza; 2.735 com os seis IVs. formas: espécies que fogem da curva.
   min: só 1 em cada 8 vendas fechou abaixo; é o preço de quem espera o achado. max (no P5 e no Shiny, o justo): 3 em cada 4 fecharam abaixo; é o de quem vende sem pressa.
   forte.reforco: Normal com Força perto de 360 ou mais, vende por até 2 vezes a curva até o Nv 1.000 e vai caindo até o 3.000. Abaixo do Nv 300, não. [quanto, Força de, até, level de, até, começa a cair, acaba]
   Acima do joelho há poucas vendas, e o preço cresce mais devagar (expoente "depois"). cambio: milhões de coins por gema nas vendas. */
globalThis.PS_MERCADO.vendas={"N":{"compra":[3.952,2.394e-7,3.575,0.3],"venda":[4.37,5.848e-8,4.048,2.2],"joelho":200,"depois":1,"cambio":6.6,"forte":{"de":360,"teto":2.3,"reforco":[1,350,372,200,500,1000,3000]},"min":[3.323,0.000001576,3.03,0.1],"max":[5.02,1.894e-9,4.975,12],"lv":[1.3,2.8,10]},"P5":{"compra":[5.208,0.05378,1.302,11.74],"venda":[5.978,0.1391,1.2,14.01],"joelho":2000,"depois":0.5,"cambio":4.2,"justo":[7.549,0.3856,1.097,17.09],"min":[3.578,0.01424,1.432,9.84],"lv":[0.36,0.92]},"S":{"joelho":100000,"depois":1,"cambio":4.2,"compra":[229.7,0.01645,1.355,20.08],"venda":[248.5,0.02306,1.339,24.3],"justo":[282.8,0.03684,1.314,32.15],"formas":{"Beautifly":0.88,"Mega Abomasnow":0.91,"Mega Charizard Y":1.1,"Mega Clefable":0.91,"Mega Feraligatr":1.11,"Mega Garchomp":0.9,"Mega Gyarados":1.13,"Mega Lucario Z":1.1,"Mega Sceptile":1.08,"Mega Scizor":0.8,"Mega Staraptor":0.91,"Milotic":1.09,"Mothim":0.88,"Rampardos":1.08,"Vaporeon":1.63,"Whiscash":1.11,"Wormadam":0.76},"min":[213.1,0.009002,1.393,16.61],"lv":[0.39,0.54]}};
/* Mega Stone já colocada: quem compra um Pokémon que já é Mega paga a pedra. Gemas a somar em [compra, venda, justo até].
   Normal e P5: 350 vendas de P5. Shiny: 498. Mesmas planilhas, até 01/01/2027. */
globalThis.PS_MERCADO.pedra={"comum":[600,750,900],"shiny":[4700,5100,5350]};
/* TM AoE e Z-Move já aplicados: a planilha de vendas não diz quem tem, então vale a proporção medida na Mega Stone.
   Quem compra devolve metade do preço do item na nota sincera 2,5, mais 25% a cada ponto de nota, de 40% até o preço inteiro. [parte na nota 2,5, por ponto, mínimo] */
globalThis.PS_MERCADO.tm=[0.5,0.25,0.4];
/* Itens do build, em gemas, prontos: 10 fragmentos cada um. "frag" é o código do fragmento no Mercado do jogo.
   level: gemas pagas para chegar ao Nv 1.000; os outros seguem a XP do jogo (Nv 2.000 custa 8 vezes mais).
   Menor preço do fragmento no Mercado em 29/12/2026, vezes 10. No site dá para trocar. */
globalThis.PS_ITENS={ate:'29/12/2026',fonte:'Mercado do jogo',coinsPorGema:8e6,level:16,itens:{
aoe:{nome:'TM AoE',frag:40530,preco:4330},
zm:{nome:'Z-Move',frag:59194,preco:3490},
shinyStone:{nome:'Shiny Stone',frag:70012,preco:450},
mega:{nome:'Mega Stone',frag:70014,preco:1030},
megaShiny:{nome:'Mega Shiny Stone',frag:70015,preco:6440}
}};
