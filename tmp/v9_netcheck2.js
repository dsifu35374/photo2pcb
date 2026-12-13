await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000});
let raw='';
try { raw=await eda.sch_Netlist.getNetlist('Protel2'); } catch(e){ return {error:e.message}; }
if(!raw) return {empty:true};
// Protel2 是文本格式，直接返回前部
const lines=raw.split(/\r?\n/);
const nets=lines.filter(l=>/^\(\s*NET/i.test(l.trim()) || /NET\s/i.test(l)).slice(0,40);
return {length:raw.length, firstLines:lines.slice(0,15), netLines:nets};
