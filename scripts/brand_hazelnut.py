"""Composite original cup lettering onto the locked-camera generated shot.
Original pixels come from the supplied catalog image, never a generated logo.
Track the cup rim and side edges to keep the artwork attached during impact.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter,ImageStat
import imageio_ffmpeg as ff
import json
r=Path(__file__).resolve().parents[1]
original=Image.open(r/'mobile/assets/catalog/coffee-white-mocha.png').convert('RGB').crop((174,267,306,427))
alpha=Image.new('L',original.size)
alpha.putdata([round(255*max(0,min(1,(red-blue-16)/36))*max(0,min(1,(green-blue-4)/18))) for red,green,blue in original.getdata()])
art=original.convert('RGBA');art.putalpha(alpha);art=art.resize((242,293),Image.Resampling.LANCZOS)
art.save(r/'docs/original-cup-lettering.png')
reader=ff.read_frames(str(r/'docs/hazelnut-source.mp4'),pix_fmt='rgb24');meta=next(reader)
writer=ff.write_frames(str(r/'docs/hazelnut-branded.mp4'),meta['size'],fps=meta['fps'],codec='libx264',pix_fmt_in='rgb24',pix_fmt_out='yuv420p',output_params=['-crf','18','-movflags','+faststart'],ffmpeg_log_level='error');writer.send(None)
positions=[];base=None
for i,data in enumerate(reader):
 im=Image.frombytes('RGB',meta['size'],data)
 # Average a small central strip: the white rim ends sharply at the navy face.
 profile=im.crop((320,670,400,726)).resize((1,56))
 rim=next((670+y for y,v in enumerate(profile.getdata()) if sum(v)/3<90),696)
 row=[im.getpixel((x,rim+35)) for x in range(95,630)]
 xs=[x+95 for x,(red,green,blue) in enumerate(row) if blue>red*1.02 and red<65 and green<65]
 center=(min(xs)+max(xs))/2 if xs else 360
 if base is None:base=(rim,center)
 dx=round(center-base[1]);dy=round(rim-base[0]);dx=max(-8,min(8,dx));dy=max(-8,min(8,dy))
 positions.append({'frame':i,'dx':dx,'dy':dy})
 # Remove all model-generated lettering, blending a local navy surface between
 # clean columns on either side. Soft boundaries retain the cup's scene lighting.
 left,top,width,height=230+dx,731+dy,266,337
 clean=Image.new('RGB',(width,height))
 l=im.crop((left,top,left+1,top+height));rr=im.crop((left+width-1,top,left+width,top+height))
 for x in range(width):clean.paste(Image.blend(l,rr,x/(width-1)),(x,0))
 mask=Image.new('L',(width,height));ImageDraw.Draw(mask).rectangle((6,6,width-7,height-7),fill=255);mask=mask.filter(ImageFilter.GaussianBlur(3))
 im.paste(clean,(left,top),mask);im.paste(art,(239+dx,751+dy),art)
 if i in [0,24,48,60,72,96]:im.save(r/'docs'/f'hazelnut-final-{i}.jpg',quality=94)
 if i==24:im.save(r/'docs/hazelnut-poster.jpg',quality=94)
 writer.send(im.tobytes())
writer.close()
(r/'docs/hazelnut-tracking.json').write_text(json.dumps({'fps':meta['fps'],'positions':positions},indent=2))
print('Original lettering composited:',len(positions),'frames; tracked displacement ranges:',min(x['dx'] for x in positions),max(x['dx'] for x in positions),min(x['dy'] for x in positions),max(x['dy'] for x in positions))
