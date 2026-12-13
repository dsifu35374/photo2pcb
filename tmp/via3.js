const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const targets = [[3696,-677],[3571,-619],[3772,-677],[3470,-619]];
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.near = [];
for (const l of la) {
  const n = l.getState_Net?.()||'';
  if (n!=='VCC') continue;
  const x1=l.getState_StartX(), y1=l.getState_StartY(), x2=l.getState_EndX(), y2=l.getState_EndY();
  for (const [tx,ty] of targets) {
    if (Math.hypot(x1-tx,y1-ty)<6 || Math.hypot(x2-tx,y2-ty)<6) {
      out.near.push({layer:l.getState_Layer?.(), x1:Math.round(x1),y1:Math.round(y1),x2:Math.round(x2),y2:Math.round(y2), w:Math.round(l.getState_LineWidth?.()), id:l.getState_PrimitiveId().slice(-6)});
      break;
    }
  }
}
const rats = await eda.pcb_Document.getRatlines();
out.rats = (rats?.items||[]).map(r=>({net:r.net, s:[Math.round(r.start.x),Math.round(r.start.y)], e:[Math.round(r.end.x),Math.round(r.end.y)]}));
const d = await eda.pcb_Drc.check(true,false,true);
for (const g of (Array.isArray(d)?d:[])) {
  if (g.name==='Clearance Error') { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name,e.obj1?.suffix,e.obj2?.suffix, e.pos&&[Math.round(e.pos.x*10),Math.round(e.pos.y*10)]]); }
}
return out;
