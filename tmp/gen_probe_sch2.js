let ready=false;
for(let i=0;i<15 && !ready;i++){
  try{ ready=await eda.dmt_Project.waitForReady(); }catch(e){}
  if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+Math.random(),1000,r));
}
const out={ready};
const schs=await eda.dmt_Schematic.getAllSchematicsInfo()||[];
out.schematics=schs.map(s=>({name:s.name,pages:(s.page||[]).map(p=>p.name)}));
const pages=await eda.dmt_Schematic.getAllSchematicPagesInfo()||[];
out.pages=[];
for(const p of pages){
  const rec={name:p.name,uuid:p.uuid,comps:null,wires:null};
  try{
    const tab=await eda.dmt_EditorControl.openDocument(p.uuid);
    try{ await eda.dmt_EditorControl.waitForDocumentReady(tab,30000); }catch(e){}
    const comps=await eda.sch_PrimitiveComponent.getAll();
    rec.comps=Array.isArray(comps)?comps.length:'notArray';
    try{ const ws=await eda.sch_PrimitiveWire.getAll(); rec.wires=Array.isArray(ws)?ws.length:'notArray'; }catch(e){ rec.wires='err:'+e.message; }
  }catch(e){ rec.comps='err:'+e.message; }
  out.pages.push(rec);
}
const boards=await eda.dmt_Board.getAllBoardsInfo()||[];
out.boards=boards.map(b=>({name:b.name,uuid:b.uuid}));
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo()||[];
out.pcbs=pcbs.map(p=>({name:p.name,uuid:p.uuid}));
return out;