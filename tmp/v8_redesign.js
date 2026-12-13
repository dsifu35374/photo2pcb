// 激活 PCB
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r => eda.sys_Timer.setTimeoutTimer('a-'+Math.random(), 400, r));

// 1. 清掉旧铜线/过孔/丝印
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids = Array.isArray(lines)?lines.map(l=>l.getState_PrimitiveId()):[];
const vids = Array.isArray(vias)?vias.map(v=>v.getState_PrimitiveId()):[];
if(lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if(vids.length) await eda.pcb_PrimitiveVia.delete(vids);
try {
  const strs = await eda.pcb_PrimitiveString.getAll();
  const sids = Array.isArray(strs)?strs.map(s=>s.getState_PrimitiveId()):[];
  if(sids.length) await eda.pcb_PrimitiveString.delete(sids);
} catch(e) {}

// 2. 专业分区布局：电源(左)→去耦→555(中)→定时网络(右)→输出(右缘)
// U1中心(3200,1050)，焊盘：1/2/3/4在下排y=900，5/6/7/8在上排y=1200
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for(const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()]=c;
const layout = {
  J1:{x:2250,y:1100},   // Type-C 电源入口，左缘
  C2:{x:2850,y:1050},   // 去耦电容：紧贴U1左侧 VCC(8)/GND(1)
  U1:{x:3200,y:1050},   // NE555 中央
  R1:{x:3650,y:1250},   // 定时电阻1，贴 U1 右上(6/7脚)
  R2:{x:3650,y:1050},   // 定时电阻2
  C1:{x:3650,y:850},    // 定时电容，贴 U1 右下(2/3脚)
  D1:{x:4100,y:1050}    // LED 输出，右缘透光
};
for(const [ref,pos] of Object.entries(layout)){
  if(byRef[ref]) await eda.pcb_PrimitiveComponent.modify(byRef[ref].getState_PrimitiveId(), {...pos, layer:1, rotation:0});
}

// 3. 重新布线
const job = await eda.pcb_Document.startAutoRouting({cornerStyle:EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization:EPCB_AutoRoutingOptimization.COMPLETION});
return { clearedLines:lids.length, clearedVias:vids.length, jobId:job?.jobId, layout:Object.keys(layout) };
