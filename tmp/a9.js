const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const ws = await eda.sch_PrimitiveWire.getAll();
const arr = Array.isArray(ws)?ws:[];
out.count = arr.length;
const near = [];
for (const w of arr) {
  let pts=null;
  try { pts = w.getState_Line?.() || w.getState_Points?.() || w.getState_Polyline?.(); } catch(e){}
  const net = (()=>{ try{return w.getState_Net?.();}catch(e){return '';} })();
  if (pts && Array.isArray(pts)) {
    const hit = pts.some(p=>p && Math.abs(p.y-300)<=2 && p.x>=660 && p.x<=930);
    if (hit) near.push({net, pts: pts.map(p=>[Math.round(p.x),Math.round(p.y)])});
  }
}
out.nearY300 = near;
out.methods = (()=>{ if(!arr[0]) return []; const ms=[]; let o=arr[0]; for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get/.test(k))); o=Object.getPrototypeOf(o);} return [...new Set(ms)]; })();
return out;
