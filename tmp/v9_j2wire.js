const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const pid='1b5322117b483699';
const g=await eda.sch_SourcePin.getGeometry({...identity,primitiveId:pid});
const pins=(g.ok?g.value:[]).map(p=>({n:p.pinNumber,x:Math.round(p.x),y:Math.round(p.y)}));
// J2-1 接 RESET，J2-2 接 GND（跳线帽短接=RESET接地=暂停）
const out=[];
if(pins[0]){const r=await eda.sch_SourcePrimitiveWire.add({...identity,line:[[pins[0].x-60,pins[0].y],[pins[0].x,pins[0].y]],net:'RESET'});out.push({pin:'J2-1',net:'RESET',ok:r.ok});}
if(pins[1]){const r=await eda.sch_SourcePrimitiveWire.add({...identity,line:[[pins[1].x-60,pins[1].y],[pins[1].x,pins[1].y]],net:'GND'});out.push({pin:'J2-2',net:'GND',ok:r.ok});}
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return {pins,out};
