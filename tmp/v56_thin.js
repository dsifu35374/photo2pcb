const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.thin = la.filter(l=>(l.getState_LineWidth?.()||0) < 8).map(l=>({net:l.getState_Net?.()||'(空)',L:l.getState_Layer?.(),w:l.getState_LineWidth?.(),a:[Math.round(l.getState_StartX()),Math.round(l.getState_StartY())],b:[Math.round(l.getState_EndX()),Math.round(l.getState_EndY())]}));
out.noNet = la.filter(l=>!(l.getState_Net?.())).length;
out.byWidth={}; out.byLayer={};
for (const l of la) { const w=Math.round(l.getState_LineWidth?.()||0); out.byWidth[w]=(out.byWidth[w]||0)+1; const y=l.getState_Layer?.(); out.byLayer[y]=(out.byLayer[y]||0)+1; }
try { out.polylines=(await eda.pcb_PrimitivePolyline.getAll()||[]).map(p=>({L:p.getState_Layer?.()})); } catch(e){}
try { const r=(await eda.pcb_PrimitiveRegion.getAll()||[]); out.regions=r.length; } catch(e){ out.regErr=e.message; }
try { out.strings=(await eda.pcb_PrimitiveString.getAll()||[]).map(s=>s.getState_Text?.()); } catch(e){}
return out;
