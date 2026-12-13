const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
let st=null;
for (let i=0;i<30;i++){ st = await eda.pcb_Document.getAutoJobStatus('autoroute-14');
  if (st && (st.state==='completed'||st.state==='failed')) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+i+Math.random(),1000,r)); }
out.autoState = st?.state;
if (st?.state!=='completed') return out;
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const gnd = la.filter(l=>(l.getState_Net?.()||'')==='GND').map(l=>{
  const len = Math.hypot(l.getState_EndX()-l.getState_StartX(), l.getState_EndY()-l.getState_StartY());
  return { id:l.getState_PrimitiveId(), len:Math.round(len), x1:Math.round(l.getState_StartX()), y1:Math.round(l.getState_StartY()), x2:Math.round(l.getState_EndX()), y2:Math.round(l.getState_EndY()) };
});
gnd.sort((a,b)=>b.len-a.len);
out.gndCount = gnd.length;
out.gndLong = gnd.filter(g=>g.len>120).slice(0,40);
out.totalTracks = la.length;
return out;
