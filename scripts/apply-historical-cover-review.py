"""Publish only reviewed source images; preserve book text and edition approvals."""
import json, hashlib, shutil, io
from pathlib import Path
from PIL import Image, ImageOps
root=Path(__file__).resolve().parents[1];folder=root/'research/original-covers'
baseline=folder/'catalog-before.json'
if not baseline.exists(): shutil.copyfile(root/'public-books/catalog.json',baseline)
books=json.loads(baseline.read_text(encoding='utf8'))
existing=json.loads((folder/'existing-visual-approval.json').read_text())
scans=json.loads((folder/'scan-review.json').read_text())
visual=json.loads((folder/'scan-visual-approval.json').read_text())
previous=json.loads((root/'docs/cover-rights-review.json').read_text())
old={r['id']:r for r in previous['records']}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
encoding='source-jpeg-bounded-1'
def display(src,out,id):
    prior=old.get(id,{})
    source_hash=prior.get('originalDisplaySha256') or prior.get('sourceSha256')
    if out.exists() and prior.get('displayEncoding')==encoding and source_hash==sha(src) and prior.get('sha256')==sha(out):return
    image=ImageOps.exif_transpose(Image.open(src)).convert('RGB');image.thumbnail((480,760))
    for width,height in [(480,760),(400,640),(350,560)]:
        image.thumbnail((width,height))
        for quality in [82,76,70,64,58]:
            buffer=io.BytesIO();image.save(buffer,format='JPEG',quality=quality,optimize=True,progressive=True)
            if buffer.tell()<=64*1024:
                out.write_bytes(buffer.getvalue());return
    raise ValueError(f'Source image could not meet display budget: {id}')
records=[]
for b in books:
    b.pop('coverDesignVersion',None)
    if b.get('coverSource') and b['cover'].endswith('.jpg') or b['id'] in existing['approved']:
        original=folder/f"retained/{b['id']}.jpg";original.parent.mkdir(exist_ok=True)
        if not original.exists():shutil.copyfile(root/b['cover'],original)
        display(original,root/b['cover'],b['id'])
        b['coverKind']='edition-cover' if 'standardebooks.org' in b.get('coverSource','') else ('title-page' if b.get('coverKind')=='title-page' or b['id'] in existing['titlePages'] else 'historical-cover')
        b['coverSource']=b.get('coverSource') or b['source']
        if not b.get('coverCredit'): b['coverCredit']=('Historical title page' if b['coverKind']=='title-page' else 'Historical source-edition cover')+' reproduced from the Project Gutenberg source EPUB. Original edition credits retained.'
        b['coverSha256']=sha(root/b['cover'])
        record=dict(old.get(b['id'],{}));record.update(id=b['id'],kind=b['coverKind'],file=b['cover'],source=b['coverSource'],sha256=b['coverSha256'],credit=b['coverCredit'],originalDisplaySha256=sha(original),displayEncoding=encoding,review='Retained credited edition art or visually reviewed historical source image; generated composites and uncertain modern jackets excluded. Resized from the preserved source image without added artwork.')
        if b.get('sourceFile'):record.update(sourceArchive=b['sourceFile'],sourceArchiveSha256=b['sourceSha256'])
        records.append(record)
    else:
        for k in ['coverSha256','coverCredit','coverSource','coverLicense','coverYear']:b.pop(k,None)
        b['cover']=None;b['coverKind']='unavailable'
        if b['id'] in visual['approved']:
            r=scans[str(b['id'])]
            assert r['status']=='visual-review' and r['year']<=1905
            src=root/r['file'];assert sha(src)==r['sourceSha256']
            out=root/f"public-books/covers/historical-{b['id']}.jpg"
            display(src,out,b['id'])
            b.update(cover=out.relative_to(root).as_posix(),coverKind='title-page' if b['id'] in visual.get('titlePages',[]) else 'historical-cover',coverYear=r['year'],coverSource=r['source'],coverSha256=sha(out))
            library=r['library'];library=', '.join(library) if isinstance(library,list) else library
            b['coverCredit']=('Historical title page' if b['coverKind']=='title-page' else 'Historical edition cover')+f" ({r['year']}). Scan: {library or 'Internet Archive contributing library'}, via Internet Archive."
            records.append(dict(r,kind=b['coverKind'],file=b['cover'],sha256=b['coverSha256'],credit=b['coverCredit'],displayEncoding=encoding,review='Exact work and author match; unrestricted historical scan, explicit public-domain statement, publication by 1905, contributor screening and visual approval.'))
# Individually inspected sources for the two books in the reported example.
manual=[(35080,'ticonderoga-n0.jpg','heroticonderoga00robirich','n0_w300.jpg',1898,'historical-cover','University of California Libraries'),(31670,'furness-title-page.jpg','adiscourseforti00furngoog','n3_w400.jpg',1852,'title-page','Harvard University')]
for id,file,identifier,page,year,kind,library in manual:
    b=next(b for b in books if b['id']==id);src=folder/file;out=root/f'public-books/covers/historical-{id}.jpg';display(src,out,id)
    b.update(cover=out.relative_to(root).as_posix(),coverKind=kind,coverYear=year,coverSource='https://archive.org/details/'+identifier,coverSha256=sha(out),coverCredit=f"{'Historical title page' if kind=='title-page' else 'Historical edition cover'} ({year}). Scan: {library}, via Internet Archive.")
    records=[r for r in records if r['id']!=id];records.append(dict(id=id,kind=kind,file=b['cover'],source=b['coverSource'],sourceImage=f'https://archive.org/download/{identifier}/page/{page}',sourceMetadata='https://archive.org/metadata/'+identifier,sourceSha256=sha(src),sha256=b['coverSha256'],credit=b['coverCredit'],displayEncoding=encoding,year=year,library=library,review='Individually matched title, author, publisher and year against the scan and its NOT_IN_COPYRIGHT metadata. Visually inspected original binding or title page; Google notice and library bookplate rejected.'))
counts={kind:sum(b['coverKind']==kind for b in books) for kind in ['historical-cover','title-page','edition-cover','unavailable']}
report=dict(markets=['India','US','UK','EU'],policy='No generated substitute covers. Historical scans take priority; existing credited CC0 edition artwork is identified as edition art. Missing or uncertain artwork remains unavailable. A historical binding is not a first-edition claim. Screening evidence is recorded per asset; no worldwide legal certification is implied.',counts=counts,records=sorted(records,key=lambda r:r['id']))
(root/'public-books/catalog.json').write_text(json.dumps(books,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
(root/'docs/cover-rights-review.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps(counts))
