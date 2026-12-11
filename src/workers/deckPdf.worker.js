import { expose, transfer } from 'comlink'

const textEncoder = new TextEncoder()

/**
 * 將多頁 JPEG 影像零依賴組裝為標準 PDF 1.4 二進位流，時間與空間複雜度均為 O(總位元組數)
 * @param {Array<{ data: Uint8Array, width: number, height: number, pxWidth: number, pxHeight: number }>} pages
 * @returns {Uint8Array}
 */
const buildJpegPdf = (pages) => {
  const parts = []
  let byteOffset = 0
  const pushBytes = (bytes) => {
    parts.push(bytes)
    byteOffset += bytes.length
  }
  const pushAscii = (str) => pushBytes(textEncoder.encode(str))

  // PDF 1.4 header + binary marker comment
  pushBytes(
    new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
    ])
  )

  const totalObjs = 2 + pages.length * 3
  const offsets = new Array(totalObjs + 1)

  const beginObj = (num) => {
    offsets[num] = byteOffset
    pushAscii(`${num} 0 obj\n`)
  }

  // 1: Catalog
  beginObj(1)
  pushAscii('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  // 2: Pages
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  beginObj(2)
  pushAscii(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj\n`)

  // Per-page objects: Page, Content stream, JPEG Image XObject
  for (let i = 0; i < pages.length; i++) {
    const { data, width, height, pxWidth, pxHeight } = pages[i]
    const pageObj = 3 + i * 3
    const contentObj = pageObj + 1
    const imgObj = pageObj + 2

    beginObj(pageObj)
    pushAscii(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    )

    const contentStream = `q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`
    beginObj(contentObj)
    pushAscii(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`)

    beginObj(imgObj)
    pushAscii(
      `<< /Type /XObject /Subtype /Image /Width ${pxWidth} /Height ${pxHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`
    )
    pushBytes(data)
    pushAscii('\nendstream\nendobj\n')
  }

  // Cross-reference table (exact 20-byte entries per PDF spec)
  const xrefOffset = byteOffset
  const xrefLines = [`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`]
  for (let i = 1; i <= totalObjs; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  pushAscii(xrefLines.join(''))
  pushAscii(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`)

  const output = new Uint8Array(byteOffset)
  let pos = 0
  for (let i = 0; i < parts.length; i++) {
    output.set(parts[i], pos)
    pos += parts[i].length
  }
  return output
}

/**
 * 卡組 PDF 背景拼版與生成 Worker (基於 Comlink RPC)
 * 將多頁 A4 畫布排版、OffscreenCanvas 繪製、JPEG 壓縮與 PDF 組裝完全移出主線程
 */
const deckPdfWorker = {
  async buildPdf({
    flatCards,
    cardBitmaps,
    overlayBitmaps = [],
    pageOpts,
    totalPages,
    cardsPerPage,
    scale = 2,
  }) {
    try {
      const cardBitmapMap = new Map()
      if (Array.isArray(cardBitmaps)) {
        for (const item of cardBitmaps) {
          if (item?.url && item?.bitmap) {
            cardBitmapMap.set(item.url, item.bitmap)
          }
        }
      }

      const overlayBitmapMap = new Map()
      if (Array.isArray(overlayBitmaps)) {
        for (const item of overlayBitmaps) {
          if (item?.pageIdx !== undefined && item?.bitmap) {
            overlayBitmapMap.set(item.pageIdx, item.bitmap)
          }
        }
      }

      const canvasW = Math.round(pageOpts.w * scale)
      const canvasH = Math.round(pageOpts.h * scale)
      const canvas = new OffscreenCanvas(canvasW, canvasH)
      // A4 紙張純白底色，關閉 Alpha 通道
      const ctx = canvas.getContext('2d', { willReadFrequently: false, alpha: false })
      if (!ctx) throw new Error('無法建立 OffscreenCanvas 2D 上下文')

      const startX =
        (pageOpts.w - (pageOpts.cols * pageOpts.cardW + (pageOpts.cols - 1) * pageOpts.gap)) / 2
      const startY =
        (pageOpts.h - (pageOpts.rows * pageOpts.cardH + (pageOpts.rows - 1) * pageOpts.gap)) / 2

      const pdfPages = []

      for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
        const pageCards = flatCards.slice(pageIdx * cardsPerPage, (pageIdx + 1) * cardsPerPage)

        // 1. 繪製 9 張卡片底圖
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvasW, canvasH)
        ctx.scale(scale, scale)

        for (let idx = 0; idx < pageCards.length; idx++) {
          const card = pageCards[idx]
          const col = idx % pageOpts.cols
          const row = Math.floor(idx / pageOpts.cols)
          const x = startX + col * (pageOpts.cardW + pageOpts.gap)
          const y = startY + row * (pageOpts.cardH + pageOpts.gap)

          const bitmap = cardBitmapMap.get(card.imgUrl)
          if (bitmap) {
            ctx.drawImage(bitmap, x, y, pageOpts.cardW, pageOpts.cardH)
          } else {
            ctx.fillStyle = '#f0f0f0'
            ctx.fillRect(x, y, pageOpts.cardW, pageOpts.cardH)
          }
        }

        ctx.restore()

        // 2. 繪製效果覆層 (若有)
        const overlay = overlayBitmapMap.get(pageIdx)
        if (overlay) {
          ctx.drawImage(overlay, 0, 0, canvasW, canvasH)
        }

        // 3. 背景非同步壓縮單頁 JPEG
        const pageBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 })
        if (!pageBlob) continue

        pdfPages.push({
          data: new Uint8Array(await pageBlob.arrayBuffer()),
          width: pageOpts.w,
          height: pageOpts.h,
          pxWidth: canvasW,
          pxHeight: canvasH,
        })
      }

      // 4. 背景組裝 PDF 二進位流並零拷貝移交回主線程
      const pdfBytes = buildJpegPdf(pdfPages)
      return transfer(pdfBytes, [pdfBytes.buffer])
    } finally {
      // 確保在任何情況下均釋放所有 ImageBitmap 顯存
      cardBitmaps?.forEach((item) => item?.bitmap?.close?.())
      overlayBitmaps?.forEach((item) => item?.bitmap?.close?.())
    }
  },
}

expose(deckPdfWorker)
