const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
let last=null;
for (let i=0;i<40;i++){
  const s = await eda.pcb_Document.getAutoJobStatus('autoroute-12');
  last = s;
  if (s && (s.state==='completed'||s.state==='failed'||s.state==='cancelled')) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+i+'-'+Math.random(),1200,r));
}
out.state=last?.state; out.progress=last?.progress;
const lines = await eda.pcb_PrimitiveLine.getAll();
out.tracks = Array.isArray(lines)?lines.length:-1;
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
return out;
