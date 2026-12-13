const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
async function near(x,y,w,h,label){
  try { const r = await eda.pcb_Document.getPrimitivesInRegion({x,y,width:w,height:h});
    const a = Array.isArray(r)?r:[];
    return a.map(o=>{ const t=o.getState_PrimitiveType?.(); let extra='';
      try{ extra = o.getState_Net?.()||''; }catch(e){}
      return t+':'+extra; });
  } catch(e){ return 'ERR:'+e.message; }
}
out.pad2 = await near(3170,-930,50,50,'pad2');
out.r5 = await near(3075,-500,40,50,'r5');
out.d1 = await near(4180,-780,50,50,'d1');
// 走线端点坐标（看看谁穿过了母座右侧）
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.nearPad2Lines = la.filter(l=>{ try{ const pts=l.getState_Polyline?.()||l.getState_Points?.()||[]; return pts.some(p=>Math.abs(p.x-3194)<120 && Math.abs(p.y+907)<120); }catch(e){ return false; } }).map(l=>({net:l.getState_Net?.(), layer:l.getState_Layer?.()}));
return out;
