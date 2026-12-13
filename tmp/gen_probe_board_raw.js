let ready=false;
for(let i=0;i<20 && !ready;i++){
  try{ ready=await eda.dmt_Project.waitForReady(); }catch(e){}
  if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+Math.random(),1000,r));
}
const out={ready};
const boards=await eda.dmt_Board.getAllBoardsInfo()||[];
out.boardRaw=boards.map(b=>JSON.parse(JSON.stringify(b)));
return out;