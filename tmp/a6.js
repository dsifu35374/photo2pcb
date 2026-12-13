const out={};
const ms=[]; let o=eda.sch_SourcePrimitiveComponent;
for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>typeof o[k]==='function'||k.startsWith('get')||k.startsWith('set'))); o=Object.getPrototypeOf(o); }
out.sc=[...new Set(ms)];
try { out.removeSig = String(eda.sch_SourcePrimitiveComponent.remove).slice(0,300); } catch(e){ out.removeSig='none'; }
try { out.addSig = String(eda.sch_SourcePrimitiveComponent.add).slice(0,300); } catch(e){ out.addSig='none'; }
const pids='38ab263e2e669c62';
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
try { const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId:pids}); out.r3pins = g.ok? g.value.map(p=>({n:String(p.pinNumber),x:Math.round(p.x),y:Math.round(p.y)})) : g; } catch(e){ out.r3err=e.message; }
return out;
