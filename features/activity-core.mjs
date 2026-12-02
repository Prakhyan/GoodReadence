export function localDate(time){const d=new Date(time);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
export function splitDays(start,end){const result=[];let cursor=start;while(cursor<end){const next=new Date(cursor);next.setHours(24,0,0,0);const finish=Math.min(end,next.getTime());if(finish<=cursor)break;result.push({date:localDate(cursor),start:cursor,end:finish,activeMs:finish-cursor});cursor=finish}return result}
export function aggregate(sessions,now=Date.now()){
 const unique=new Map();for(const s of sessions){const previous=unique.get(s.id);if(!previous||s.activeMs>previous.activeMs)unique.set(s.id,s)}
 const days={},books={};for(const s of unique.values()){days[s.date]=(days[s.date]||0)+s.activeMs;books[s.bookId]=(books[s.bookId]||0)+s.activeMs}
 const qualified=Object.keys(days).filter(d=>days[d]>=300000).sort();let longest=0,run=0,previous=null;
 for(const date of qualified){const yesterday=new Date(date+'T12:00:00');yesterday.setDate(yesterday.getDate()-1);run=previous===localDate(yesterday)?run+1:1;longest=Math.max(longest,run);previous=date}
 let current=0,cursor=new Date(now);if(!qualified.includes(localDate(cursor)))cursor.setDate(cursor.getDate()-1);while(qualified.includes(localDate(cursor))){current++;cursor.setDate(cursor.getDate()-1)}
 const month=localDate(now).slice(0,7),week=new Date(now);week.setDate(week.getDate()-6);const since=localDate(week);
 return {days,books,current,longest,total:Object.values(days).reduce((a,b)=>a+b,0),today:days[localDate(now)]||0,weekly:Object.entries(days).filter(([d])=>d>=since).reduce((a,[,v])=>a+v,0),monthly:Object.entries(days).filter(([d])=>d.startsWith(month)).reduce((a,[,v])=>a+v,0)};
}
export function csv(sessions){const cell=value=>'"'+String(value??'').replace(/"/g,'""').replace(/^\s*[=+@\t\r-]/,"'$&")+'"';return '\ufeff'+[['Session ID','Book ID','Book title','Local date','Start','End','Active seconds'],...sessions.map(s=>[s.id,s.bookId,s.title,s.date,new Date(s.start).toISOString(),new Date(s.end).toISOString(),Math.round(s.activeMs/1000)])].map(row=>row.map(cell).join(',')).join('\r\n')}
