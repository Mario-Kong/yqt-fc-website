"""Export vector-only master PDF and a two-page visual/production proof.

Run with the bundled Python runtime (reportlab + pypdf). The SVGs and ink
geometry must first be built by build-brand-master.py.
"""
from pathlib import Path
import json

from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, CMYKColor, CMYKColorSep
from reportlab.lib.units import mm
from reportlab.lib.pagesizes import landscape, A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/pdf'
data=json.loads((ROOT/'brand/master/print-paths.json').read_text())
v1=json.loads((ROOT/'brand/reference/v1-drawings.json').read_text())
BLUE=HexColor(data['colors']['blue']); LIME=HexColor(data['colors']['lime'])
INK=HexColor('#142722'); GREY=HexColor('#626e65'); PAPER=HexColor('#f6f6ef')
BOX=data['viewBox']; SYMBOL=[350,166,254,252]
FONT='/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
pdfmetrics.registerFont(TTFont('CJK',FONT))
pdfmetrics.registerFont(TTFont('Latin','/System/Library/Fonts/Supplemental/Arial.ttf'))
pdfmetrics.registerFont(TTFont('LatinBold','/System/Library/Fonts/Supplemental/Arial Bold.ttf'))

def paint(c,commands,color):
    p=c.beginPath()
    for op,points in commands:
        if op=='moveTo':p.moveTo(*points[0])
        elif op=='lineTo':p.lineTo(*points[0])
        elif op=='curveTo':p.curveTo(*(v for point in points for v in point))
        elif op=='closePath':p.close()
        else:raise ValueError(f'Unexpected path command: {op}')
    c.setFillColor(color); c.drawPath(p,stroke=0,fill=1,fillMode=1)

def logo(c,x,y,w,mode='rgb',symbol=False):
    box=SYMBOL if symbol else BOX
    paths=data['symbol'] if symbol else data['inks']
    scale=w/box[2];h=box[3]*scale
    c.saveState();c.translate(x-box[0]*scale,y+(box[1]+box[3])*scale);c.scale(scale,-scale)
    if mode=='black':paint(c,paths['lime'],CMYKColor(0,0,0,1))
    elif mode=='white':paint(c,paths['lime'],CMYKColor(0,0,0,0))
    else:
        colors={'lime':LIME,'blue':BLUE}
        if mode=='spot':
            # Alternate CMYK values only approximate the screen appearance.
            # They are NOT approved ink formulas, process recipes or Pantone IDs.
            colors={
                'lime':CMYKColorSep(1-187/255,0,1-58/255,0,spotName='YQT_LIME'),
                'blue':CMYKColorSep(1-29/158,1-76/158,0,1-158/255,spotName='YQT_BLUE'),
            }
        for name in ['lime','blue']:paint(c,paths[name],colors[name])
    c.restoreState();return h

master=OUT/'yqt-logo-master-v2.pdf'
c=canvas.Canvas(str(master),pagesize=(100*mm,100*mm*BOX[3]/BOX[2]),pageCompression=1)
c.setTitle('YQT FC Logo Master v2 - RGB / Spot / K100 / Symbol')
c.setAuthor('YQT FC')
c.setSubject('Vector-only reconstruction. P1 RGB; P2 YQT_BLUE and YQT_LIME custom spot separations; P3 K100; P4 compact star. Spot alternates are preview-only; match physical ink swatches before production.')
for i,(mode,symbol,label) in enumerate([
    ('rgb',False,'01 - Full logo / RGB reference'),
    ('spot',False,'02 - Full logo / Two custom spot inks'),
    ('black',False,'03 - Single color / K100'),
    ('rgb',True,'04 - Compact star / RGB reference'),
]):
    box=SYMBOL if symbol else BOX
    c.setPageSize((100*mm,100*mm*box[3]/box[2]))
    c.bookmarkPage(str(i));c.addOutlineEntry(label,str(i),level=0)
    logo(c,0,0,100*mm,mode,symbol)
    c.showPage()
c.save()

W,H=landscape(A4)
proof=OUT/'yqt-logo-proof-v2.pdf'
c=canvas.Canvas(str(proof),pagesize=(W,H),pageCompression=1)
c.setTitle('一起踢 - 通用矢量母版与印刷交接说明 v2')
c.setAuthor('YQT FC')

