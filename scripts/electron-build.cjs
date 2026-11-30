const { execSync, spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const pkgPath = path.join(__dirname, '..', 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const original = pkg.version

// 从最近的 git tag 读版本号，使本地构建与 CI 发版保持一致。
function tagVersion() {
  try {
    const tag = execSync('git describe --tags --abbrev=0', { encoding: 'utf8' }).trim()
    const m = /^v(\d+\.\d+\.\d+)/.exec(tag)
    return m ? m[1] : null
  } catch {
    return null
  }
}

// 默认走国内镜像，避免下载 Electron/NSIS 资源时超时。
const env = {
  ...process.env,
  ELECTRON_MIRROR: process.env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/',
  ELECTRON_BUILDER_BINARIES_MIRROR:
    process.env.ELECTRON_BUILDER_BINARIES_MIRROR || 'https://npmmirror.com/mirrors/electron-builder-binaries/',
}

function run(cmd, args) {
  return spawnSync(cmd, args, { stdio: 'inherit', shell: true, env }).status === 0
}

const version = tagVersion()
if (version && version !== original) {
  pkg.version = version
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
  console.log(`[electron-build] 临时同步版本: ${original} -> ${version}`)
} else {
  console.log(`[electron-build] 构建版本: ${version ?? original}`)
}

try {
  if (!run('npm', ['run', 'build'])) process.exit(1)
  if (!run(npx, ['electron-builder', '--win'])) process.exit(1)
} finally {
  if (version && version !== original) {
    pkg.version = original
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
    console.log(`[electron-build] 已恢复 package.json 版本: ${original}`)
  }
}
