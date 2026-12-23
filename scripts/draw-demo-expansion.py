"""Original schematic illustrations; no photo or third-party asset is used."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import math
out=Path('public/mau/demo-expansion')
out.mkdir(parents=True, exist_ok=True)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',24)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
palette=[('#B66D41','#6F3927'),('#30586A','#DCB58B'),('#876446','#513F30'),('#D5B775','#9D6F39'),('#DDBD9D','#B55048')]
def image(kind, variant):
    im=Image.new('RGB',(900,640),'#F1EBE0'); d=ImageDraw.Draw(im); a,b=palette[kind]
    d.rectangle((0,510,900,640),fill='#E8DCCE')
    d.ellipse((180,475,720,535),fill='#D7C9BA')
    if kind==0: # two decorative ceramic silhouettes
        if variant==0:
            d.polygon([(385,168),(515,168),(520,241),(604,313),(580,460),(520,490),(380,490),(320,460),(296,313),(380,241)],fill=a,outline=b,width=6)
            d.ellipse((384,145,516,188),fill=b)
            for y in [310,350,390]: d.arc((318,y,580,y+44),0,180,fill='#EDBF8B',width=5)
        else:
            d.ellipse((257,228,643,493),fill=a,outline=b,width=7);d.ellipse((257,182,643,411),fill=b,outline='#7D452F',width=8);d.ellipse((295,207,605,377),fill='#CF9369')
            for x in range(350,560,35): d.arc((x-30,260,x+40,326),70,290,fill=b,width=5)
    elif kind==1:
        d.rounded_rectangle((225,133,675,480),radius=15,fill=a,outline=b,width=5)
        for y in range(150,460,30):
            d.line((245,y,655,y),fill=b,width=2)
        for x in range(260,650,60):
            for y in range(170,450,75):
                d.polygon([(x,y-14),(x+14,y),(x,y+14),(x-14,y)],outline='#F4E5C8',width=3)
        if variant: d.line((225,370,675,370),fill='#152D41',width=12); d.ellipse((435,390,465,420),fill=b)
    elif kind==2:
        if variant==0:
            d.rounded_rectangle((215,245,685,485),radius=32,fill=a,outline=b,width=7)
            d.rounded_rectangle((235,265,665,460),radius=20,outline='#D5AE79',width=6)
            for i in range(10): d.arc((260,270+i*12,630,340+i*12),0,180,fill='#AA865B',width=3)
        else:
            d.rectangle((335,205,565,480),fill=a,outline=b,width=6); d.arc((355,225,545,445),0,360,fill='#D5AE79',width=10)
            for k in range(5): d.arc((365,235+k*25,535,315+k*25),0,180,fill=b,width=4)
    elif kind==3:
        d.ellipse((235,381,665,485),fill=b)
        d.polygon([(450,125),(215,420),(685,420)],fill=a,outline=b,width=5)
        for y in range(200,420,45):
            dx=(y-125)*.8
            d.arc((450-dx,y-30,450+dx,y+30),0,180,fill=b,width=3)
        d.line((450,125,450,420),fill='#F8E4AD',width=4)
        if variant: d.arc((320,440,580,575),0,180,fill='#715045',width=8)
    else:
        d.rectangle((242,127,658,480),fill='#8C5849',outline='#513A2D',width=8)
        d.rectangle((270,154,630,452),fill=a,outline=b,width=3)
        if variant==0:
            for i in range(5):
                x=335+i*55;y=280+(i%2)*35
                d.ellipse((x-27,y-27,x+27,y+27),fill=b)
                d.line((x,y+10,x+14,y+90),fill='#405A43',width=5)
        else:
            for i in range(4):
                x=300+i*85;y=250+(i%2)*50
                d.ellipse((x,y,x+62,y+38),fill=b); d.ellipse((x+54,y-13,x+78,y+10),fill='#405A43')
    d.text((35,552),'MINH HỌA / ILLUSTRATION',font=font,fill='#4B433B')
    d.text((35,589),'CHẠM • Concept sketch',font=small,fill='#6D6256')
    return im
for i in range(5):
    for j in range(2): image(i,j).save(out/f'product-{i}-{j}.jpg',quality=88,optimize=True)
