// Popularity is source-snapshot download activity, never an invented reader rating.
const fs=require('node:fs'),path=require('node:path');
const folder=process.env.CATALOGUE_REVIEW_DIR||'research/expansion-10000';
const rows=JSON.parse(fs.readFileSync(folder+'/candidates.json'));
for(const row of rows){const file=path.join(folder,'rdf',row.id+'.rdf');const rdf=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';row.sourceDownloads=Number(/<pgterms:downloads[^>]*>(\d+)/.exec(rdf)?.[1]||0)}
rows.sort((a,b)=>Number(a.language!=='en')-Number(b.language!=='en')||b.sourceDownloads-a.sourceDownloads||a.id-b.id);
fs.writeFileSync(folder+'/candidates.json',JSON.stringify(rows));
fs.writeFileSync(folder+'/popularity-priority.json',JSON.stringify({basis:'Project Gutenberg metadata snapshot download counts; English first; permissions and edition review still required',top:rows.slice(0,50).map(({id,title,sourceDownloads})=>({id,title,sourceDownloads}))},null,2));
console.log('Prioritized '+rows.length+' candidates by source download activity.');
