const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const pid='38ab263e2e669c62';
try { const r = await eda.sch_SourcePrimitiveComponent.get({...identity, primitiveId:pid}); out.get = JSON.stringify(r).slice(0,1500); } catch(e){ out.getErr=e.message; }
return out;
