export function validateFont(bytes,size=bytes.byteLength){
 if(size>10*1024*1024||size<12)throw Error('Choose a complete font smaller than 10 MB.');
 const tag=String.fromCharCode(...bytes.slice(0,4));
 if(tag==='wOF2'){if(size<48||new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(8)!==size)throw Error('This WOFF2 font is incomplete.');return 'woff2'}
 if(tag==='OTTO')return 'otf';if(bytes[0]===0&&bytes[1]===1&&bytes[2]===0&&bytes[3]===0||tag==='true')return 'ttf';
 throw Error('Choose a valid TTF, OTF or WOFF2 font. Renaming another file does not make it a font.');
}
