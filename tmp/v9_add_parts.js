const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// 新增元件：电源指示LED、限流电阻、电位器、4P测试座、2P跳线座
const newParts=[
  { ref:'D2', c:'C72043',  x:900,  y:300 },   // 电源指示LED
  { ref:'R3', c:'C14665',  x:700,  y:300 },   // 100Ω限流
  { ref:'RV1',c:'C9111',   x:900,  y:500 },   // 1k电位器(调速)
  { ref:'H1', c:'C124378', x:900,  y:700 },   // 4P测试座
  { ref:'J2', c:'C124377', x:1100, y:700 }    // 2P跳线(暂停)
];
const results=[];
for(const p of newParts){
  const dev=await eda.lib_Device.getByLcscIds(p.c);
  if(!dev){results.push({ref:p.ref,error:'C号无器件'});continue;}
  const r=await eda.sch_SourcePrimitiveComponent.add({
    ...identity, libraryUuid:dev.libraryUuid, name:dev.name, x:p.x, y:p.y, designator:p.ref
  });
  results.push({ref:p.ref,c:p.c,name:dev.name,ok:r.ok,pid:r.ok?r.value.primitiveId:r.error});
}
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return results;
