// 激活PCB并同步变更
const pcbs=await eda.dmt_Pcb.getAllPcbsInfo();
const tabId=await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if(tabId){await eda.dmt_EditorControl.waitForDocumentReady(tabId);await eda.dmt_EditorControl.activateDocument(tabId);}
const ok=await eda.pcb_Document.importChanges(undefined,true);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('s-'+Math.random(),2000,r));
const ids=await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps=await eda.pcb_PrimitiveComponent.get(ids||[]);
const refs=(Array.isArray(comps)?comps:[]).map(c=>c.getState_Designator()).sort();
// 检查新增元件是否带网络
const raw=await eda.pcb_Net.getNetlist();
const data=typeof raw==='string'?JSON.parse(raw):raw;
const netsByRef={};
for(const [id,c] of Object.entries(data.components||{})){
  const ref=c.props?.Designator;
  const nets=new Set();
  for(const p of Object.values(c.pinInfoMap||{})) if(p.net) nets.add(p.net);
  netsByRef[ref]=[...nets];
}
return {importOk:ok,componentCount:refs.length,refs,newNets:{D2:netsByRef.D2,R3:netsByRef.R3,RV1:netsByRef.RV1,H1:netsByRef.H1,J2:netsByRef.J2}};
