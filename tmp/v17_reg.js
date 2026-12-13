const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
try { const r = await eda.pcb_PrimitiveRegion.getAll(); const a=Array.isArray(r)?r:[];
  out.regions = a.length;
  out.regionInfo = a.slice(0,10).map(x=>{ const o={}; try{o.layer=x.getState_Layer();}catch(e){} try{o.net=x.getState_Net();}catch(e){} try{o.type=x.getState_Type?.();}catch(e){} return o; });
  if (a[0]) { const p=[]; let o=a[0]; for(let i=0;i<3&&o;i++){ p.push(...Object.getOwnPropertyNames(o).filter(k=>k.startsWith('getState_'))); o=Object.getPrototypeOf(o);} out.regionMethods=[...new Set(p)]; }
} catch(e){ out.regionErr=e.message; }
const d = await eda.pcb_Drc.check(true,false,true);
out.drcFull = JSON.stringify(d).slice(0,1500);
return out;
