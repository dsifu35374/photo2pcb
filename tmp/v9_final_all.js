// 激活PCB
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo();
const tabId=await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if(tabId){await eda.dmt_EditorControl.waitForDocumentReady(tabId);await eda.dmt_EditorControl.activateDocument(tabId);}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),400,r));
const out={};
// 1. 清旧线/过孔/覆铜/丝印
const lines=await eda.pcb_PrimitiveLine.getAll();
const vias=await eda.pcb_PrimitiveVia.getAll();
const lids=Array.isArray(lines)?lines.map(l=>l.getState_PrimitiveId()):[];
const vids=Array.isArray(vias)?vias.map(v=>v.getState_PrimitiveId()):[];
if(lids.length)await eda.pcb_PrimitiveLine.delete(lids);
if(vids.length)await eda.pcb_PrimitiveVia.delete(vids);
try{const ps=await eda.pcb_PrimitivePour.getAll();const ids=Array.isArray(ps)?ps.map(p=>p.getState_PrimitiveId()):[];if(ids.length)await eda.pcb_PrimitivePour.delete(ids);}catch(e){}
try{const ss=await eda.pcb_PrimitiveString.getAll();const ids=Array.isArray(ss)?ss.map(s=>s.getState_PrimitiveId()):[];if(ids.length)await eda.pcb_PrimitiveString.delete(ids);}catch(e){}
out.cleared={lines:lids.length,vias:vids.length};

// 2. 12元件紧凑布局（板框2000-4500 x, 200-2000 y）
const ids=await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps=await eda.pcb_PrimitiveComponent.get(ids||[]);
const byRef={};
for(const c of (Array.isArray(comps)?comps:[]))byRef[c.getState_Designator()]=c;
const layout={
  J1:{x:2180,y:1100},   // Type-C 左缘
  C2:{x:2650,y:900},    // 去耦
  U1:{x:3100,y:1050},   // 555 中央
  R1:{x:3550,y:800}, R2:{x:3550,y:1000}, C1:{x:3550,y:1200}, // 定时网络
  D1:{x:4000,y:1050},   // 呼吸LED 右缘
  D2:{x:2650,y:600}, R3:{x:2400,y:600},  // 电源指示
  RV1:{x:2800,y:1500},  // 外接电位器座
  H1:{x:3600,y:1550},   // 测试座
  J2:{x:4100,y:1500}    // 暂停跳线座
};
for(const [ref,pos] of Object.entries(layout)){if(byRef[ref])await eda.pcb_PrimitiveComponent.modify(byRef[ref].getState_PrimitiveId(),{...pos,layer:1,rotation:0});}
out.placed=Object.keys(layout).filter(k=>byRef[k]).length;

// 3. 布线
const job=await eda.pcb_Document.startAutoRouting({cornerStyle:EPCB_AutoRoutingCornerStyle.DEGREE_45,optimization:EPCB_AutoRoutingOptimization.COMPLETION});
out.jobId=job?.jobId;
return out;
