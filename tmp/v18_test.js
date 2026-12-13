const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const tries = [
  [1, 'GND', 3300,-940, 3360,-940, 20],
  [1, 'GND', 3300,-960, 3360,-960, 20, null],
];
for (let k=0;k<tries.length;k++){
  try { const r = await eda.pcb_PrimitiveLine.create(...tries[k]); out['try'+k] = r? 'ok '+JSON.stringify(r).slice(0,120) : 'null'; }
  catch(e){ out['try'+k] = 'ERR '+e.message; }
}
const lines = await eda.pcb_PrimitiveLine.getAll();
out.count = Array.isArray(lines)?lines.length:-1;
out.last = (Array.isArray(lines)?lines:[]).slice(-3).map(l=>({net:l.getState_Net?.(), x1:Math.round(l.getState_StartX()), y1:Math.round(l.getState_StartY()), x2:Math.round(l.getState_EndX()), y2:Math.round(l.getState_EndY()), w:Math.round(l.getState_LineWidth?.())}));
return out;
