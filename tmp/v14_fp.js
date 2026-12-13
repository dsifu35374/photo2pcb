const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
out.silkMods = Object.keys(eda).filter(k=>/Silk|Footprint|Lib/i.test(k));
try { const fp = await eda.lib_Footprint.getByUuid?.({libraryUuid:'ea59e19ee30c09cf0b545dec51a80a35000eb5873e2682827e4ee13e3c930548', uuid:'d9ae27a064664f0f'}); out.fp = fp? Object.keys(fp): 'null'; } catch(e){ out.fpErr=e.message; }
// 丝印图元
for (const n of ['pcb_PrimitiveSilkscreenLine','pcb_PrimitiveSilkLine','pcb_PrimitiveLine']) {
  try { const g = eda[n]; if(g && g.getAll){ const a = await g.getAll(); out[n+'Count']=Array.isArray(a)?a.length:'notArray'; } } catch(e){ out[n+'Err']=e.message; }
}
return out;
