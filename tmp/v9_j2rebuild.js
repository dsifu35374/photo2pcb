const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// 删J2元件（连带线一起被清理）
try{ await eda.sch_SourcePrimitiveComponent.remove({...identity,primitiveId:'d1142bffa9229d91'}); }catch(e){}
// 重新放置 J2
const dev=await eda.lib_Device.getByLcscIds('C124375');
const r=await eda.sch_SourcePrimitiveComponent.add({
  ...identity,libraryUuid:dev.libraryUuid,name:dev.name,x:1100,y:700,designator:'J2'
});
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return {newPid:r.ok?r.value.primitiveId:r.error};
