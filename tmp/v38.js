const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),500,r));
// 删孤立 GND 过孔
try { await eda.pcb_PrimitiveVia.delete(['38c57c733b5abaa3']); out.viaDel='ok'; } catch(e){ out.viaDel=e.message; }
const norm = l => [Math.round(l.getState_StartX()),Math.round(l.getState_StartY()),Math.round(l.getState_EndX()),Math.round(l.getState_EndY())].join(',');
async function purge(keys){ const s=new Set(keys);
  for(let i=0;i<3;i++){ const cur=await eda.pcb_PrimitiveLine.getAll();
    const k=(Array.isArray(cur)?cur:[]).filter(l=>s.has(norm(l))).map(l=>l.getState_PrimitiveId());
    if(!k.length) break; await eda.pcb_PrimitiveLine.delete(k); } }
// 去掉绕行段，A1B12 直接 45° 接外壳脚 pad4
await purge(['2898,-713,2898,-676','2898,-676,2870,-676','2870,-676,2854,-692','2854,-954,2832,-954','2854,-954,2854,-692']);
await eda.pcb_PrimitiveLine.create('GND',1, 2898,-713, 2854,-757, 12);
await eda.pcb_PrimitiveLine.create('GND',1, 2854,-743, 2854,-954, 12);
await eda.pcb_PrimitiveLine.create('GND',1, 2854,-954, 2905,-954, 12);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),600,r));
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
const arr = Array.isArray(d)?d:[];
out.drcTop = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.total = la.length; out.gnd = la.filter(l=>(l.getState_Net?.()||'')==='GND').length;
try { await eda.pcb_Document.save(); } catch(e){}
return out;
