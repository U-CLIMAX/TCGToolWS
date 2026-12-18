import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { startMockServers } from './local-oss-mock.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const exePath = path.join(
  rootDir,
  'src-tauri/target/debug',
  process.platform === 'win32' ? 'tcgtoolws.exe' : 'tcgtoolws'
)

const shouldBuild = process.argv.includes('--build')

const ensureDebugBinary = () => {
  if (!shouldBuild && fs.existsSync(exePath)) return

  console.log('[构建] 正在编译 Tauri 本地测试版客户端...')
  const res = spawnSync('npx', ['tauri', 'build', '--debug', '--no-bundle'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (res.error) {
    throw new Error(`无法执行 Tauri 构建命令: ${res.error.message}`)
  }
  if (res.status !== 0) {
    throw new Error(`Tauri 构建失败，退出码: ${res.status ?? 1}`)
  }
}

const main = async () => {
  ensureDebugBinary()

  const { dataOrigin, imgOrigin, close } = await startMockServers()
  console.log(`[客户端] 正在启动 ${exePath}`)

  const child = spawn(exePath, [], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      UCX_DATA_ORIGIN: dataOrigin,
      UCX_IMG_CN_ORIGIN: imgOrigin,
      UCX_IMG_GLOBAL_ORIGIN: imgOrigin,
    },
  })

  let shuttingDown = false
  const shutdown = async (exitCode = 0) => {
    if (shuttingDown) return
    shuttingDown = true
    if (!child.killed) {
      child.kill()
    }
    await close()
    console.log('[完成] 模拟 OSS 服务与客户端均已退出')
    process.exit(exitCode)
  }

  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))

  child.on('error', (err) => {
    console.error(`[错误] 客户端启动失败: ${err.message}`)
    shutdown(1)
  })

  child.on('exit', (code) => {
    console.log(`[客户端] 已关闭 (退出码 ${code ?? 0})`)
    shutdown(code ?? 0)
  })
}

main().catch((err) => {
  console.error(`[错误] ${err.message}`)
  process.exit(1)
})
