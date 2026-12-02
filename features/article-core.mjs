export function validateUrl(value){
 let url;try{url=new URL(value)}catch{throw Error('Enter a complete website address beginning with https://.')}
 if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443')throw Error('Choose a public HTTPS address without a password or custom port.');
 const host=url.hostname.toLowerCase();if(host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.internal')||!host.includes('.')||/^\d+[.\d]*$/.test(host)||host.includes(':')||host.includes('['))throw Error('Local and private network addresses cannot be imported.');
 url.hash='';return url;
}
export const xml=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function epubFiles({title,author,content,source='',published='',license='',id='urn:uuid:'+crypto.randomUUID(),now=new Date()}){
 if(!title.trim()||!content.trim())throw Error('Give the article a title and some readable text.');
 const modified=now.toISOString().replace(/\.\d{3}Z$/,'Z'),attribution='<section><h2>Source</h2>'+(source?'<p>'+xml(source)+'</p>':'<p>Imported from text supplied by the reader.</p>')+(author?'<p>'+xml(author)+'</p>':'')+(published?'<p>Published '+xml(published)+'</p>':'')+(license?'<p>'+xml(license)+'</p>':'')+'<p>Saved '+xml(modified.slice(0,10))+' for personal reading.</p></section>';
 return {
  'mimetype':'application/epub+zip',
  'META-INF/container.xml':'<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  'EPUB/package.opf':'<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">'+xml(id)+'</dc:identifier><dc:title>'+xml(title)+'</dc:title><dc:creator>'+xml(author||'Not specified')+'</dc:creator><dc:language>en</dc:language>'+(source?'<dc:source>'+xml(source)+'</dc:source>':'')+(license?'<dc:rights>'+xml(license)+'</dc:rights>':'')+'<meta property="dcterms:modified">'+modified+'</meta></metadata><manifest><item id="article" href="article.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest><spine><itemref idref="article"/></spine></package>',
  'EPUB/nav.xhtml':'<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><h1>Contents</h1><ol><li><a href="article.xhtml">'+xml(title)+'</a></li></ol></nav></body></html>',
  'EPUB/article.xhtml':'<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>'+xml(title)+'</title></head><body><article><h1>'+xml(title)+'</h1>'+content+'</article>'+attribution+'</body></html>'
 };
}
