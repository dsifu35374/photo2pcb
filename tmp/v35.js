const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),500,r));
// 只重建 Type-C 被连接器本体遮挡的 3 组 GND 引出（其余全部由整板覆铜承担）
const segs = [
  // A1B12 -> pad4 外壳脚（已连板边铜）
  [2898,-713, 2898,-676], [2898,-676, 2870,-676], [2870,-676, 2854,-692], [2854,-692, 2854,-743],
  // B1A12 -> 母座右侧 -> U1 GND
  [3150,-713, 3176,-687], [3176,-687, 3387,-687], [3387,-687, 3470,-770],
  // J1_2 外壳脚 -> 板底铜带
  [3194,-907, 3194,-954], [3194,-954, 3286,-954]
];
for (const s of segs) {
  try { await eda.pcb_PrimitiveLine.create('GND', 1, s[0],s[1],s[2],s[3], 12); }
  catch(e){ out.err = (out.err||[]).concat(s.join(',')+':'+e.message); }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),600,r));
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),2200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e-'+Math.random(),1500,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drcTop = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
for (const g of arr) if (g.name==='Clearance Error') { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name, e.obj1?.suffix, e.obj2?.suffix]); }
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.total = la.length;
out.gnd = la.filter(l=>(l.getState_Net?.()||'')==='GND').length;
return out;
