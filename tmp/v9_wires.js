const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const out=[];
async function wire(name,pts){
  const r=await eda.sch_SourcePrimitiveWire.add({...identity,line:pts,net:name});
  out.push({net:name,ok:r.ok,detail:r.ok?r.value?.net:r.error});
}
// ① 电源指示：VCC -> R3-1 -> R3-2 -> D2-1 -> D2-2 -> GND
await wire('VCC',   [[600,300],[680,300]]);
await wire('PWR_LED',[[720,300],[880,300]]);      // R3-2 到 D2-1
await wire('GND',   [[920,300],[1000,300]]);      // D2-2 到地
// ② 外接电位器：1脚VCC 2脚DIS(调速) 3脚GND
await wire('VCC',[[800,510],[880,510]]);
await wire('DIS', [[800,500],[880,500]]);
await wire('GND',[[800,490],[880,490]]);
// ③ 暂停跳线：1脚RESET 2脚GND
await wire('RESET',[[1000,705],[1080,705]]);
await wire('GND',  [[1000,695],[1080,695]]);
// ④ 测试座：VCC/GND/OUT/RESET
await wire('VCC',  [[800,715],[880,715]]);
await wire('GND',  [[800,705],[880,705]]);
await wire('OUT',  [[800,695],[880,695]]);
await wire('RESET',[[800,685],[880,685]]);
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return out;
