let ready=false;
for(let i=0;i<15 && !ready;i++){ try{ ready=await eda.dmt_Project.waitForReady(); }catch(e){} if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),1000,r)); }
const out={};
try{ const rc=await eda.pcb_Drc.getCurrentRuleConfiguration(); out.type=typeof rc; out.sample=JSON.stringify(rc).slice(0,1200); }catch(e){ out.err=e.message; }
return out;