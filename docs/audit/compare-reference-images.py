from pathlib import Path
from PIL import Image,ImageChops
import json, os
r=Path(os.environ.get('IMAGE_AUDIT_DIR', str(Path(__file__).parent/'viewport-comparison'))); rows=[]
for entry in json.loads((r/'manifest.json').read_text()):
 stem=f"{entry['name']}-{entry['tone']}-{entry['viewport']['width']}"
 a=Image.open(r/(stem+'-reference.png')).convert('RGB');b=Image.open(r/(stem+'-integrated.png')).convert('RGB')
 assert a.size==b.size
 channels=ImageChops.difference(a,b).split(); maximum=ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),channels[2]);mask=maximum.point(lambda x:255 if x>16 else 0)
 count=mask.histogram()[255]
 heat=Image.blend(b,Image.new('RGB',b.size,'white'),.65);heat.paste(Image.new('RGB',b.size,(220,25,105)),mask=mask);heat.save(r/(stem+'-diff.png'))
 tiles=[]
 for y in range(0,a.height,100):
  for x in range(0,a.width,100):
   box=(x,y,min(x+100,a.width),min(y+100,a.height));m=mask.crop(box);n=m.histogram()[255]
   if n:tiles.append({'box':box,'fraction':round(n/(m.width*m.height),4)})
 row={'case':stem,'threshold':16,'differentPixelFraction':round(count/(a.width*a.height),5),'largestAreas':sorted(tiles,key=lambda t:t['fraction'],reverse=True)[:12]}
 rows.append(row)
(r/'image-differences.json').write_text(json.dumps(rows,indent=2)+'\n')
for row in rows:print(row['case'],row['differentPixelFraction'])
