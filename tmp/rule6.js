const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const cfg = await eda.pcb_Drc.getCurrentRuleConfiguration();
const t = cfg.config['Spacing']['Safe Spacing']['copperThickness1oz'].tables[1].content;
t[5][1] = 0.25; t[5][2] = 0.25;
for (const [k,f] of [
  ['ow_1', async()=>await eda.pcb_Drc.overwriteCurrentRuleConfiguration(cfg.config)],
  ['save_1', async()=>await eda.pcb_Drc.saveRuleConfiguration(cfg.config, 'Photo2PCB_NoViaInPad', true)]
]) {
  try { const r = await f(); out[k]=JSON.stringify(r).slice(0,120); } catch(e){ out[k]='ERR '+e.message.slice(0,120); }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),800,r));
const cfg2 = await eda.pcb_Drc.getCurrentRuleConfiguration();
out.nowVia2Smd = cfg2.config['Spacing']['Safe Spacing']['copperThickness1oz'].tables[1].content[5][1];
out.nameNow = cfg2.name;
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) { if (/Spacing|Clearance/i.test(g.name)) { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name,e.obj1?.suffix,e.obj2?.suffix]); } }
return out;
