const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const cfg = await eda.pcb_Drc.getCurrentRuleConfiguration();
const c = cfg?.config || cfg;
out.safe = JSON.stringify(c['Spacing']['Safe Spacing']['copperThickness1oz']).slice(0,1200);
out.other = JSON.stringify(c['Spacing']['Other Spacing']['otherClearance']).slice(0,500);
// 试建区域图元（找禁止区参数）
const poly = eda.pcb_MathPolygon.createPolygon(['R', 3000, -300, 40, 40, 0, 0]);
const tries = [
  ['T1', ['KEEPOUT', 1, poly, 'testRegion', 0, 0]],
  ['T2', [1, 'KEEPOUT', poly, 'testRegion', 0, 0]],
  ['T3', ['testRegion', 1, poly, 'KEEPOUT', 0, 0]]
];
for (const [k,args] of tries) {
  try { const r = await eda.pcb_PrimitiveRegion.create(...args); out[k] = r ? 'ok '+JSON.stringify(r).slice(0,120) : 'null'; }
  catch(e){ out[k] = 'ERR '+e.message.slice(0,140); }
}
const all = await eda.pcb_PrimitiveRegion.getAll();
out.regionsAfter = (Array.isArray(all)?all:[]).length;
return out;
