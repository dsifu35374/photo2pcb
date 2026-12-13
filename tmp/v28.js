const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),600,r));
const segs = [
  ['R5_2 -> R4_2 (GND 互连)', 2975,-470, 3093,-470, 10],
  ['B1A12 -> 右侧主铜', 3150,-713, 3150,-680, 8],
  ['', 3150,-680, 3215,-680, 8],
  ['J1_2 -> 右侧主铜', 3194,-907, 3295,-907, 10]
];
const added=[];
for (const s of segs) {
  try { await eda.pcb_PrimitiveLine.create('GND', 1, s[1],s[2],s[3],s[4], s[5]); added.push(s[0]||'seg'); }
  catch(e){ out.err = (out.err||[]).concat(s[0]+':'+e.message); }
}
out.added = added;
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