def text(x,y,value,size=10,color=INK,font='CJK'):
    c.setFillColor(color);c.setFont(font,size);c.drawString(x,y,value)

def header(number,title,subtitle):
    c.setFillColor(PAPER);c.rect(0,0,W,H,stroke=0,fill=1)
    text(16*mm,H-15*mm,'YQT / BRAND MASTER',10,BLUE,'LatinBold')
    text(16*mm,H-30*mm,title,23)
    text(16*mm,H-39*mm,subtitle,9,GREY)
    c.setStrokeColor(HexColor('#d9ddd2'));c.setLineWidth(.6)
    c.line(16*mm,14*mm,W-16*mm,14*mm)
    text(16*mm,9*mm,'2026-11-02  /  VECTOR RECONSTRUCTION  /  V2.0',7,GREY,'Latin')
    text(W-30*mm,9*mm,f'{number} / 2',8,GREY,'Latin')

def old_logo(x,y,w,box=BOX):
    s=w/box[2];h=box[3]*s
    c.saveState();c.translate(x-box[0]*s,y+(box[1]+box[3])*s);c.scale(s,-s)
    for p in v1:paint(c,p['commands'],HexColor(p['color']))
    c.restoreState();return h

def detail(x,y,w,h,box,refined):
    c.saveState();clip=c.beginPath();clip.rect(x,y,w,h);c.clipPath(clip,stroke=0)
    c.setFillColor('white');c.rect(x,y,w,h,stroke=0,fill=1)
    s=min(w/box[2],h/box[3])
    c.translate(x+(w-box[2]*s)/2-box[0]*s,y+(h-box[3]*s)/2+(box[1]+box[3])*s);c.scale(s,-s)
    if refined:
        paint(c,data['inks']['lime'],LIME);paint(c,data['inks']['blue'],BLUE)
    else:
        for p in v1:paint(c,p['commands'],HexColor(p['color']))
    c.restoreState()

header(1,'轮廓精修，保留一起踢的识别。','对照初次描摹稿；大弧线、圆环和星角重新构建，中文保留原造型，英文小字统一重绘。')
colw=79*mm; xs=[16*mm,109*mm,202*mm]; bottom=90*mm
for x in xs:
    c.setFillColor('white');c.rect(x,bottom,colw,70*mm,fill=1,stroke=0)
# Original bitmap shown only in the proof, never in production assets.
x=xs[0];s=(colw-8*mm)/BOX[2];y=bottom+5*mm
c.saveState();clip=c.beginPath();clip.rect(x+4*mm,y,colw-8*mm,BOX[3]*s);c.clipPath(clip,stroke=0)
c.drawImage(str(ROOT/'public/media/club-logo.jpg'),x+4*mm-BOX[0]*s,y-(641-BOX[1]-BOX[3])*s,width=825*s,height=641*s,mask='auto')
c.restoreState()
old_logo(xs[1]+4*mm,bottom+5*mm,colw-8*mm)
logo(c,xs[2]+4*mm,bottom+5*mm,colw-8*mm)
for x,label in zip(xs,['01  仓库原图 / 位图参考','02  首版描摹 / V1','03  精修母版 / V2']):text(x,bottom-7*mm,label,10)
text(16*mm,72*mm,'放大看细节',13)
text(16*mm,64*mm,'初稿',8,GREY);text(63*mm,64*mm,'精修',8,BLUE)
text(112*mm,64*mm,'初稿英文',8,GREY);text(189*mm,64*mm,'重绘英文',8,BLUE)
detail(16*mm,30*mm,43*mm,30*mm,[350,100,110,70],False)
detail(63*mm,30*mm,43*mm,30*mm,[350,100,110,70],True)
detail(112*mm,30*mm,72*mm,30*mm,[462,525,154,23],False)
detail(189*mm,30*mm,92*mm,30*mm,[462,525,154,23],True)
text(16*mm,21*mm,'原图重建稿，不是恢复出的设计源文件。印刷母版为闭合填充路径，无字体依赖、嵌入位图、透明效果或活动描边。',8,GREY)
c.showPage()

