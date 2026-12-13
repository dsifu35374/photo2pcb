const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),500,r));
// 1) 全部走线重布（含 GND），保证网络完整
for (let i=0;i<3;i++){
  const cur = await eda.pcb_PrimitiveLine.getAll();
  const k = (Array.isArray(cur)?cur:[]).map(l=>l.getState_PrimitiveId());
  if (!k.length) break;
  await eda.pcb_PrimitiveLine.delete(k);
}
for (let i=0;i<3;i++){
  const cur = await eda.pcb_PrimitiveVia.getAll();
  const k = (Array.isArray(cur)?cur:[]).map(v=>v.getState_PrimitiveId());
  if (!k.length) break;
  await eda.pcb_PrimitiveVia.delete(k);
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),500,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
const jid = job?.jobId;
out.jobId = jid;
let st=null;
for (let i=0;i<25;i++){
  st = await eda.pcb_Document.getAutoJobStatus(jid);
  if (st && (st.state==='completed'||st.state==='failed')) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+i+Math.random(),1000,r));
}
out.autoState = st?.state;
if (st?.state !== 'completed') return out;
// 2) 删长地线（>200mil）与右侧（x>=3400）地线：这些由整板 GND 覆铜承担
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const kill = la.filter(l=>{
  if ((l.getState_Net?.()||'')!=='GND') return false;
  const len = Math.hypot(l.getState_EndX()-l.getState_StartX(), l.getState_EndY()-l.getState_StartY());
  if (len > 200) return true;
  return l.getState_StartX() >= 3400 && l.getState_EndX() >= 3400;
}).map(l=>l.getState_PrimitiveId());
if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
out.killedGnd = kill.length;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),600,r));
// 3) 整板 GND 覆铜
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e-'+Math.random(),2200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('f-'+Math.random(),1500,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr = Array.isArray(d)?d:[];
out.drcTop = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
const fin = await eda.pcb_PrimitiveLine.getAll();
const fa = Array.isArray(fin)?fin:[];
out.total = fa.length;
out.gndSegs = fa.filter(l=>(l.getState_Net?.()||'')==='GND').length;
try { await eda.pcb_Document.save(); } catch(e){}
return out;
