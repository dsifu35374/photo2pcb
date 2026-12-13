const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const wires=await eda.sch_SourcePrimitiveWire.get(identity);
const arr=Array.isArray(wires)?wires:(wires?.ok?wires.value:[]);
const nets={};
for(const w of (Array.isArray(arr)?arr:[])){
  const n=w.net||w.properties?.Net||'(none)';
  nets[n]=(nets[n]||0)+1;
}
return {netNames:nets,totalWires:Array.isArray(arr)?arr.length:-1};
