const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const j1 = (comps||[]).find(c=>c.getState_Designator()==='J1');
const proto=[];
let p=j1; while(p){ for(const k of Object.getOwnPropertyNames(p)) if(k.startsWith('getState_')||k.startsWith('get')) proto.push(k); p=Object.getPrototypeOf(p); if(proto.length>200) break; }
out.methods=[...new Set(proto)].slice(0,120);
const vals={};
for (const m of ['getState_Width','getState_Height','getState_Angle','getState_OriginX','getState_OriginY','getState_BoundingBox','getState_Footprint','getState_DeviceName','getState_Value','getState_Locked']) {
  try { const f=j1[m]; if(typeof f==='function') vals[m]=f.call(j1); } catch(e){ vals[m]='ERR:'+e.message; }
}
out.vals=vals;
return out;
