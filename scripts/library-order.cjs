// Source covers lead; community average, rating count and title order each group.
module.exports=(a,b)=>{
 const score=b=>Number.isFinite(b.rating?.average)&&b.rating.count>0?b.rating.average:-1;
 const rank=require('../app/scripts/public-cover.js').priority;
 return rank(a)-rank(b)||score(b)-score(a)||(b.rating?.count||0)-(a.rating?.count||0)||a.title.localeCompare(b.title,'en')||a.id-b.id;
};
