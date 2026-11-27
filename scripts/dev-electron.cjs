const { spawn } = require('child_process')
const http = require('http')

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const DEV_URL = 'http://localhost:5173'

const vite = spawn(npx, ['vite', '--port', '5173', '--strictPort'], { stdio: 'inherit', shell: true })

function waitForServer(url, onReady) {
  const attempt = () => {
    const req = http.get(url, (res) => {
      res.resume()
      onReady()
    })
    req.on('error', () => setTimeout(attempt, 300))
    req.setTimeout(1500, () => req.destroy())
  }
  attempt()
}

waitForServer(DEV_URL, () => {
  const electron = spawn(npx, ['electron', '.', '--dev'], { stdio: 'inherit', shell: true })
  electron.on('exit', (code) => {
    vite.kill()
    process.exit(code ?? 0)
  })
})

process.on('SIGINT', () => {
  vite.kill()
  process.exit(0)
})
