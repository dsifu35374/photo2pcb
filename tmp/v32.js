const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const kill = la.filter(l=>{
  if ((l.getState_Net?.()||'')!=='GND') return false;
  const len = Math.hypot(l.getState_EndX()-l.getState_StartX(), l.getState_EndY()-l.getState_StartY());
  return len > 200;
}).map(l=>l.getState_PrimitiveId());
if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
out.killedLongGnd = kill.length;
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
const remain = (Array.isArray(await eda.pcb_PrimitiveLine.getAll()));
out.gndRemain = remain.filter(l=>(l.getState_Net?.()||'')==='GND').length;
out.allTracks = remain.length;
return out;
