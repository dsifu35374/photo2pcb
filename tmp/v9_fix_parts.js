const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// 删掉选错的两个
const bad={RV1:'cb59e7610dae568e', J2:'f25dd620d0dd34f9'};
for(const [ref,pid] of Object.entries(bad)){
  try{ await eda.sch_SourcePrimitiveComponent.remove({...identity,primitiveId:pid}); }catch(e){}
}
// 加对的：3P外接电位器接口、2P暂停跳线
const newParts=[
  { ref:'RV1', c:'C124376', x:900, y:500 },   // 3P 排针：外接电位器
  { ref:'J2',  c:'C124375', x:1100, y:700 }   // 2P 排针：暂停跳线
];
const results=[];
for(const p of newParts){
  const dev=await eda.lib_Device.getByLcscIds(p.c);
  const r=await eda.sch_SourcePrimitiveComponent.add({
    ...identity, libraryUuid:dev.libraryUuid, name:dev.name, x:p.x, y:p.y, designator:p.ref
  });
  results.push({ref:p.ref,c:p.c,name:dev.name,ok:r.ok,pid:r.ok?r.value.primitiveId:r.error});
}
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return results;
