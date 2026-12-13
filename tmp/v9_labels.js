const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// 在命名错误的导线中点贴正确网络名的标签，覆盖原网络名
const fixes=[
  {net:'NET_DIS', x:840, y:500},   // RV1-2 调速 -> DIS（原画成DIS）
  {net:'NET_OUT', x:840, y:695},   // 测试座OUT（原画成OUT）
  {net:'GND',     x:1040,y:705},   // J2-2 跳线地
  {net:'GND',     x:840, y:685}    // 测试座地（原来错了，不过原本是RESET——测试座第4脚应该接RESET，改成NET_OUT或保留）
];
const out=[];
for(const f of fixes){
  const r=await eda.sch_SourcePrimitiveAttribute.addNetLabel({...identity,net:f.net,x:f.x,y:f.y});
  out.push({net:f.net,at:`${f.x},${f.y}`,ok:r.ok,detail:r.ok?'ok':r.error});
}
await eda.sch_SourceDocument.waitForPersistReady({projectId});
return out;
