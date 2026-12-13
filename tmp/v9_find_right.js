// B-2100S 系列排针：命名里 02P=2脚 03P=3脚 04P=4脚；按C号连号试探
const ids=['C124374','C124375','C124376','C124377','C124378','C124379','C124380','C124381',
           'C9111','C9112','C9113','C137755','C137754','C137753',
           'C14665','C14663','C25804'];
const out={};
for(const id of ids){
  try{const d=await eda.lib_Device.getByLcscIds(id);out[id]=d?{name:d.name,fp:d.footprintName}:null;}
  catch(e){out[id]='ERR';}
}
return out;
