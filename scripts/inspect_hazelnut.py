from pathlib import Path
import subprocess
from PIL import Image,ImageDraw
import imageio_ffmpeg
r=Path(__file__).resolve().parents[1]
ff=imageio_ffmpeg.get_ffmpeg_exe()
frames=[]
for i,t in enumerate([0,.6,1.0,1.4,1.8,2.2,2.8,3.8]):
 p=r/'docs'/f'hazelnut-frame-{i}.jpg'
 subprocess.run([ff,'-y','-ss',str(t),'-i',str(r/'docs/hazelnut-source.mp4'),'-frames:v','1','-q:v','2',str(p)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 im=Image.open(p);print(t,im.size);im.thumbnail((225,400));frames.append((im,t))
sheet=Image.new('RGB',(900,848),'#f7f6f0');draw=ImageDraw.Draw(sheet)
for i,(im,t) in enumerate(frames):
 x=(i%4)*225;y=(i//4)*424;sheet.paste(im,(x,y));draw.text((x+8,y+403),f'{t:.1f}s',fill='black')
sheet.save(r/'docs/hazelnut-contact-sheet.jpg',quality=90)
