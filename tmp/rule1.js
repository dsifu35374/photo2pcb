const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
try { out.name = await eda.pcb_Drc.getCurrentRuleConfigurationName(); } catch(e){ out.nameErr=e.message; }
let cfg=null;
try { cfg = await eda.pcb_Drc.getCurrentRuleConfiguration(); } catch(e){ out.cfgErr=e.message; }
out.type = typeof cfg;
out.topKeys = cfg && typeof cfg==='object' ? Object.keys(cfg).slice(0,40) : null;
const s = JSON.stringify(cfg||{});
out.size = s.length;
// 提取与 via / pad / hole 相关的路径
const hits=[];
(function walk(o, path){
  if (!o || typeof o!=='object') return;
  for (const k of Object.keys(o)) {
    const p = path ? path+'.'+k : k;
    if (/via|pad|hole|component|keepout/i.test(k)) {
      const v = o[k];
      if (v===null || typeof v!=='object') hits.push(p+' = '+JSON.stringify(v));
      else hits.push(p+' = {...}');
    }
    if (hits.length>80) return;
    walk(o[k], p);
  }
})(cfg,'');
out.hits = hits.slice(0,80);
return out;
