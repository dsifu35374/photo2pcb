const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const targets=[{id:'a76f9bb9',x:3669,y:-467},{id:'60103c8d',x:2946,y:-475},{id:'ca7b48f4',x:4118,y:-762},{id:'f772a24c',x:3813,y:-637}];
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.tracks=[];
for (const l of la) {
  const x1=l.getState_StartX(), y1=l.getState_StartY(), x2=l.getState_EndX(), y2=l.getState_EndY();
  for (const t of targets) {
    if (Math.hypot(x1-t.x,y1-t.y)<8 || Math.hypot(x2-t.x,y2-t.y)<8) {
      out.tracks.push({via:t.id, id:l.getState_PrimitiveId().slice(-8), net:l.getState_Net?.(), layer:l.getState_Layer?.(), w:l.getState_LineWidth?.(), x1:Math.round(x1),y1:Math.round(y1),x2:Math.round(x2),y2:Math.round(y2)});
      break;
    }
  }
}
// D1 / R4 / U1 焊盘精确定位
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
for (const c of (Array.isArray(comps)?comps:[])) {
  const d=c.getState_Designator();
  if (!['D1','R4','R5','U1','R1','C2'].includes(d)) continue;
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  out[d]=(Array.isArray(ps)?ps:[]).map(p=>{const g=p.getState_Pad?.(); return {n:String(p.getState_PadNumber?.()),x:+p.getState_X().toFixed(0),y:+p.getState_Y().toFixed(0),w:g&&g[1],h:g&&g[2],net:p.getState_Net?.()};});
}
out.boardPours=(await eda.pcb_PrimitivePour.getAll()||[]).map(p=>({layer:p.getState_Layer?.(),net:p.getState_Net?.()}));
return out;
