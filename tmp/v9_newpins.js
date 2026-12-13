const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const ids={D2:'563a12e1bac4cf3c',R3:'38ab263e2e669c62',H1:'fcfc4303712f937a',RV1:'8f672eaa4af8c47a',J2:'d1142bffa9229d91'};
const out=[];
for(const [ref,pid] of Object.entries(ids)){
  const g=await eda.sch_SourcePin.getGeometry({...identity,primitiveId:pid});
  out.push({ref,pins:(g.ok?g.value:[]).map(p=>({n:p.pinNumber,x:Math.round(p.x),y:Math.round(p.y),side:p.side}))});
}
return out;
