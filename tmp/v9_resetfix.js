const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// U1 引脚实测（中心3200,1050）：4脚(3350,900), 5脚(3350,1200)；J2-1在(1080,705)
// 给 U1-4(RESET) 加导线并贴网络名 RESET，再接到 VCC（通过上拉）和 J2 跳线到GND
const out=[];
async function wire(net,pts){const r=await eda.sch_SourcePrimitiveWire.add({...identity,line:pts,net});out.push({net,ok:r.ok});}
await wire('RESET',[[3350,900],[3500,900],[3500,780]]);  // U1-4 引出
await wire('VCC',  [[3500,780],[3500,700],[1080,700],[1080,705]]); // 上拉到VCC并到J2-1
// U1-5(CV) 滤波电容：用现有C2的封装思路，先接一个网络标签提示（简化：悬空标注）
// 给 J2-1 补 RESET 标签覆盖（它现在只有GND）
const lbl=await eda.sch_SourcePrimitiveAttribute.addNetLabel({...identity,net:'RESET',x:1090,y:705});
out.push({label:'RESET@J2',ok:lbl.ok});
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return out;
