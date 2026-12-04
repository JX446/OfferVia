const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, net, safeStorage } = require('electron')
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('node:url')

Menu.setApplicationMenu(null)
nativeTheme.themeSource = 'dark'

const REQUEST_TIMEOUT_MS = 120000
const isDev = process.argv.includes('--dev')
const entryFile = path.join(__dirname, '../dist/index.html')
const appUrl = isDev ? 'http://localhost:5173/' : pathToFileURL(entryFile).href

async function requireAppFrame(event) {
  const frame = event.senderFrame
  if (!frame || frame !== event.sender.mainFrame || frame.url !== appUrl) {
    throw new Error('Credential access is limited to the OfferVia app window.')
  }
  if (!await safeStorage.isAsyncEncryptionAvailable()) {
    throw new Error('Operating-system credential encryption is unavailable.')
  }
}

ipcMain.handle('offervia:encrypt-key', async (event, key) => {
  await requireAppFrame(event)
  const encrypted = await safeStorage.encryptStringAsync(key)
  return encrypted.toString('base64')
})

ipcMain.handle('offervia:decrypt-key', async (event, encryptedKey) => {
  await requireAppFrame(event)
  const encrypted = Buffer.from(encryptedKey, 'base64')
  const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(encrypted)
  return shouldReEncrypt ? (await safeStorage.decryptStringAsync(encrypted)).result : result
})

ipcMain.handle('offervia:request', async (_event, payload) => {
  const { url, method = 'GET', headers = {}, body } = payload ?? {}

  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    return { ok: false, status: 0, error: `无效的请求地址：${url}` }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const res = await net.fetch(url, {
      method,
      headers,
      body,
      signal: controller.signal,
    })
    const text = await res.text()
    return { ok: res.ok, status: res.status, body: text }
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, status: 0, error: `请求超时（${REQUEST_TIMEOUT_MS / 1000} 秒）` }
    }

    const raw = String(err?.message ?? err)
    const code = /(ERR_[A-Z_]+)/.exec(raw)?.[1] ?? err?.cause?.code ?? err?.code ?? ''

    const hints = {
      ERR_NAME_NOT_RESOLVED: '域名无法解析，请检查 Base URL 拼写或网络连接',
      ERR_CONNECTION_REFUSED: '连接被拒绝，请检查 Base URL 和端口',
      ERR_CONNECTION_TIMED_OUT: '连接超时，可能需要配置代理',
      ERR_TIMED_OUT: '连接超时，可能需要配置代理',
      ERR_INTERNET_DISCONNECTED: '本机网络未连接',
      ERR_PROXY_CONNECTION_FAILED: '代理连接失败，请检查系统代理设置',
      ERR_TUNNEL_CONNECTION_FAILED: '代理隧道建立失败，请检查系统代理设置',
      ERR_CERT_AUTHORITY_INVALID: 'TLS 证书不受信任',
      ERR_CERT_DATE_INVALID: 'TLS 证书已过期或未生效',
      ERR_SSL_PROTOCOL_ERROR: 'TLS 握手失败',
      ENOTFOUND: '域名无法解析，请检查 Base URL 拼写或网络连接',
      ECONNREFUSED: '连接被拒绝，请检查 Base URL 和端口',
      ETIMEDOUT: '连接超时，可能需要配置代理',
    }

    const hint = hints[code]
    return { ok: false, status: 0, error: hint ? `${hint}（${code}）` : raw }
  } finally {
    clearTimeout(timer)
  }
})

ipcMain.on('offervia:theme', (_event, theme) => {
  nativeTheme.themeSource = theme === 'light' ? 'light' : 'dark'
})

ipcMain.handle('offervia:save-file', async (_event, payload) => {
  const { defaultName = 'offervia-backup.json', content = '' } = payload ?? {}
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: '导出题库',
    defaultPath: defaultName,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (canceled || !filePath) return { ok: false, canceled: true }
  try {
    fs.writeFileSync(filePath, content, 'utf8')
    return { ok: true, path: filePath }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'OfferVia — 面试助手',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    backgroundColor: '#0a0c10',
    show: false,
  })

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== appUrl) event.preventDefault()
  })

  if (isDev) {
    win.loadURL(appUrl)
    win.webContents.openDevTools()
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return
      const inspect = input.key === 'F12'
        || (input.control && input.shift && input.key.toLowerCase() === 'i')
      if (inspect) {
        win.webContents.toggleDevTools()
        event.preventDefault()
      }
    })
  } else {
    win.loadFile(entryFile)
  }

  win.once('ready-to-show', () => win.show())
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
