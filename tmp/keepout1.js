const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const poly = eda.pcb_MathPolygon.createPolygon(['R', 3521, -542, 198, 156, 0, 0]);
const tries = [
  ['A', [['Via'], poly, 1, 'kv1']],
  ['B', [['Via','Track'], poly, 1, 'kv2', 0, false]],
  ['C', [['Via'], 'kv3', 1, poly]],
  ['D', ['Via', poly, 1, 'kv4']]
];
for (const [k,args] of tries) {
  try { const r = await eda.pcb_PrimitiveRegion.create(...args); out[k] = r?'ok '+JSON.stringify(r).slice(0,100):'null'; }
  catch(e){ out[k] = 'ERR '+e.message.slice(0,120); }
}
out.regions = (await eda.pcb_PrimitiveRegion.getAll()||[]).length;
return out;
