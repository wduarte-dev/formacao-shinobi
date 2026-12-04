#!/usr/bin/env python3
"""Compacta os atlas em spr/*_atlas.png removendo células vazias entre animações (sem alterar
1 único pixel da arte). Usa o 8º campo opcional `col0` do registro V2 em js/sprites.js.

Uso:
  python3 tools/sprites/compactar_atlas.py --dry-run   # só mede a economia
  python3 tools/sprites/compactar_atlas.py             # aplica nos PNGs e atualiza js/sprites.js
"""
import argparse
import json
import math
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SPRITES_JS = ROOT / 'js' / 'sprites.js'
CW, CH = 192, 160


def parse_v2(source: str):
    m = re.search(r'(const V2=\{)([\s\S]*?)(\n\};)', source)
    if not m:
        raise RuntimeError('Bloco V2 não encontrado em js/sprites.js')
    entries = []
    for line in m.group(2).splitlines():
        if not line.strip():
            continue
        em = re.match(r'^(\s*)(\w+):(\{.*\})(,?)\s*$', line)
        if not em:
            raise RuntimeError(f'Linha V2 inesperada: {line[:80]}')
        indent, nid, body, comma = em.groups()
        # Converte objeto JS simples em JSON válido
        js_json = re.sub(r'([{,])(\w+):', r'\1"\2":', body)
        data = json.loads(js_json)
        entries.append((indent, nid, data, comma))
    return m, entries


def fmt_anim_arr(arr):
    # Remove campos finais redundantes (col0=0, ox=0, seq=null)
    out = list(arr)
    while len(out) > 5 and out[-1] in (None, 0):
        out.pop()
    return json.dumps(out, separators=(',', ':'))


def fmt_v2_line(indent, nid, data, comma):
    parts = [f'hd:{json.dumps(data["hd"], separators=(",", ":"))}']
    if 'W' in data:
        parts.append(f'W:{data["W"]}')
    parts.append(f'H:{data["H"]}')
    anims = ','.join(f'{k}:{fmt_anim_arr(v)}' for k, v in data['a'].items())
    parts.append(f'a:{{{anims}}}')
    return f'{indent}{nid}:{{{",".join(parts)}}}{comma}'


def compact_one(nid: str, data: dict, apply: bool):
    path = ROOT / 'spr' / f'{nid}_atlas.png'
    with Image.open(path) as src_im:
        im = src_im.convert('RGBA')
    W = data.get('W', 1536)
    H = data['H']
    assert im.size == (W, H), f'{nid}: tamanho PNG {im.size} != V2 {(W, H)}'
    cols = W // CW

    # Coleta todos os intervalos lineares [start, end) referenciados pelas animações
    intervals = []
    anim_spans = {}
    for name, arr in data['a'].items():
        row, frames = arr[0], arr[1]
        col0 = arr[7] if len(arr) > 7 and arr[7] else 0
        start = row * cols + col0
        end = start + frames
        anim_spans[name] = (start, end)
        intervals.append((start, end))

    # Mescla intervalos sobrepostos/contidos para preservar qualquer alias ou sub-sequência
    intervals.sort()
    merged = []
    for s, e in intervals:
        if merged and s < merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))
        else:
            merged.append((s, e))

    # Garante que o bloco contendo `idle` venha primeiro (row=0, col0=0)
    idle_s = anim_spans['idle'][0]
    merged.sort(key=lambda iv: (0 if iv[0] <= idle_s < iv[1] else 1, iv[0]))

    # Aloca os blocos compactados linearmente sem células vazias
    cursor = 0
    block_map = {}  # (orig_s, orig_e) -> new_start
    for s, e in merged:
        block_map[(s, e)] = cursor
        cursor += (e - s)

    new_rows = math.ceil(cursor / cols)
    new_H = new_rows * CH
    old_mb = W * H * 4 / 1048576
    new_mb = W * new_H * 4 / 1048576

    if new_H >= H:
        return old_mb, old_mb, False, data

    dst = Image.new('RGBA', (W, new_H), (0, 0, 0, 0))
    for (s, e), ns in block_map.items():
        for i in range(e - s):
            oc = s + i
            nc = ns + i
            ox, oy = (oc % cols) * CW, (oc // cols) * CH
            nx, ny = (nc % cols) * CW, (nc // cols) * CH
            dst.paste(im.crop((ox, oy, ox + CW, oy + CH)), (nx, ny))

    # Atualiza metadados das animações
    new_data = {**data, 'H': new_H, 'a': {}}
    for name, arr in data['a'].items():
        orig_s, orig_e = anim_spans[name]
        # Acha bloco que contém [orig_s, orig_e)
        hit = None
        for (bs, be), ns in block_map.items():
            if bs <= orig_s and orig_e <= be:
                hit = ns + (orig_s - bs)
                break
        assert hit is not None, f'{nid}.{name}: bloco não encontrado'
        new_row = hit // cols
        new_col0 = hit % cols

        # Verificação bit-a-bit de TODOS os quadros da animação
        frames = arr[1]
        for f in range(frames):
            oc = orig_s + f
            nc = hit + f
            c1 = im.crop(((oc % cols) * CW, (oc // cols) * CH, (oc % cols + 1) * CW, (oc // cols + 1) * CH))
            c2 = dst.crop(((nc % cols) * CW, (nc // cols) * CH, (nc % cols + 1) * CW, (nc // cols + 1) * CH))
            assert c1.tobytes() == c2.tobytes(), f'{nid}.{name} quadro {f}: divergência de pixel!'

        narr = list(arr)
        narr[0] = new_row
        if new_col0:
            while len(narr) < 7:
                narr.append(None if len(narr) == 5 else 0)
            if len(narr) == 7:
                narr.append(new_col0)
            else:
                narr[7] = new_col0
        elif len(narr) > 7:
            narr[7] = 0
        new_data['a'][name] = narr

    if apply:
        dst.save(path, format='PNG', optimize=True)

    return old_mb, new_mb, True, new_data


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--dry-run', action='store_true', help='só mede a economia sem gravar arquivos')
    args = ap.parse_args()

    source = SPRITES_JS.read_text(encoding='utf-8')
    match, entries = parse_v2(source)
    tot_old = tot_new = 0.0
    out_lines = []
    changed = 0
    for indent, nid, data, comma in entries:
        old_mb, new_mb, did, new_data = compact_one(nid, data, apply=not args.dry_run)
        tot_old += old_mb
        tot_new += new_mb
        if did:
            changed += 1
        tag = f'{old_mb:5.1f} -> {new_mb:5.1f} MB (-{old_mb - new_mb:4.1f})' if did else f'{old_mb:5.1f} MB (já compacto)'
        print(f'  {nid:10s} {tag}')
        out_lines.append(fmt_v2_line(indent, nid, new_data, comma))

    print(f'TOTAL: {tot_old:.1f} MB -> {tot_new:.1f} MB (economia de {tot_old - tot_new:.1f} MB / {(1 - tot_new/tot_old)*100:.1f}% em {changed} atlas)')
    if not args.dry_run and changed:
        new_source = source[:match.start()] + match.group(1) + '\n' + '\n'.join(out_lines) + match.group(3) + source[match.end():]
        SPRITES_JS.write_text(new_source, encoding='utf-8')
        print('js/sprites.js atualizado.')


if __name__ == '__main__':
    main()
