const out = {};
const s = await eda.pcb_Document.getAutoJobStatus('autoroute-3');
out.layoutState = s.state;
if (s.state !== 'completed') { out.p = s.progress; return out; }
// 布局后启动布线
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.routeJob = job?.jobId;
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
out.comps = (Array.isArray(comps)?comps:[]).map(c=>({r:c.getState_Designator(), x:Math.round(c.getState_X()), y:Math.round(c.getState_Y())}));
return out;
