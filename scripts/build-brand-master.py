"""Build the hand-refined master. Authoring dependencies: fontTools, skia-pathops 0.9.2.

Run from site/: python3 scripts/build-brand-master.py
All print ink regions are flattened into disjoint, closed filled paths.
"""
from pathlib import Path
from functools import reduce
import json
import math

import pathops
from fontTools.svgLib.path import parse_path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parents[1]
spec = json.loads((ROOT / 'brand/master/geometry.json').read_text())
BLUE, GREEN = spec['blue'], spec['green']

def shape(d, transform=None):
    p = pathops.Path()
    p.fillType = pathops.FillType.EVEN_ODD
    pen = p.getPen()
    parse_path(d, TransformPen(pen, transform) if transform else pen)
    return pathops.simplify(p)

def circle(cx, cy, r):
    k = r * 0.5522847498307936
    return shape(f'M{cx+r} {cy} C{cx+r} {cy+k} {cx+k} {cy+r} {cx} {cy+r} C{cx-k} {cy+r} {cx-r} {cy+k} {cx-r} {cy} C{cx-r} {cy-k} {cx-k} {cy-r} {cx} {cy-r} C{cx+k} {cy-r} {cx+r} {cy-k} {cx+r} {cy} Z')

def union(parts):
    return reduce(lambda a,b: pathops.op(a,b,pathops.PathOp.UNION),parts)

def difference(a,b):
    return pathops.op(a,b,pathops.PathOp.DIFFERENCE)

def intersect(a,b):
    return pathops.op(a,b,pathops.PathOp.INTERSECTION)

def record(p, color):
    svg = SVGPathPen(None, ntos=lambda n: f'{n:.4f}'.rstrip('0').rstrip('.'))
    p.draw(svg)
    return {'d':svg.getCommands(), 'fill':color, 'fill-rule':'nonzero'}

def commands(p):
    pen=RecordingPen(); p.draw(pen)
    return pen.value

shell, tail, star = (shape(spec[k]) for k in ('shell','tail','star'))
c = spec['circle']; ring = circle(c['cx'],c['cy'],c['radius'])
chinese = [shape(g['d']) for g in spec['chinese']]
e = spec['english']; advance = sum(e['glyphs'][ch]['width'] for ch in e['text']) + e['tracking']*(len(e['text'])-1)
sx, sy, x = e['width']/advance, e['height']/16, e['x']
english=[]
for ch in e['text']:
    glyph=e['glyphs'][ch]
    if glyph['d']: english.append(shape(glyph['d'], (sx,0,0,sy,x,e['y'])))
    x += (glyph['width']+e['tracking'])*sx

blue = intersect(difference(union([tail,ring,*chinese,*english]),star),shell)
green = difference(shell,blue)
symbol_shell = circle(c['cx'],c['cy'],c['radius']+14)
symbol_blue = difference(ring,star)
symbol_green = difference(symbol_shell,symbol_blue)
data={
    'viewBox':spec['viewBox'],
    'shell':[record(shell,GREEN)], 'tail':[record(tail,BLUE)],
    'ring':[record(ring,BLUE)], 'star':[record(star,GREEN)],
    'symbolShell':[record(symbol_shell,GREEN)],
    'wordmark':[record(p,BLUE) for p in chinese],
    'english':[record(p,BLUE) for p in english],
    'mono':[record(green,'currentColor')],
}
(ROOT/'src/data/logo.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

def path_xml(p,color):
    r=record(p,color)
    return f'<path fill="{color}" fill-rule="nonzero" d="{r["d"]}"/>'

def svg(body,box=spec['viewBox'],physical=False,label='一起踢足球训练营'):
    _,_,w,h=map(float,box.split())
    size=f' width="100mm" height="{100*h/w:.6f}mm"' if physical else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}"{size} role="img" aria-label="{label}">\n{body}\n</svg>\n'

assets=ROOT/'public/brand'; printed=ROOT/'brand/print/svg'
grouped='\n'.join(f'<g id="{name}">'+''.join(f'<path fill="{r["fill"]}" fill-rule="nonzero" d="{r["d"]}"/>' for r in data[name])+'</g>' for name in ('shell','tail','ring','wordmark','english','star'))
(assets/'logo-color.svg').write_text(svg(grouped))
(assets/'logo-mono.svg').write_text(svg(path_xml(green,'currentColor')))
(assets/'logo-white.svg').write_text(svg(path_xml(green,'#ffffff')))
symbol=path_xml(symbol_green,GREEN)+path_xml(symbol_blue,BLUE)
(assets/'logo-symbol.svg').write_text(svg(symbol,'350 166 254 252',label='一起踢星徽'))
# 网站标签与页面统一使用完整队徽，避免重新导出母版后退回星星局部。
(ROOT/'public/favicon.svg').write_text(svg(grouped))

versions={
    'color':[(green,GREEN),(blue,BLUE)],
    'black':[(green,'#000000')], 'white':[(green,'#ffffff')],
    'symbol':[(symbol_green,GREEN),(symbol_blue,BLUE)],
    'symbol-black':[(symbol_green,'#000000')],
}
for name,parts in versions.items():
    box='350 166 254 252' if name.startswith('symbol') else spec['viewBox']
    (printed/f'yqt-logo-{name}.svg').write_text(svg(''.join(path_xml(p,color) for p,color in parts),box,True))
for name,p in [('blue',blue),('lime',green)]:
    (printed/f'yqt-plate-{name}.svg').write_text(svg(path_xml(p,'#000000'),physical=True,label=f'YQT {name} ink plate'))

# Production validation: no unclosed contours, non-finite coordinates or ink overlap.
all_shapes=[shell,tail,ring,star,*chinese,*english,blue,green,symbol_shell,symbol_blue,symbol_green]
for p in all_shapes:
    rec=commands(p)
    assert rec and rec[-1][0]=='closePath'
    for op,pts in rec:
        for point in pts: assert all(math.isfinite(v) for v in point)
    assert all(contour.area>0.001 for contour in p.contours)
overlap=intersect(blue,green).area
missing=difference(shell,union([blue,green])).area
assert overlap<0.01 and missing<0.01,(overlap,missing)
counts={name:sum(len(commands(p)) for p in parts) for name,parts in {
    'live_geometry':[shell,tail,ring,star,*chinese,*english],
    'flattened_print_inks':[green,blue],
}.items()}
payload={
    'revision':spec['revision'],'viewBox':list(map(float,spec['viewBox'].split())),
    'colors':{'blue':BLUE,'lime':GREEN},
    'inks':{'blue':commands(blue),'lime':commands(green)},
    'symbol':{'blue':commands(symbol_blue),'lime':commands(symbol_green)},
    'counts':counts, 'ink_overlap_area':overlap, 'uncovered_area':missing,
}
(ROOT/'brand/master/print-paths.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
(ROOT/'brand/master/preflight.json').write_text(json.dumps({'closed_paths':True,'finite_coordinates':True,**{k:payload[k] for k in ('counts','ink_overlap_area','uncovered_area')}},indent=2)+'\n')
print(json.dumps(payload['counts']))
print(f'Ink overlap: {overlap}; uncovered area: {missing}; all contours closed.')
