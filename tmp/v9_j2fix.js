const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// 直接在 J2-1 引脚点画一小段 RESET 线，覆盖原GND线端点
const r=await eda.sch_SourcePrimitiveWire.add({...identity,line:[[1080,705],[1120,705]],net:'RESET'});
// 在 RESET 线端点贴 VCC 上拉标签（表示默认接VCC，跳线短接到GND时暂停）
const l=await eda.sch_SourcePrimitiveAttribute.addNetLabel({...identity,net:'RESET',x:1100,y:705});
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return {wire:r.ok,label:l.ok};
