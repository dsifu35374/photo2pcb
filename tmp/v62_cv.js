const out={log:[]};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
let n=0;
const keys=new Set(['3695,-511,3695,-607','3695,-607,3620,-682','3620,-682,3620,-769']);
for (let i=0;i<4;i++){ const cur=await eda.pcb_PrimitiveLine.getAll();
  const hit=(Array.isArray(cur)?cur:[]).filter(l=>{const k=norm(l);const r=k.split(',').map(Number);return keys.has(k)||keys.has([r[2],r[3],r[0],r[1]].join(','));}).map(l=>l.getState_PrimitiveId());
  if(!hit.length) break; await eda.pcb_PrimitiveLine.delete(hit); n+=hit.length; }
out.log.push('删 CV 旧段 '+n);
await eda.pcb_PrimitiveLine.create('CV', 1, 3695, -511, 3695, -590, 10);
await eda.pcb_PrimitiveLine.create('CV', 1, 3695, -590, 3620, -665, 10);
await eda.pcb_PrimitiveLine.create('CV', 1, 3620, -665, 3620, -769, 10);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),700,r));

const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const pT = await eda.pcb_PrimitivePour.create('GND',1,eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]),'solid',true,'TOP_GND',5,10,false);
try{ pT.setState_Net('GND'); pT.setState_PreserveSilos(false); await pT.done(); }catch(e){}
const pB = await eda.pcb_PrimitivePour.create('GND',2,eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]),'solid',true,'BOT_GND',5,10,false);
try{ pB.setState_Net('GND'); pB.setState_PreserveSilos(false); await pB.done(); }catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),1600,r));
try{ await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); }catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d'+Math.random(),2600,r));
try{ await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); }catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),2000,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
for (const g of arr) if (/Spacing|Clearance/i.test(g.name)) { out.clr=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clr.push([c.name,e.obj1?.suffix,e.obj2?.suffix]); }
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
const vias=(await eda.pcb_PrimitiveVia.getAll()||[]);
out.vias=vias.map(v=>[Math.round(v.getState_X()),Math.round(v.getState_Y()),v.getState_Net?.()]);
out.fills=(await eda.pcb_PrimitivePoured.getAll()||[]).length;
try{ await eda.pcb_Document.save(); }catch(e){}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('f'+Math.random(),2400,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img){ const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for(let i=0;i<bytes.length;i+=CH) bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+CH)); out.png=btoa(bin); }
return out;
