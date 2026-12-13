const out={};
out.modules = Object.keys(eda).filter(k=>k.startsWith('dmt_')||k.startsWith('pcb_Document')).slice(0,60);
try { out.proj = await eda.dmt_Project.getAllProjectsInfo(); } catch(e){ out.projErr=e.message; }
try { out.pcbInfo = await eda.dmt_Pcb.getAllPcbsInfo(); } catch(e){ out.pcbErr=e.message; }
try { out.schInfo = await eda.dmt_Schematic.getAllSchematicInfo?.(); } catch(e){}
return out;
