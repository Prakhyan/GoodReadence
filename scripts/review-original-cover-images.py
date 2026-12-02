"""Create labelled contact sheets from actual scan assets, for visual approval."""
import json, sys, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
root=Path(__file__).resolve().parents[1];folder=root/'research/original-covers';mode=sys.argv[1] if len(sys.argv)>1 else 'scans'
books=json.loads((root/'public-books/catalog.json').read_text(encoding='utf8'))
if mode=='existing':
    rows=[{'id':b['id'],'file':b['cover'],'title':b['title']} for b in books if not b['cover'].endswith('.svg') and not b.get('coverSource')]
else:
    rows=[r for r in json.loads((folder/'scan-review.json').read_text()).values() if r['status']=='visual-review']
    if mode=='pending':
        reviewed=json.loads((folder/'scan-visual-approval.json').read_text())
        done=set(reviewed['approved'])|{r['id'] for r in reviewed.get('rejected',[])}
        rows=[r for r in rows if r['id'] not in done]
rows.sort(key=lambda r:r['id']);font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',13)
(folder/f'{mode}-sheet-index.json').write_text(json.dumps([{'id':r['id'],'file':r['file']} for r in rows],indent=2))
for start in range(0,len(rows),48):
    batch=rows[start:start+48];sheet=Image.new('RGB',(6*170,math.ceil(len(batch)/6)*235),'#e7e3dd');draw=ImageDraw.Draw(sheet)
    for i,row in enumerate(batch):
        image=Image.open(root/row['file']).convert('RGB');image.thumbnail((146,200));x=(i%6)*170;y=(i//6)*235;sheet.paste(image,(x+(170-image.width)//2,y));draw.text((x+8,y+202),str(row['id']),font=font,fill='#17151b');draw.text((x+8,y+218),row['title'][:21],font=font,fill='#17151b')
    target=folder/f'{mode}-sheet-{start//48+1:02}.jpg';sheet.save(target,quality=86);print(str(target))
print(f'{len(rows)} source images prepared for review')
