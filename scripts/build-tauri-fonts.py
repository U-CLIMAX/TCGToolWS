# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "fonttools",
#   "brotli",
# ]
# ///
"""
Merge cn-font-split WOFF2 subsets into single optimized WOFF2 files for Tauri desktop/Android builds.

Keeps 100% of original glyphs and font weights (zero character or weight loss):
  - CFF/OTF fonts (ChillRoundGothic_*): merge all chunks and convert cubic CFF outlines
    to quadratic TrueType (max_err=1.0 @ 1000 UPEM, Google Fonts CJK standard) to unlock
    WOFF2's native glyf/loca coordinate stream compression (~60% smaller).
  - TTF fonts (LXGWWenKaiLite): merge all chunks (preserving composite components), strip
    redundant hinting/vertical/signature tables and post glyph names (~38% smaller).

Usage:
  uv run scripts/build-tauri-fonts.py
"""

from __future__ import annotations

import concurrent.futures
import glob
import hashlib
import os
import sys
import time
from dataclasses import dataclass
from pathlib import Path

from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable

ROOT = Path(__file__).resolve().parent.parent
SRC_FONTS_DIR = ROOT / 'src' / 'assets' / 'styles' / 'fonts'
OUT_FONTS_DIR = ROOT / '.cache' / 'fonts-tauri'

DROP_TABLES = ('CFF ', 'GSUB', 'GPOS', 'GDEF', 'DSIG', 'vhea', 'vmtx', 'fpgm', 'prep', 'cvt ', 'gasp')


@dataclass(frozen=True)
class FontJob:
    folder: str
    family: str
    local_name: str
    weight: int
    kind: str  # 'cff_to_ttf' | 'ttf'
    include_unicode_range: bool = False


FONT_JOBS: tuple[FontJob, ...] = (
    FontJob('ChillRoundGothic_Light', 'Chill Round Gothic', 'Chill Round Gothic', 300, 'cff_to_ttf'),
    FontJob('ChillRoundGothic_Regular', 'Chill Round Gothic', 'Chill Round Gothic', 400, 'cff_to_ttf'),
    FontJob('ChillRoundGothic_Medium', 'Chill Round Gothic', 'Chill Round Gothic', 500, 'cff_to_ttf'),
    FontJob('ChillRoundGothic_Bold', 'Chill Round Gothic', 'Chill Round Gothic', 700, 'cff_to_ttf'),
    FontJob('ChillRoundGothic_Heavy', 'Chill Round Gothic', 'Chill Round Gothic', 900, 'cff_to_ttf'),
    FontJob('LXGWWenKaiLite', 'LXGW WenKai Lite', 'LXGW WenKai Lite', 400, 'ttf', include_unicode_range=True),
)


def _init_ttf_tables(base: TTFont, glyph_order: list[str], glyf_glyphs: dict, hmtx: dict, cmap: dict[int, str]) -> None:
    # Order glyphs by Unicode codepoint so adjacent CJK radicals share Brotli dictionary context
    ordered = ['.notdef']
    seen = {'.notdef'}
    for cp in sorted(cmap):
        gname = cmap[cp]
        if gname not in seen:
            ordered.append(gname)
            seen.add(gname)
    for gname in glyph_order:
        if gname not in seen:
            ordered.append(gname)
            seen.add(gname)

    base.sfntVersion = '\x00\x01\x00\x00'
    for tag in DROP_TABLES:
        if tag in base:
            del base[tag]

    base.setGlyphOrder(ordered)

    glyf = newTable('glyf')
    glyf.glyphs = glyf_glyphs
    glyf.setGlyphOrder(ordered)
    base['glyf'] = glyf
    base['loca'] = newTable('loca')

    maxp = newTable('maxp')
    maxp.tableVersion = 0x00010000
    maxp.numGlyphs = len(ordered)
    maxp.maxPoints = 0
    maxp.maxContours = 0
    maxp.maxCompositePoints = 0
    maxp.maxCompositeContours = 0
    maxp.maxZones = 1
    maxp.maxTwilightPoints = 0
    maxp.maxStorage = 0
    maxp.maxFunctionDefs = 0
    maxp.maxInstructionDefs = 0
    maxp.maxStackElements = 0
    maxp.maxSizeOfInstructions = 0
    maxp.maxComponentElements = 0
    maxp.maxComponentDepth = 0
    base['maxp'] = maxp

    base['hmtx'].metrics = hmtx

    bmp_cmap = {cp: g for cp, g in cmap.items() if cp <= 0xFFFF}
    t4 = CmapSubtable.newSubtable(4)
    t4.platformID, t4.platEncID, t4.language, t4.cmap = 3, 1, 0, bmp_cmap
    t12 = CmapSubtable.newSubtable(12)
    t12.platformID, t12.platEncID, t12.language, t12.cmap = 3, 10, 0, cmap
    base['cmap'].tables = [t4, t12]

    if 'post' in base:
        base['post'].formatType = 3.0

    # Reset inherited WOFF2FlavorData from source CFF/TTF chunk so fontTools applies
    # default TrueType WOFF2 transforms (glyf + loca + hmtx binary coordinate streams).
    base.flavor = 'woff2'
    base.flavorData = None


