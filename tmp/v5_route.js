const job = await eda.pcb_Document.startAutoRouting({
  cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45,
  optimization: EPCB_AutoRoutingOptimization.COMPLETION
});
return { jobId: job?.jobId };
