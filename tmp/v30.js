const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
async function purge(keys){
  const s=new Set(keys);
  for(let i=0;i<3;i++){ const cur=await eda.pcb_PrimitiveLine.getAll();
    const k=(Array.isArray(cur)?cur:[]).filter(l=>s.has(norm(l))).map(l=>l.getState_PrimitiveId());
    if(!k.length) break; await eda.pcb_PrimitiveLine.delete(k); }
}
await purge(['3150,-713,3150,-680','3150,-680,3215,-680','3093,-470,3215,-470']);
// 两条 GND 汇流线拉到母座右侧主铜
await eda.pcb_PrimitiveLine.create('GND',1, 3093,-470, 3290,-470, 8);
await eda.pcb_PrimitiveLine.create('GND',1, 3093,-470, 3135,-470, 8);  // 与 R4_2 那条接上（冗余保险）
await eda.pcb_PrimitiveLine.create('GND',1, 3150,-713, 3150,-680, 8);
await eda.pcb_PrimitiveLine.create('GND',1, 3150,-680, 3290,-680, 8);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),600,r));
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d'+Math.random(),2200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),1500,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drcTop = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
return out;
