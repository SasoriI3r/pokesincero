/* Gera precos.json, a tabela que o PokeGarimpo baixa sozinho. Rode depois de mudar js/mercado.js ou a lista de META:
   node ferramentas/precos.js */
const fs = require('node:fs'), path = require('node:path'), arq = path.join(__dirname, '../precos.json');
require('../js/mercado.js');
const antes = JSON.parse(fs.readFileSync(arq, 'utf8')), hoje = Number(new Date().toISOString().slice(0, 10).replace(/-/g, '')) * 100;
const { rev, ...velho } = antes, novo = { v: 1, mercado: globalThis.PS_MERCADO, itens: globalThis.PS_ITENS, meta: antes.meta };
/* rev cresce a cada mudança: é por ela que a extensão sabe que há tabela nova. A lista de META mora no próprio precos.json */
const mudou = JSON.stringify(velho) !== JSON.stringify(novo) || process.argv.includes('--meta');
fs.writeFileSync(arq, JSON.stringify({ rev: mudou ? Math.max(rev + 1, hoje + 1) : rev, ...novo }) + '\n');
console.log(mudou ? 'precos.json atualizado' : 'nada mudou');
