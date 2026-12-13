const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('p-'+Math.random(),900,r));
// 板框
const pls = await eda.pcb_PrimitivePolyline.getAll();
const L = Array.isArray(pls)?pls:[];
out.outline = L.filter(p=>p.getState_Layer()===11).map(p=>({id:p.getState_PrimitiveId()}));
// 元件
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const arr = Array.isArray(comps)?comps:[];
out.comps = arr.map(c=>{
  let bb=null; try{ const b=c.getState_BoundingBox?.(); if(b) bb={x:b.x,y:b.y,w:b.width??b.w,h:b.height??b.h}; }catch(e){}
  return { ref:c.getState_Designator(), x:Math.round(c.getState_X()), y:Math.round(c.getState_Y()), rot:c.getState_Rotation?.(), layer:c.getState_Layer?.(), bb };
});
// J1 焊盘
const j1 = arr.find(c=>c.getState_Designator()==='J1');
if (j1) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
  const pa = Array.isArray(pads)?pads:[];
  out.j1pads = pa.map(p=>({n:String(p.getState_PadNumber?.()??''), net:p.getState_Net?.(), x:Math.round(p.getState_X?.()), y:Math.round(p.getState_Y?.()), w:p.getState_PadWidth?.(), h:p.getState_PadHeight?.()}));
  // 焊盘绝对包围
  let minx=99999,maxx=-99999,miny=99999,maxy=-99999;
  for(const p of pa){ const x=p.getState_X?.(), y=p.getState_Y?.(), w=p.getState_PadWidth?.()??0, h=p.getState_PadHeight?.()??0;
    minx=Math.min(minx,x-w/2); maxx=Math.max(maxx,x+w/2); miny=Math.min(miny,y-h/2); maxy=Math.max(maxy,y+h/2); }
  out.j1ext = {minx:Math.round(minx),maxx:Math.round(maxx),miny:Math.round(miny),maxy:Math.round(maxy)};
}
// 走线按网络统计
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const byNet = {};
for (const l of la) { const n=l.getState_Net?.()??'(none)'; byNet[n]=(byNet[n]||0)+1; }
out.lineNets = byNet;
const vias = await eda.pcb_PrimitiveVia.getAll();
const va = Array.isArray(vias)?vias:[];
const vNet = {};
for (const v of va) { const n=v.getState_Net?.()??'(none)'; vNet[n]=(vNet[n]||0)+1; }
out.viaNets = vNet;
// GND 走线明细
out.gndTracks = la.filter(l=>l.getState_Net?.()==='GND').map(l=>({id:l.getState_PrimitiveId(), layer:l.getState_Layer?.()}));
out.gndVias = va.filter(v=>v.getState_Net?.()==='GND').map(v=>({id:v.getState_PrimitiveId(), x:Math.round(v.getState_X()), y:Math.round(v.getState_Y())}));
// 覆铜
const pours = await eda.pcb_PrimitivePour.getAll();
out.pours = (Array.isArray(pours)?pours:[]).map(p=>({id:p.getState_PrimitiveId(), net:p.getState_Net?.(), layer:p.getState_Layer?.()}));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.pouredCount = Array.isArray(poured)?poured.length:-1;
out.rats = (await eda.pcb_Document.getRatlines())?.total;
return out;
