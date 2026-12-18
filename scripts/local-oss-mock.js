import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

export const DEFAULT_DATA_PORT = Number(process.env.MOCK_DATA_PORT || 8788)
export const DEFAULT_IMG_PORT = Number(process.env.MOCK_IMG_PORT || 8789)
export const DEFAULT_DATA_DIR = path.resolve(
  process.env.MOCK_DATA_DIR || path.join(rootDir, 'public')
)
export const DEFAULT_IMG_DIR = path.resolve(process.env.MOCK_IMG_DIR || 'E:/CF_R2/ws-image-data')

const MIME_MAP = {
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.bin': 'application/octet-stream',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
}

const createStaticServer = (label, baseDir) =>
  http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
    const decodedPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '')
    const fullPath = path.resolve(baseDir, decodedPath)

    if (
      (fullPath !== baseDir && !fullPath.startsWith(baseDir + path.sep)) ||
      !fs.existsSync(fullPath) ||
      !fs.statSync(fullPath).isFile()
    ) {
      console.log(`[${label}] 404 ${reqUrl.pathname}${reqUrl.search}`)
      res.writeHead(404, { 'Access-Control-Allow-Origin': '*' })
      res.end('Not Found')
      return
    }

    const raw = fs.readFileSync(fullPath)
    const etag = `"${crypto.createHash('md5').update(raw).digest('hex')}"`
    const ext = path.extname(fullPath).toLowerCase()
    const contentType = MIME_MAP[ext] || 'application/octet-stream'

    if (req.headers['if-none-match'] === etag) {
      console.log(`[${label}] 304 ${reqUrl.pathname}${reqUrl.search} (0 B, 命中 ETag)`)
      res.writeHead(304, {
        'ETag': etag,
        'Access-Control-Allow-Origin': '*',
      })
      res.end()
      return
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '')
    const compressible =
      ext === '.json' || ext === '.js' || ext === '.css' || ext === '.html' || ext === '.svg'
    let body = raw
    const headers = {
      'Content-Type': contentType,
      'ETag': etag,
      'Access-Control-Allow-Origin': '*',
    }

    if (compressible && acceptEncoding.includes('br')) {
      body = zlib.brotliCompressSync(raw, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
      })
      headers['Content-Encoding'] = 'br'
    } else if (compressible && acceptEncoding.includes('gzip')) {
      body = zlib.gzipSync(raw)
      headers['Content-Encoding'] = 'gzip'
    }

    headers['Content-Length'] = String(body.length)
    console.log(
      `[${label}] 200 ${reqUrl.pathname}${reqUrl.search} (${body.length} B${headers['Content-Encoding'] ? `, ${headers['Content-Encoding']}` : ''}, 原始 ${raw.length} B)`
    )
    res.writeHead(200, headers)
    res.end(body)
  })

/**
 * 启动本地模拟 OSS + ESA 数据与卡图服务
 * @param {object} [options]
 * @returns {Promise<{ dataOrigin: string, imgOrigin: string, close: () => Promise<void> }>}
 */
export const startMockServers = async (options = {}) => {
  const dataPort = options.dataPort ?? DEFAULT_DATA_PORT
  const imgPort = options.imgPort ?? DEFAULT_IMG_PORT
  const dataDir = path.resolve(options.dataDir ?? DEFAULT_DATA_DIR)
  const imgDir = path.resolve(options.imgDir ?? DEFAULT_IMG_DIR)

  if (!fs.existsSync(dataDir)) {
    throw new Error(`找不到模拟 OSS 数据目录: ${dataDir}，请先运行 npm run build:index`)
  }
  if (!fs.existsSync(imgDir)) {
    console.warn(`[警告] 找不到卡图目录: ${imgDir}，卡图请求将返回 404`)
  }

  const dataServer = createStaticServer('OSS-数据', dataDir)
  const imgServer = createStaticServer('OSS-卡图', imgDir)

  await Promise.all([
    new Promise((resolve, reject) => {
      dataServer.once('error', reject)
      dataServer.listen(dataPort, '127.0.0.1', resolve)
    }),
    new Promise((resolve, reject) => {
      imgServer.once('error', reject)
      imgServer.listen(imgPort, '127.0.0.1', resolve)
    }),
  ])

  const dataOrigin = `http://127.0.0.1:${dataPort}`
  const imgOrigin = `http://127.0.0.1:${imgPort}`
  console.log(`[OSS-数据] 已监听 ${dataOrigin} -> ${dataDir}`)
  console.log(`[OSS-卡图] 已监听 ${imgOrigin} -> ${imgDir}`)

  const close = () =>
    Promise.all([
      new Promise((resolve) => dataServer.close(() => resolve())),
      new Promise((resolve) => imgServer.close(() => resolve())),
    ]).then(() => undefined)

  return { dataOrigin, imgOrigin, close }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
  startMockServers().catch((err) => {
    console.error(`[错误] ${err.message}`)
    process.exit(1)
  })
}
