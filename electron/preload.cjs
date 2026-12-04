const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('offerviaBridge', {
  encryptKey: (key) => ipcRenderer.invoke('offervia:encrypt-key', key),
  decryptKey: (key) => ipcRenderer.invoke('offervia:decrypt-key', key),
  request: (payload) => ipcRenderer.invoke('offervia:request', payload),
  setNativeTheme: (theme) => ipcRenderer.send('offervia:theme', theme),
  saveFile: (payload) => ipcRenderer.invoke('offervia:save-file', payload),
})