def _merge_cff_to_ttf(files: list[str], out_woff2: Path) -> tuple[int, set[int]]:
    base = TTFont(files[0])
    base_gs = base.getGlyphSet()

    def _draw_ttf_glyph(glyph_set, gname: str):
        tt_pen = TTGlyphPen(glyph_set)
        cu2qu_pen = Cu2QuPen(tt_pen, max_err=1.0, reverse_direction=True)
        glyph_set[gname].draw(cu2qu_pen)
        return tt_pen.glyph()

    glyph_order = ['.notdef']
    glyf_glyphs = {'.notdef': _draw_ttf_glyph(base_gs, '.notdef')}
    hmtx = {'.notdef': base['hmtx'].metrics['.notdef']}
    cmap: dict[int, str] = {}

    for fpath in files:
        f = TTFont(fpath)
        gs = f.getGlyphSet()
        f_hmtx = f['hmtx'].metrics
        f_cmap = f.getBestCmap() or {}
        for cp, gname in f_cmap.items():
            if cp in cmap:
                continue
            target_name = f'g{len(glyph_order)}'
            glyf_glyphs[target_name] = _draw_ttf_glyph(gs, gname)
            hmtx[target_name] = f_hmtx[gname]
            glyph_order.append(target_name)
            cmap[cp] = target_name
        f.close()

    _init_ttf_tables(base, glyph_order, glyf_glyphs, hmtx, cmap)
    base.save(str(out_woff2))
    base.close()
    return len(glyph_order), set(cmap.keys())


def _merge_ttf(files: list[str], out_woff2: Path) -> tuple[int, set[int]]:
    base = TTFont(files[0])
    base_glyf = base['glyf']
    notdef = base_glyf['.notdef']
    notdef.removeHinting()

    glyph_order = ['.notdef']
    glyf_glyphs = {'.notdef': notdef}
    hmtx = {'.notdef': base['hmtx'].metrics['.notdef']}
    cmap: dict[int, str] = {}

    for fpath in files:
        f = TTFont(fpath)
        f_glyf = f['glyf']
        f_hmtx = f['hmtx'].metrics
        f_cmap = f.getBestCmap() or {}
        local_map: dict[str, str] = {}

        def _copy_glyph(src_name: str) -> str:
            if src_name in local_map:
                return local_map[src_name]
            target_name = f'g{len(glyph_order)}'
            local_map[src_name] = target_name
            glyph_order.append(target_name)

            g = f_glyf[src_name]
            g.expand(f_glyf)
            g.removeHinting()
            if g.isComposite():
                for comp in g.components:
                    comp.glyphName = _copy_glyph(comp.glyphName)
            glyf_glyphs[target_name] = g
            hmtx[target_name] = f_hmtx[src_name]
            return target_name

        for cp, gname in f_cmap.items():
            if cp in cmap:
                continue
            cmap[cp] = _copy_glyph(gname)
        f.close()

    _init_ttf_tables(base, glyph_order, glyf_glyphs, hmtx, cmap)
    base.save(str(out_woff2))
    base.close()
    return len(glyph_order), set(cmap.keys())


def _write_css(job: FontJob, out_css: Path) -> None:
    lines = [
        '@font-face {',
        f"  font-family: '{job.family}';",
        '  src:',
        f"    local('{job.local_name}'),",
        "    url('./font.woff2') format('woff2');",
        '  font-style: normal;',
        '  font-display: swap;',
        f'  font-weight: {job.weight};',
    ]
    if job.include_unicode_range:
        lines.append('  unicode-range: U+0000-10FFFF;')
    lines.append('}')
    out_css.write_text('\n'.join(lines) + '\n', encoding='utf-8')


def _verify_font(out_woff2: Path, expected_codepoints: set[int], expected_glyphs: int) -> None:
    reloaded = TTFont(str(out_woff2))
    actual_cmap = reloaded.getBestCmap() or {}
    actual_glyphs = reloaded['maxp'].numGlyphs
    reloaded.close()

    if set(actual_cmap.keys()) != expected_codepoints:
        missing = len(expected_codepoints - set(actual_cmap.keys()))
        extra = len(set(actual_cmap.keys()) - expected_codepoints)
        raise AssertionError(f'{out_woff2.name}: cmap mismatch (missing={missing}, extra={extra})')
    if actual_glyphs != expected_glyphs:
        raise AssertionError(f'{out_woff2.name}: glyph count mismatch ({actual_glyphs} != {expected_glyphs})')


