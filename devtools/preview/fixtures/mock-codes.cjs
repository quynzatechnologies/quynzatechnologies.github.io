const {randomInt}=require('node:crypto');
const {products}=require('./mock-scenarios.cjs');
const alphabet='ABCDEFGHJKLMNPQRTUVWXYZ23456789';
const valid=(v,max)=>typeof v==='string' && !!v.trim() && Buffer.byteLength(v)<=max && !/[\u0000-\u001f\u007f]/.test(v);
const reply=(status,data)=>({status,data});
function createMockCodes(session,scenario={}){
 return {handle(url,method,body){
  const q=url.searchParams;if([...new Set(q.keys())].some(k=>q.getAll(k).length!==1))return reply(400,{error:'Entrada inválida'});
  if(method==='POST' && q.get('action')==='dates'){
   const b=body,validDate=v=>v===null || (typeof v==='string' && !v.startsWith('0000-') && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v+'T00:00:00Z')) && new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v);
   if ([...q.keys()].sort().join(',')!=='action,view' || !b || typeof b!=='object' || Array.isArray(b) || Object.keys(b).sort().join(',')!=='corrected_used_at,id,reason,sold_at,version' || typeof b.id!=='string' || !/^[1-9]\d{0,18}$/.test(b.id) || BigInt(b.id)>9223372036854775807n || typeof b.version!=='string' || !/^(0|[1-9]\d{0,18})$/.test(b.version) || BigInt(b.version)>9223372036854775807n || !validDate(b.sold_at) || !validDate(b.corrected_used_at) || typeof b.reason!=='string' || Buffer.byteLength(b.reason)>1000 || /[\u0000-\u001f\u007f]/.test(b.reason))return reply(400,{code:'CODE_DATES_INVALID'});
   if(scenario.codeDatesError)return reply(503,{code:'CODE_DATES_UNCONFIRMED'});
   const row=session.allCodes().find(x=>x.id===b.id);
   if(scenario.codeDatesConflict || !row || (row.version||'0')!==b.version)return reply(409,{code:'CODE_DATES_CONFLICT'});
   const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const colombia=x=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(x));
   const old=row.corrected_used_at||null,effective=b.corrected_used_at||(row.used_at?colombia(row.used_at):null);
   if ((!row.used&&b.corrected_used_at!==null) || (b.corrected_used_at!==old&&(!row.used||!row.used_at||!b.reason.trim())) || (b.sold_at&&b.sold_at>today) || (b.corrected_used_at&&(b.corrected_used_at>today||b.corrected_used_at<colombia(row.created_at))) || (b.sold_at&&effective&&b.sold_at>effective))return reply(400,{code:'CODE_DATES_INVALID'});
   if ((row.sold_at?row.sold_at.slice(0,10):null)!==b.sold_at || old!==b.corrected_used_at){if((row.sold_at?row.sold_at.slice(0,10):null)!==b.sold_at)row.sold_at=b.sold_at?b.sold_at+'T00:00:00.000Z':null;row.corrected_used_at=b.corrected_used_at;row.version=String(BigInt(row.version||'0')+1n);}
   return reply(200,{data:{id:b.id}});
  }
  if(method==='POST'){
   if([...q.keys()].some(k=>k!=='view') || !body || typeof body!=='object' || !['manual','generated'].includes(body.mode) || Object.keys(body).sort().join(',')!==(body.mode==='manual'?'code,equipment,mode,product,sold_at':'equipment,mode,product,sold_at') || !Object.hasOwn(products,body.product) || !valid(body.equipment,128) || (body.mode==='manual'&&!valid(body.code,256)) || !(body.sold_at===null || (typeof body.sold_at==='string' && /^\d{4}-\d{2}-\d{2}$/.test(body.sold_at) && Number.isFinite(Date.parse(body.sold_at+'T00:00:00Z')) && new Date(body.sold_at+'T00:00:00Z').toISOString().slice(0,10)===body.sold_at)))return reply(400,{error:'Entrada inválida'});
   for(let i=0;i<5;i++){
    const code=body.mode==='manual'?body.code:Array.from({length:10},()=>alphabet[randomInt(alphabet.length)]).join('');
    const result=session.addCode({code,product:body.product,equipment:body.equipment,sold_at:body.sold_at?body.sold_at+'T00:00:00.000Z':null});
    if(result==='code_conflict'&&body.mode==='generated')continue;
    if(result!=='created')return reply(409,{code:result==='code_conflict'?'CODE_CONFLICT':'EQUIPMENT_CONFLICT'});
    return reply(201,{data:{id:session.allCodes().find(x=>x.code===code).id,...(body.mode==='generated'?{generated_code:code}:{})}});
   }
   return reply(409,{code:'CODE_COLLISION_LIMIT'});
  }
  const action=q.get('action');
  if(action==='products' && [...q.keys()].every(k=>['view','action'].includes(k)))return reply(200,{data:Object.entries(products).map(([id,courses])=>({id,courses:[...courses].sort()}))});
  if(action!=='list' || [...q.keys()].some(k=>!['view','action','search','product','status','page','limit'].includes(k)))return reply(400,{error:'Entrada inválida'});
  const search=q.get('search')||'',product=q.get('product')||'',status=q.get('status')||'',page=q.get('page')||'1',limit=q.get('limit')||'20';
  if(Buffer.byteLength(search)>128||/[\u0000-\u001f\u007f]/.test(search)||!['','QMT-020','QLT-010'].includes(product)||!['','used','unused'].includes(status)||!(/^([1-9]\d{0,4}|100000)$/.test(page))||!['10','20','50'].includes(limit))return reply(400,{error:'Entrada inválida'});
  const all=session.allCodes(),filtered=all.filter(x=>x.equipment.toLowerCase().includes(search.toLowerCase())&&(!product||x.product===product)&&(!status||x.used===(status==='used'))).reverse();
  const items=filtered.slice((Number(page)-1)*Number(limit),Number(page)*Number(limit)).map(({id,equipment,product,used,created_at,sold_at,used_at,corrected_used_at,version})=>({id,equipment,product,masked_code:'••••••••',used,created_at,sold_at,used_at,corrected_used_at:corrected_used_at||null,version:version||'0'}));
  return reply(200,{data:{totals:{registered:all.length,unused:all.filter(x=>!x.used).length,used:all.filter(x=>x.used).length},total:filtered.length,page:Number(page),limit:Number(limit),items}});
 }};
}
module.exports={createMockCodes};
