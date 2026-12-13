const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const pads=[];
for (const c of (Array.isArray(comps)?comps:[])) {
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(ps)?ps:[])) { const g=p.getState_Pad?.(); if(!g||!Array.isArray(g)) continue;
    pads.push({k:c.getState_Designator()+'.'+String(p.getState_PadNumber?.()), x:p.getState_X(), y:p.getState_Y(), w:g[1], h:g[2], net:p.getState_Net?.()||'', hole:!!p.getState_Hole?.()}); }
}
out.pads = pads.map(p=>({k:p.k,x:Math.round(p.x),y:Math.round(p.y),w:p.w,h:p.h,net:p.net}));
const lines = await eda.pcb_PrimitiveLine.getAll();
out.tracks=(Array.isArray(lines)?lines:[]).map(l=>({net:l.getState_Net?.()||'',L:l.getState_Layer?.(),w:Math.round(l.getState_LineWidth?.()),a:[Math.round(l.getState_StartX()),Math.round(l.getState_StartY())],b:[Math.round(l.getState_EndX()),Math.round(l.getState_EndY())]}));
// 候选点评估
const cands=[[3770,-563],[3770,-505],[3760,-563],[4060,-690],[4070,-710],[4100,-700],[4045,-680]];
const res=[];
function segDist(px,py,x1,y1,x2,y2){ const dx=x2-x1, dy=y2-y1; const L2=dx*dx+dy*dy; let t=0; if(L2>0){ t=((px-x1)*dx+(py-y1)*dy)/L2; t=Math.max(0,Math.min(1,t)); } const cx=x1+t*dx, cy=y1+t*dy; return Math.hypot(px-cx,py-cy); }
for (const [px,py] of cands) {
  let padBest=null;
  for (const p of pads) { const hw=p.w/2,hh=p.h/2; const dx=Math.max(Math.abs(px-p.x)-hw,0), dy=Math.max(Math.abs(py-p.y)-hh,0); const g=Math.hypot(dx,dy)-12;
    if(!padBest||g<padBest.g) padBest={g:+g.toFixed(1),k:p.k}; }
  let trkBest=null;
  for (const t of out.tracks) { const d=segDist(px,py,t.a[0],t.a[1],t.b[0],t.b[1]) - 12 - t.w/2;
    if(!trkBest||d<trkBest.d) trkBest={d:+d.toFixed(1),net:t.net,L:t.L,a:t.a,b:t.b}; }
  res.push({p:[px,py], pad:padBest, trk:trkBest});
}
out.cands=res;
return out;
