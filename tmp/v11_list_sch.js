const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// 找原理图里的元件：用 get 需要 primitiveId；先试 getSchematicComponentsInfo 或 getAll
const out = { identity, comps: [] };
const candidates = ['sch_SourcePrimitiveComponent'];
for (const name of candidates) {
  const cls = eda[name];
  if (!cls) continue;
  out.methods = Object.keys(cls);
}
try {
  const all = await eda.sch_SourcePrimitiveComponent.getAll?.(identity);
  out.allType = Array.isArray(all) ? 'array' : typeof all;
  out.all = JSON.stringify(all).slice(0, 300);
} catch(e) { out.getAllErr = e.message; }
return out;
