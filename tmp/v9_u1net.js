const raw=await eda.pcb_Net.getNetlist();
const data=typeof raw==='string'?JSON.parse(raw):raw;
const out={};
for(const [id,c] of Object.entries(data.components||{})){
  if(c.props?.Designator==='U1'){
    for(const [pin,info] of Object.entries(c.pinInfoMap||{})) out[pin]=info.net||'(none)';
  }
}
return out;
