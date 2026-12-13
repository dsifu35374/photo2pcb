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
// CC 线改 8mil（Type-C 焊盘 pitch 仅 0.5mm，必须细线出脚）
await purge(['2975,-713,2975,-530','3093,-713,3093,-530', '2975,-470,3093,-470']);
await eda.pcb_PrimitiveLine.create('CC1', 1, 2975,-713, 2975,-530, 8);
await eda.pcb_PrimitiveLine.create('CC2', 1, 3093,-713, 3093,-530, 8);
await eda.pcb_PrimitiveLine.create('GND', 1, 2975,-470, 3093,-470, 8);
// 查 R4/R5 实际焊盘
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
for (const c of (Array.isArray(comps)?comps:[])) {
  if (!['R4','R5','J1'].includes(c.getState_Designator())) continue;
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  out[c.getState_Designator()] = (Array.isArray(pads)?pads:[]).filter(p=>['1','2','A1B12','B1A12'].includes(String(p.getState_PadNumber?.()))).map(p=>({n:String(p.getState_PadNumber?.()), net:p.getState_Net?.(), x:+p.getState_X().toFixed(1), y:+p.getState_Y().toFixed(1)}));
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),500,r));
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
for (const g of arr) if (g.name==='Clearance Error') { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name, e.obj1?.suffix, e.obj2?.suffix]); }
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
return out;
