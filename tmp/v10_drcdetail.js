const d = await eda.pcb_Drc.check(true, false, true);
const arr = Array.isArray(d) ? d : [];
const flat = [];
function walk(node, path) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((n,i)=>walk(n, path+'['+i+']')); return; }
  if (node.errData || node.explanation) {
    flat.push({ path, name: node.name, errorType: node.errorType, objType: node.errorObjType, net: node.net,
      pos: node.errData?.position, obj1: node.obj1, human: node.explanation?.str });
  }
  if (node.list) walk(node.list, path + '/' + (node.name||''));
}
walk(arr, 'root');
return { count: flat.length, items: flat.slice(0,6) };