def _compute_job_hash(script_digest: bytes, files: list[str]) -> str:
    h = hashlib.sha256(script_digest)
    for fpath in files:
        h.update(os.path.basename(fpath).encode('utf-8'))
        h.update(Path(fpath).read_bytes())
    return h.hexdigest()[:16]


def process_job(job: FontJob, expected_hash: str) -> tuple[str, int, int, int, int, float]:
    t0 = time.time()
    src_dir = SRC_FONTS_DIR / job.folder
    files = sorted(glob.glob(str(src_dir / '*.woff2')))
    if not files:
        raise FileNotFoundError(f'No .woff2 chunks found in {src_dir}')

    in_bytes = sum(os.path.getsize(f) for f in files)
    out_dir = OUT_FONTS_DIR / job.folder
    out_dir.mkdir(parents=True, exist_ok=True)
    out_woff2 = out_dir / 'font.woff2'
    out_css = out_dir / 'fonts.css'
    out_hash = out_dir / '.hash'

    if job.kind == 'cff_to_ttf':
        glyph_count, codepoints = _merge_cff_to_ttf(files, out_woff2)
    elif job.kind == 'ttf':
        glyph_count, codepoints = _merge_ttf(files, out_woff2)
    else:
        raise ValueError(f'Unknown font job kind: {job.kind}')

    _verify_font(out_woff2, codepoints, glyph_count)
    _write_css(job, out_css)
    out_hash.write_text(expected_hash, encoding='utf-8')

    out_bytes = os.path.getsize(out_woff2)
    return job.folder, len(files), in_bytes, out_bytes, len(codepoints), time.time() - t0


def main() -> int:
    t_start = time.time()
    script_digest = hashlib.sha256(Path(__file__).read_bytes()).digest()

    pending: list[tuple[FontJob, str]] = []
    skipped = 0
    for job in FONT_JOBS:
        src_dir = SRC_FONTS_DIR / job.folder
        files = sorted(glob.glob(str(src_dir / '*.woff2')))
        if not files:
            raise FileNotFoundError(f'No .woff2 chunks found in {src_dir}')
        expected_hash = _compute_job_hash(script_digest, files)
        out_dir = OUT_FONTS_DIR / job.folder
        out_woff2 = out_dir / 'font.woff2'
        out_css = out_dir / 'fonts.css'
        out_hash = out_dir / '.hash'
        if (
            out_woff2.is_file()
            and out_css.is_file()
            and out_hash.is_file()
            and out_hash.read_text(encoding='utf-8').strip() == expected_hash
        ):
            skipped += 1
        else:
            pending.append((job, expected_hash))

    if not pending:
        total_out = sum(os.path.getsize(OUT_FONTS_DIR / j.folder / 'font.woff2') for j in FONT_JOBS)
        print(
            f'Tauri fonts up to date ({skipped} cached, {total_out / 1048576:.2f} MB) in {time.time() - t_start:.2f}s',
            flush=True,
        )
        return 0

    print(
        f'Building {len(pending)} Tauri single-file WOFF2 font(s) ({skipped} cached)...',
        flush=True,
    )

    results = []
    max_workers = min(len(pending), os.cpu_count() or 4)
    with concurrent.futures.ProcessPoolExecutor(max_workers=max_workers) as pool:
        futures = {pool.submit(process_job, job, h): job for job, h in pending}
        for fut in concurrent.futures.as_completed(futures):
            res = fut.result()
            results.append(res)
            folder, chunks, in_b, out_b, cps, elapsed = res
            pct = (1 - out_b / in_b) * 100
            print(
                f'  [OK] {folder:26s} {chunks:3d} -> 1 file | '
                f'{in_b / 1048576:5.2f} MB -> {out_b / 1048576:5.2f} MB (-{pct:4.1f}%) | '
                f'{cps} chars | {elapsed:.1f}s',
                flush=True,
            )

    total_in = sum(r[2] for r in results)
    total_out = sum(r[3] for r in results)
    total_chunks = sum(r[1] for r in results)
    saved_mb = (total_in - total_out) / 1048576
    pct = (1 - total_out / total_in) * 100
    print(
        f'\nBuilt {total_chunks} -> {len(results)} file(s) | '
        f'{total_in / 1048576:.2f} MB -> {total_out / 1048576:.2f} MB '
        f'(-{saved_mb:.2f} MB / -{pct:.1f}%) in {time.time() - t_start:.1f}s',
        flush=True,
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())
