const out={};
const docs = await eda.dmt_EditorControl.getAllDocuments?.();
out.docs = docs;
return out;
