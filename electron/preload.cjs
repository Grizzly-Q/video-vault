const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('vault', {
  list:()=>ipcRenderer.invoke('vault:list'),
  download:(input)=>ipcRenderer.invoke('vault:download',input),
  copyFolder:()=>ipcRenderer.invoke('vault:copyFolder'),
  open:(id)=>ipcRenderer.invoke('vault:open',id),
  locate:(id)=>ipcRenderer.invoke('vault:locate',id),
  source:(id)=>ipcRenderer.invoke('vault:source',id)
});
