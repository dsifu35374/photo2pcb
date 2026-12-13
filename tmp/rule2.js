const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const cfg = await eda.pcb_Drc.getCurrentRuleConfiguration();
const c = cfg?.config || cfg;
out.spacingKeys = Object.keys(c['Spacing']||{});
const sp = c['Spacing']||{};
out.spacingDetail = {};
for (const [k,v] of Object.entries(sp)) {
  const inner = v && typeof v==='object' ? Object.keys(v) : null;
  out.spacingDetail[k] = inner ? inner.slice(0,12) : String(v);
}
out.copperAnalysis = JSON.stringify(c['Copper Analysis']||{}).slice(0,800);
out.drill = JSON.stringify(c['Drill Hole Analysis']||{}).slice(0,600);
return out;
