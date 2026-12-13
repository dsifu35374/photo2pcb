const out={};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const pid='38ab263e2e669c62';
const tries = [
  ['A', {...identity, primitiveId:pid, key:'SupplierId', value:'C21190'}],
  ['B', {...identity, primitiveId:pid, name:'SupplierId', value:'C21190'}],
  ['C', {...identity, primitiveId:pid, attributeName:'SupplierId', attributeValue:'C21190'}],
  ['D', {...identity, primitiveId:pid, properties:{SupplierId:'C21190'}}]
];
for (const [k,p] of tries) {
  try { const r = await eda.sch_SourcePrimitiveComponent.updateAttribute(p); out[k] = JSON.stringify(r).slice(0,200); }
  catch(e){ out[k] = 'ERR '+e.message.slice(0,160); }
}
return out;
