const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.count=la.length;
const ms=[]; let o=la[0];
for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get/.test(k))); o=Object.getPrototypeOf(o); }
out.methods=[...new Set(ms)];
// VCC 走线坐标
const vcc = la.filter(l=>l.getState_Net?.()==='VCC');
function pts(l){ for (const m of ['getState_Polyline','getState_Points','getState_Line','getState_Geometry']) { try{ const v=l[m]?.(); if(v) return {m, v}; }catch(e){} } return null; }
out.vccSample = vcc.slice(0,4).map(l=>{ const p=pts(l); return { id:l.getState_PrimitiveId(), w:l.getState_LineWidth?.(), p: p? p.v : null, mk:p?p.m:null }; });
return out;