header(2,'交付文件与生产边界。','通用母版先确定图形；颜色、最小尺寸、套印补偿和白墨底层由具体承印工艺与打样确认。')
text(16*mm,157*mm,'尺寸观察样',13)
text(16*mm,149*mm,'按 100% / 实际大小打印本页；标注为画板宽度，不是通用工艺的最小尺寸承诺。',8,GREY)
logo(c,16*mm,100*mm,50*mm)
logo(c,77*mm,100*mm,30*mm)
logo(c,120*mm,100*mm,15*mm,symbol=True)
logo(c,147*mm,100*mm,10*mm,symbol=True)
for x,label in [(16,'完整标识 50 mm'),(77,'完整标识 30 mm'),(119,'星徽 15 mm'),(147,'10 mm')]:text(x*mm,93*mm,label,7.5,GREY)
c.setFillColor(INK);c.rect(181*mm,98*mm,46*mm,47*mm,fill=1,stroke=0)
logo(c,185*mm,105*mm,38*mm,'white')
logo(c,239*mm,105*mm,38*mm,'black')
text(181*mm,93*mm,'反白版 / 深色底',8,GREY);text(239*mm,93*mm,'单色版 / 100% K',8,GREY)

text(16*mm,78*mm,'颜色与分色',13)
for x,color,label,value in [(16,BLUE,'YQT_BLUE','#1D4C9E'),(90,LIME,'YQT_LIME','#BBFF3A')]:
    c.setFillColor(color);c.rect(x*mm,59*mm,13*mm,13*mm,fill=1,stroke=0)
    text((x+17)*mm,67*mm,label,9,INK,'LatinBold')
    text((x+17)*mm,61*mm,value+'  /  sRGB',8,GREY,'Latin')
for i,line in enumerate([
    'HEX 为屏幕参考。荧光效果需与印厂选择专色油墨或相应材料，不能由普通四色值保证。',
    '专色 PDF 使用 YQT_BLUE / YQT_LIME 两个独立通道；替代 CMYK 仅用于预览。',
    '未指定潘通号、ICC 输出条件、出血、陷印或白墨底层；这些参数留给实际工艺。',
    '小尺寸、刺绣或粗纹理面料优先使用星徽。完整标识的小字和镂空必须实物检查。',
]):text(16*mm,(49-i*6)*mm,line,8,GREY)

text(181*mm,78*mm,'文件选择',13)
for i,line in enumerate([
    'master-v2.pdf：4 页纯矢量，无印刷文字标签。',
    '第 1 页：完整标识 / RGB 参考',
    '第 2 页：完整标识 / 双专色通道',
    '第 3 页：单色版 / 100% K',
    '第 4 页：小尺寸星徽 / RGB 参考',
    'SVG：双色、黑、白、星徽及两张单色分版。',
    '交付印厂时指定所需页码与最终实物尺寸。',
]):text(181*mm,(69-i*6)*mm,line,8,GREY)
text(16*mm,19*mm,'颜色依据：Adobe《Spot vs Process Colors》。专色编号及实体色样应在生产前与印厂确认。',7.5,GREY)
c.linkURL('https://helpx.adobe.com/creative-cloud/apps/colors/spot-and-process-colors.html',(16*mm,18*mm,160*mm,23*mm),relative=0)
c.showPage();c.save()

# Asset PDF must contain zero raster images or used text operators; spot plates
# must be real Separation color spaces, with no unintended overprint enabled.
reader=PdfReader(master)
assert len(reader.pages)==4
for page in reader.pages:
    resources=page['/Resources']
    xobjects=resources.get('/XObject',{})
    assert not any(obj.get_object().get('/Subtype')=='/Image' for obj in xobjects.values())
    ops=page.get_contents().get_data()
    assert b'Tj' not in ops and b'TJ' not in ops
    for state in resources.get('/ExtGState',{}).values():
        assert not state.get_object().get('/op',False)
        assert not state.get_object().get('/OP',False)
spaces=reader.pages[1]['/Resources']['/ColorSpace']
separations=[]
for obj in spaces.values():
    value=obj.get_object()
    assert value[0]=='/Separation'
    separations.append(str(value[1]))
assert sorted(separations)==['/YQT_BLUE','/YQT_LIME']
check={'master_pdf_pages':4,'proof_pdf_pages':len(PdfReader(proof).pages),'master_raster_images':0,'master_text_operators':0,'spot_channels':separations,'overprint':False,'pdf_x_certified':False}
(ROOT/'brand/master/pdf-preflight.json').write_text(json.dumps(check,indent=2)+'\n')
print(json.dumps(check))
print(master);print(proof)
