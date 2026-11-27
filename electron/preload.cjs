const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('offerviaBridge', {
  request: (payload) => ipcRenderer.invoke('offervia:request', payload),
  setNativeTheme: (theme) => ipcRenderer.send('offervia:theme', theme),
  saveFile: (payload) => ipcRenderer.invoke('offervia:save-file', payload),
})
