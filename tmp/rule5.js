const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const cfg = await eda.pcb_Drc.getCurrentRuleConfiguration();
const t = cfg.config['Spacing']['Safe Spacing']['copperThickness1oz'].tables[1].content;
t[5][1] = 0.25; t[5][2] = 0.25;
out.sig = {};
for (const m of ['saveRuleConfiguration','overwriteCurrentRuleConfiguration']) out.sig[m] = String(eda.pcb_Drc[m]).slice(0,180);
const tries = [
  ['overwrite', async()=>await eda.pcb_Drc.overwriteCurrentRuleConfiguration(cfg)],
  ['save2', async()=>await eda.pcb_Drc.saveRuleConfiguration(cfg.name, cfg)],
  ['save3', async()=>await eda.pcb_Drc.saveRuleConfiguration(cfg.config)]
];
for (const [k,f] of tries) {
  try { const r = await f(); out[k] = JSON.stringify(r).slice(0,150); }
  catch(e){ out[k] = 'ERR '+e.message.slice(0,120); }
}
// 复核：重新读当前配置里的值
const cfg2 = await eda.pcb_Drc.getCurrentRuleConfiguration();
out.nowVia2Smd = cfg2.config['Spacing']['Safe Spacing']['copperThickness1oz'].tables[1].content[5][1];
out.nameNow = cfg2.name;
return out;
