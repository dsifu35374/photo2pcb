let ready=false;
for(let i=0;i<20 && !ready;i++){
  try{ ready=await eda.dmt_Project.waitForReady(); }catch(e){}
  if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+Math.random(),1000,r));
}
const out={ready};
const schs=await eda.dmt_Schematic.getAllSchematicsInfo()||[];
out.schs=schs.map(s=>({name:s.name,uuid:s.uuid,parent:s.parentBoardName,pages:(s.page||[]).map(p=>p.name)}));
const boards=await eda.dmt_Board.getAllBoardsInfo()||[];
out.boards=boards.map(b=>({name:b.name,uuid:b.uuid,keys:Object.keys(b)}));
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo()||[];
out.pcbs=pcbs.map(p=>({name:p.name,uuid:p.uuid,parent:p.parentBoardName}));
return out;