const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
const killKeys = new Set(['3696,-677,3772,-677','3571,-619,3470,-619']);
for (let i=0;i<3;i++){ const cur=await eda.pcb_PrimitiveLine.getAll();
  const k=(Array.isArray(cur)?cur:[]).filter(l=>killKeys.has(norm(l))).map(l=>l.getState_PrimitiveId());
  if(!k.length) break; await eda.pcb_PrimitiveLine.delete(k); }
const vias = await eda.pcb_PrimitiveVia.getAll();
for (const v of (Array.isArray(vias)?vias:[])) {
  const x=Math.round(v.getState_X()), y=Math.round(v.getState_Y());
  if (x===3772 && y===-677) await eda.pcb_PrimitiveVia.modify(v.getState_PrimitiveId(), {x:3696, y:-677});
  if (x===3470 && y===-619) await eda.pcb_PrimitiveVia.modify(v.getState_PrimitiveId(), {x:3571, y:-619});
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),700,r));
// 重铺
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const pT = await eda.pcb_PrimitivePour.create('GND', 1, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'TOP_GND', 5, 10, false);
try { pT.setState_Net('GND'); pT.setState_PreserveSilos(false); await pT.done(); } catch(e){}
const pB = await eda.pcb_PrimitivePour.create('GND', 2, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'BOT_GND', 5, 10, false);
try { pB.setState_Net('GND'); pB.setState_PreserveSilos(false); await pB.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),1500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d'+Math.random(),2500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),1800,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
out.vias = (await eda.pcb_PrimitiveVia.getAll()||[]).map(v=>[Math.round(v.getState_X()),Math.round(v.getState_Y()),v.getState_Net?.()]);
// 试多种 Keepout 参数
const poly = eda.pcb_MathPolygon.createPolygon(['R', 3521, -542, 198, 156, 0, 0]);
const tries = [
  ['K1', [poly, 'Keepout', 1, 'kv1', 0, 0]],
  ['K2', ['Region', poly, 1, 'kv2', 0, 0]],
  ['K3', ['keepout', poly, 1, 'kv3']]
];
for (const [k,args] of tries) {
  try { const r = await eda.pcb_PrimitiveRegion.create(...args); out[k] = r?'ok':'null'; }
  catch(e){ out[k] = 'ERR '+e.message.slice(0,90); }
}
out.regions = (await eda.pcb_PrimitiveRegion.getAll()||[]).length;
return out;
