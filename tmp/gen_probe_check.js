let ready=false;
for(let i=0;i<15 && !ready;i++){ try{ ready=await eda.dmt_Project.waitForReady(); }catch(e){} if(!ready) await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),1000,r)); }
const out={};
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
try{ const c=await eda.pcb_Drc.check(true,false,true); out.checkRaw=JSON.parse(JSON.stringify(c)); }catch(e){ out.checkErr=e.message; }
try{ out.ruleName=await eda.pcb_Drc.getCurrentRuleConfigurationName(); }catch(e){ out.ruleNameErr=e.message; }
try{ const rc=await eda.pcb_Drc.getCurrentRuleConfiguration(); out.ruleKeys=Array.isArray(rc)?rc.map(r=>({k:Object.keys(r).slice(0,10)})):Object.keys(rc||{}); }catch(e){ out.ruleErr=e.message; }
return out;