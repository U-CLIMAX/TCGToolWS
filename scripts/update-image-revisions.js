import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const DEFAULT_SOURCE = process.env.WS_IMAGE_DATA_DIR || 'E:/CF_R2/ws-image-data'
const REVISIONS_FILE = path.join(rootDir, 'data/image-revisions.json')

const parseArgs = () => {
  const args = process.argv.slice(2)
  let source = DEFAULT_SOURCE
  let since = ''

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--source' && args[i + 1]) {
      source = args[++i]
    } else if (arg.startsWith('--source=')) {
      source = arg.slice('--source='.length)
    } else if (arg === '--since' && args[i + 1]) {
      since = args[++i]
    } else if (arg.startsWith('--since=')) {
      since = arg.slice('--since='.length)
    }
  }

  return { source: path.resolve(source), since }
}

const runGit = (cwd, args) =>
  execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd,
    encoding: 'utf-8',
    maxBuffer: 32 * 1024 * 1024,
  })

const hashFileShort = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 6)

const loadState = () => {
  try {
    const raw = JSON.parse(fs.readFileSync(REVISIONS_FILE, 'utf-8'))
    if (raw && typeof raw === 'object' && typeof raw.revisions === 'object') {
      return {
        baseCommit: typeof raw.baseCommit === 'string' ? raw.baseCommit : '',
        revisions: { ...raw.revisions },
      }
    }
  } catch {
    // Initialize fresh state
  }
  return { baseCommit: '', revisions: {} }
}

const saveState = (baseCommit, revisions) => {
  const sortedRevisions = Object.fromEntries(
    Object.entries(revisions).sort(([a], [b]) => a.localeCompare(b))
  )
  const payload = {
    baseCommit,
    revisions: sortedRevisions,
  }
  fs.mkdirSync(path.dirname(REVISIONS_FILE), { recursive: true })
  fs.writeFileSync(REVISIONS_FILE, `${JSON.stringify(payload, null, 2)}\n`)
}

const collectModifiedWebps = (repoRoot, relImageDir, diffArgs) => {
  const pathSpec = relImageDir ? ['--', relImageDir] : []
  const output = runGit(repoRoot, [
    'diff',
    '-z',
    '--name-only',
    '--diff-filter=M',
    ...diffArgs,
    ...pathSpec,
  ])
  if (!output) return []
  return output.split('\0').filter((p) => p && p.toLowerCase().endsWith('.webp'))
}

const run = () => {
  const { source, since } = parseArgs()

  if (!fs.existsSync(source)) {
    console.error(`[错误] 找不到卡图目录: ${source}`)
    process.exit(1)
  }

  let repoRoot
  try {
    repoRoot = path.resolve(runGit(source, ['rev-parse', '--show-toplevel']).trim())
  } catch {
    console.error(`[错误] ${source} 不是有效的 Git 仓库，无法通过 Git 追踪修图记录`)
    process.exit(1)
  }

  const headCommit = runGit(repoRoot, ['rev-parse', 'HEAD']).trim()
  const relImageDir = path.relative(repoRoot, source).replace(/\\/g, '/')
  const relPrefix = relImageDir ? `${relImageDir}/` : ''

  const state = loadState()
  const baseCommit = since || state.baseCommit

  // First-time baseline initialization: record current HEAD directly without scanning files
  if (!baseCommit) {
    saveState(headCommit, state.revisions)
    console.log(`[完成] 已绑定卡图仓库基线提交: ${headCommit.slice(0, 9)}`)
    return
  }

  // Verify baseCommit exists in local git history (guard against shallow clones)
  try {
    runGit(repoRoot, ['cat-file', '-e', `${baseCommit}^{commit}`])
  } catch {
    console.error(
      `[错误] 本地 Git 历史中找不到基线提交 ${baseCommit}，请先在 ${repoRoot} 执行 git fetch --unshallow 或通过 --since 指定起始提交`
    )
    process.exit(1)
  }

  const modifiedPaths = new Set()
  if (baseCommit !== headCommit) {
    for (const p of collectModifiedWebps(repoRoot, relImageDir, [`${baseCommit}..${headCommit}`])) {
      modifiedPaths.add(p)
    }
  }
  // Also include staged / unstaged modified .webp files (works before or after sync_images.ps1 commit)
  for (const p of collectModifiedWebps(repoRoot, relImageDir, ['HEAD'])) {
    modifiedPaths.add(p)
  }

  const updatedEntries = []
  for (const repoRelPath of modifiedPaths) {
    const normalized = repoRelPath.replace(/\\/g, '/')
    if (relPrefix && !normalized.startsWith(relPrefix)) continue
    const imageRel = normalized.slice(relPrefix.length)
    const fullPath = path.join(repoRoot, normalized)
    if (!fs.existsSync(fullPath)) continue

    const key = imageRel.slice(0, -5) // strip ".webp"
    const shortHash = hashFileShort(fullPath)
    if (state.revisions[key] !== shortHash) {
      state.revisions[key] = shortHash
      updatedEntries.push(`${key} -> ${shortHash}`)
    }
  }

  const headAdvanced = headCommit !== state.baseCommit
  if (updatedEntries.length > 0 || headAdvanced) {
    saveState(headCommit, state.revisions)
  }

  if (updatedEntries.length === 0) {
    console.log(
      `[完成] 未检测到覆盖修正的既有卡图（基线提交 ${headCommit.slice(0, 9)}，累计修订 ${Object.keys(state.revisions).length} 张）`
    )
  } else {
    console.log(
      `[完成] 已记录 ${updatedEntries.length} 张覆盖修正卡图（基线提交 ${headCommit.slice(0, 9)}）：`
    )
    for (const item of updatedEntries) {
      console.log(`  - ${item}`)
    }
  }
}

run()
