const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),600,r));
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
async function purge(keys){
  const s = new Set(keys);
  for (let i=0;i<3;i++){
    const cur = await eda.pcb_PrimitiveLine.getAll();
    const k = (Array.isArray(cur)?cur:[]).filter(l=>s.has(norm(l))).map(l=>l.getState_PrimitiveId());
    if (!k.length) break;
    await eda.pcb_PrimitiveLine.delete(k);
  }
}
// 拆掉跨越芯片的 4 段 VCC
await purge(['3696,-677,3813,-677','3696,-677,3638,-619','3638,-619,3571,-619','3545,-619,3571,-619']);
// 移动两个 VCC 换层过孔到芯片外侧
const vias = await eda.pcb_PrimitiveVia.getAll();
for (const v of (Array.isArray(vias)?vias:[])) {
  const x=Math.round(v.getState_X()), y=Math.round(v.getState_Y());
  if ((v.getState_Net?.()||'')!=='VCC') continue;
  if (x===3696 && y===-677) { await eda.pcb_PrimitiveVia.modify(v.getState_PrimitiveId(), {x:3772,y:-677}); out.movedA = 1; }
  if (x===3571 && y===-619) { await eda.pcb_PrimitiveVia.modify(v.getState_PrimitiveId(), {x:3470,y:-619}); out.movedB = 1; }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),600,r));
// 重画 VCC：顶层 4脚→右过孔→右支路；底层 右过孔→左过孔；顶层 左过孔→8脚方向
const segs = [
  [1, 3695,-677, 3772,-677],
  [1, 3772,-677, 3813,-677],
  [2, 3772,-677, 3638,-619],
  [2, 3638,-619, 3470,-619],
  [1, 3470,-619, 3545,-619]
];
for (const [layer,x1,y1,x2,y2] of segs) {
  try { await eda.pcb_PrimitiveLine.create('VCC', layer, x1,y1,x2,y2, 20); }
  catch(e){ out.err = (out.err||[]).concat(layer+':'+e.message.slice(0,80)); }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),700,r));
// 重铺双面
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const pT = await eda.pcb_PrimitivePour.create('GND', 1, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'TOP_GND', 5, 10, false);
try { pT.setState_Net('GND'); pT.setState_PreserveSilos(false); await pT.done(); } catch(e){}
const pB = await eda.pcb_PrimitivePour.create('GND', 2, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'BOT_GND', 5, 10, false);
try { pB.setState_Net('GND'); pB.setState_PreserveSilos(false); await pB.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),1500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e-'+Math.random(),2500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('f-'+Math.random(),1800,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
for (const g of arr) if (g.name==='Clearance Error') { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name,e.obj1?.suffix,e.obj2?.suffix]); }
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.vias = (await eda.pcb_PrimitiveVia.getAll()||[]).map(v=>[Math.round(v.getState_X()),Math.round(v.getState_Y()),v.getState_Net?.()]);
try { await eda.pcb_Document.save(); } catch(e){}
return out;
