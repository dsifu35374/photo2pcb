const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const schs=await eda.dmt_Schematic.getAllSchematicsInfo();
out.sch = schs.map(s=>({name:s.name, pages:(s.page||[]).map(p=>p.name)}));
const sch=schs[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
out.identity=identity;
try { const all = await eda.sch_SourcePrimitiveComponent.getAll(identity); out.count = Array.isArray(all)?all.length:'null'; out.sample = (Array.isArray(all)?all:[]).slice(0,2).map(c=>String(c).slice(0,80)); } catch(e){ out.err1=e.message; }
try { const all2 = await eda.sch_SourcePrimitiveComponent.getAll(); out.count2 = Array.isArray(all2)?all2.length:'null'; } catch(e){ out.err2=e.message; }
return out;
