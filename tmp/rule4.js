const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const cfg = await eda.pcb_Drc.getCurrentRuleConfiguration();
const t = cfg.config['Spacing']['Safe Spacing']['copperThickness1oz'].tables[1].content;
out.before = { via2Smd: t[5][1], via2Th: t[5][2], via2Track: t[5][0] };
// Via 排(索引5) 与 SMD Pad(1)/TH Pad(2) 间距加严到 0.25mm，杜绝 via-in-pad
t[5][1] = 0.25;
t[5][2] = 0.25;
cfg.name = 'Photo2PCB_NoViaInPad';
let saved=null;
try { saved = await eda.pcb_Drc.saveRuleConfiguration(cfg); out.save = 'ok ' + JSON.stringify(saved).slice(0,120); }
catch(e){ out.saveErr = e.message; }
try { out.after = (await eda.pcb_Drc.getCurrentRuleConfigurationName()); } catch(e){}
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
return out;
