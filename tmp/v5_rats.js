const r = await eda.pcb_Document.getRatlines();
// 探测结构
const keys = r ? Object.keys(r) : [];
let count = -1;
if (Array.isArray(r)) count = r.length;
else if (r && Array.isArray(r.ratlines)) count = r.ratlines.length;
else if (r && Array.isArray(r.lines)) count = r.lines.length;
else if (r && typeof r.count === 'number') count = r.count;
return { type: typeof r, isArray: Array.isArray(r), keys, count, sample: JSON.stringify(r).slice(0, 500) };
