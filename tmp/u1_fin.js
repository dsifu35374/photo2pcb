const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
let st=null;
for (let i=0;i<25;i++){ st = await eda.pcb_Document.getAutoJobStatus('autoroute-16');
  if (st && (st.state==='completed'||st.state==='failed')) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+i+Math.random(),1000,r)); }
out.autoState = st?.state;
if (st?.state!=='completed') { out.p=st?.progress; return out; }
// 删长地线与右侧地线（交回覆铜）
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const kill = la.filter(l=>{
  if ((l.getState_Net?.()||'')!=='GND') return false;
  const len = Math.hypot(l.getState_EndX()-l.getState_StartX(), l.getState_EndY()-l.getState_StartY());
  if (len > 200) return true;
  return l.getState_StartX() >= 3400 && l.getState_EndX() >= 3400;
}).map(l=>l.getState_PrimitiveId());
if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
out.killedGnd = kill.length;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),600,r));
// 双面铺铜
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const pT = await eda.pcb_PrimitivePour.create('GND', 1, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'TOP_GND', 5, 10, false);
try { pT.setState_Net('GND'); pT.setState_PreserveSilos(false); await pT.done(); } catch(e){}
const pB = await eda.pcb_PrimitivePour.create('GND', 2, eda.pcb_MathPolygon.createPolygon(['R',2832,-42,1520,920,0,0]), 'solid', true, 'BOT_GND', 5, 10, false);
try { pB.setState_Net('GND'); pB.setState_PreserveSilos(false); await pB.done(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),1500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d'+Math.random(),2500,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('e'+Math.random(),2000,r));
// 丝印
try { const ss=await eda.pcb_PrimitiveString.getAll(); const sa=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(sa.length) await eda.pcb_PrimitiveString.delete(sa); } catch(e){}
for (const o of [{x:2840,y:-46,t:'Photo2PCB 555 ASTABLE',size:34},{x:2840,y:-108,t:'U1 R1 R2 R3 R4 R5 R6 C1 C2 C3 D1 D2 J1',size:16},{x:3492,y:-700,t:'1',size:22},{x:4216,y:-800,t:'K',size:16},{x:3466,y:-178,t:'K',size:16}]) {
  try { await eda.pcb_PrimitiveString.create(3,o.x,o.y,o.t,'default',o.size,0.16,1,0,false,0,false,false); } catch(e){}
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('f'+Math.random(),600,r));
const d = await eda.pcb_Drc.check(true,false,true);
const arr=Array.isArray(d)?d:[];
out.drc = arr.map(x=>({name:x.name,n:(x.list||[]).length}));
for (const g of arr) if (g.name==='Connection Error') for (const net of (g.list||[])) out['conn_'+net.name]=(net.list||[]).map(e=>e.obj1?.suffix);
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const fin = await eda.pcb_PrimitiveLine.getAll();
const fa = Array.isArray(fin)?fin:[];
out.tracks = {total:fa.length, top:fa.filter(l=>l.getState_Layer?.()===1).length, bot:fa.filter(l=>l.getState_Layer?.()===2).length};
out.gndSegs = fa.filter(l=>(l.getState_Net?.()||'')==='GND').length;
out.fills = (await eda.pcb_PrimitivePoured.getAll()||[]).length;
try { await eda.pcb_Document.save(); } catch(e){}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e){}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('g'+Math.random(),2500,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
