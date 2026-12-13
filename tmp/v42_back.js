const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),400,r));
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
const keys = new Set(['3620,-700,3620,-770','3620,-770,3470,-770']);
for (let i=0;i<3;i++){ const cur=await eda.pcb_PrimitiveLine.getAll();
  const k=(Array.isArray(cur)?cur:[]).filter(l=>keys.has(norm(l))).map(l=>l.getState_PrimitiveId());
  if(!k.length) break; await eda.pcb_PrimitiveLine.delete(k); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),400,r));
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),1200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d'+Math.random(),2200,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),1500,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const lines = await eda.pcb_PrimitiveLine.getAll();
const la=Array.isArray(lines)?lines:[];
out.tracks=la.length; out.gnd=la.filter(l=>(l.getState_Net?.()||'')==='GND').length;
try { await eda.pcb_Document.save(); } catch(e){}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('f'+Math.random(),2500,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
