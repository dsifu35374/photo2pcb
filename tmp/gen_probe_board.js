let ready=false;
for(let i=0;i<15 && !ready;i++){
  try{ ready=await eda.dmt_Project.waitForReady(); }catch(e){}
  if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+Math.random(),1000,r));
}
const out={ready};
const boards=await eda.dmt_Board.getAllBoardsInfo()||[];
out.boards=[];
for(const b of boards){
  let info=null;
  try{ info=await eda.dmt_Board.getBoardInfo(b.uuid); }catch(e){ info='err:'+e.message; }
  out.boards.push({name:b.name,uuid:b.uuid,info});
}
const schs=await eda.dmt_Schematic.getAllSchematicsInfo()||[];
out.schUuids=schs.map(s=>({name:s.name,uuid:s.uuid,parent:s.parentBoardName}));
return out;