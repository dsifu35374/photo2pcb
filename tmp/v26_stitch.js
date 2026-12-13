const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),700,r));
// 用 8mil 细线在 Type-C 引脚区做 GND 缝合：R4_2/R5_2 互连 -> B1A12 -> 母座右侧主铜
const segs = [
  [2975,-530, 3093,-530],
  [3093,-530, 3093,-680],
  [3093,-680, 3140,-680],
  [3140,-680, 3140,-713],
  [3093,-680, 3212,-680],
  [3194,-907, 3290,-907]
];
const added = [];
for (const s of segs) {
  try { await eda.pcb_PrimitiveLine.create('GND', 1, s[0],s[1],s[2],s[3], 8); added.push(s.join(',')); }
  catch(e){ out.err = out.err||[]; out.err.push(s.join(',')+': '+e.message); }
}
out.added = added.length;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),700,r));
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),2200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e-'+Math.random(),1500,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drcTop = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out[net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
for (const g of arr) if (g.name==='Clearance Error') { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name, e.obj1?.suffix, e.obj2?.suffix]); }
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
return out;
