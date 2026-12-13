const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
try { out.all = await eda.pcb_Drc.getAllRuleConfigurations(); } catch(e){ out.allErr=e.message; }
try { out.setR = await eda.pcb_Drc.setAsDefaultRuleConfiguration('Photo2PCB_NoViaInPad'); } catch(e){ out.setErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),1000,r));
try { out.nowName = await eda.pcb_Drc.getCurrentRuleConfigurationName(); } catch(e){}
const cfg2 = await eda.pcb_Drc.getCurrentRuleConfiguration();
out.via2Smd = cfg2.config['Spacing']['Safe Spacing']['copperThickness1oz'].tables[1].content[5][1];
out.via2Th = cfg2.config['Spacing']['Safe Spacing']['copperThickness1oz'].tables[1].content[5][2];
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) { if (/Spacing/i.test(g.name)) { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name,e.obj1?.suffix,e.obj2?.suffix]); } }
return out;
