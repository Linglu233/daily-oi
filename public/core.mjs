import {expandCatalog} from './catalog.mjs';
export const DAY=86400000;
export function normalizeId(raw){
 const s=String(raw??'').trim();
 if(/^AT_[a-z0-9_]+$/i.test(s))return 'AT_'+s.slice(3).toLowerCase();
 const t=s.toUpperCase();
 if(/^(?:[PBU]\d+|CF\d+[A-Z]\d*|UVA\d+|SP\d+|QOJ\d+|LOJ\d+)$/.test(t))return t;
 throw new Error('不支持的题号：'+s.slice(0,60));
}
export function parseIds(text){
 const tokens=String(text).split(/[\s,，;；、"'\[\]{}:：]+/).filter(Boolean), ids=[],rejected=[];
 for(const t of tokens){try{ids.push(normalizeId(t));}catch{rejected.push(t);}}
 return {ids:[...new Set(ids)],rejected};
}
export function dateKey(d=new Date()){const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;}
export function addDays(d,n){const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return dateKey(x);}
export function newProfile(uid,name=''){return {uid:String(uid),name:name||'洛谷用户 '+uid,sync:{passed:[],attempted:[],complete:false,status:'never',source:'',lastSuccess:null},plans:[],tasks:[],localAC:[],notes:{},mastery:{},reviews:[],events:[],contests:[],preferences:{excludeAttempted:true,minutes:60,days:[1,2,3,4,5],goal:'CSP-S',review:true}};}
export function reliable(sync,now=Date.now()){return !!(sync?.complete&&sync.lastSuccess&&now-new Date(sync.lastSuccess).getTime()<DAY&&sync.status==='ok');}
export function exclusions(p,{exceptTask=null}={}){return new Set([...(p.sync?.passed||[]),...(p.preferences?.excludeAttempted!==false?p.sync?.attempted||[]:[]),...(p.localAC||[]),...p.tasks.filter(t=>t.id!==exceptTask).map(t=>t.problemId)].map(normalizeId));}
export function eligible(p,bank,config,{exceptTask=null,manualIds=[]}={}){
 const excluded=exclusions(p,{exceptTask}),manual=new Set(manualIds.map(normalizeId));
 const trusted=reliable(p.sync);
 return bank.filter(q=>q.verificationStatus==='verified'&&!excluded.has(q.problemId)&&(trusted||manual.has(q.problemId))&&(config.nodeIds?.length?[...(q.nodeIds||[]),...(q.userNodeIds||[])].some(id=>config.nodeIds.includes(id)):(q.topics||[q.topic]).some(t=>config.topics.includes(t))&&(!config.knowledgeIds||config.knowledgeIds.includes(q.knowledgeId)||config.allowCatalog&&q.knowledgeId==='catalog'))&&q.difficulty===(Number(config.levels?.[q.topic]||config.level||3))&&q.estimatedMinutes<=Number(config.minutes||60)).sort((a,b)=>(a.order??0)-(b.order??0));
}
export function generatePlan(p,bank,config,options={}){
 if(!config.name?.trim()||!config.topics?.length)throw new Error('请填写计划名称并选择专题。');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(config.start)||!Number.isInteger(Number(config.count))||Number(config.count)<1||Number(config.count)>180)throw new Error('日期或任务数量不正确。');
 if(!config.days?.length||!config.days.every(x=>Number.isInteger(x)&&x>=0&&x<=6))throw new Error('请至少选择一个学习日。');
 const candidates=eligible(p,bank,config,options),n=Math.min(Number(config.count),candidates.length);
 if(!n)throw new Error(reliable(p.sync)?'符合专题、难度、时间与去重要求的题目不足。请扩充题库或明确调整设置。':'没有可靠且新鲜的完整历史记录。请同步、导入，或在计划中明确确认单题未做过。');
 const pid=crypto.randomUUID(),tasks=[];let date=config.start;
 for(let i=0;i<n;i++){
  while(!config.days.includes(new Date(date+'T12:00:00').getDay()))date=addDays(date,1);
  const q=candidates[i];tasks.push({id:crypto.randomUUID(),planId:pid,problemId:q.problemId,date,status:'尚未开始',minutes:0,createdAt:new Date().toISOString(),verification:reliable(p.sync)?'完整历史去重':'单题手动确认',passedAt:null});date=addDays(date,1);
 }
 return {plan:{id:pid,...config,createdAt:new Date().toISOString(),paused:false},tasks,shortage:Number(config.count)-n};
}
export function taskConflict(p,t){
 if(t.status==='已通过')return null;
 if((p.sync?.passed||[]).includes(t.problemId))return '洛谷历史已通过';
 if(p.preferences.excludeAttempted!==false&&(p.sync?.attempted||[]).includes(t.problemId))return '洛谷历史已尝试';
 if((p.localAC||[]).includes(t.problemId))return '本地已通过';
 if(p.tasks.some(x=>x.id!==t.id&&x.problemId===t.problemId))return '重复安排';
 return null;
}
export function mergeSync(previous,result){
 if(!result.complete||!Array.isArray(result.passed)||!Array.isArray(result.attempted))return {...previous,status:'error',error:result.error||'返回数据不完整；保留上次成功记录。'};
 const passed=[...new Set([...(previous.passed||[]),...result.passed.map(normalizeId)])];
 const attempted=[...new Set([...(previous.attempted||[]),...result.attempted.map(normalizeId)])].filter(x=>!passed.includes(x));
 return {...result,passed,attempted,status:'ok',complete:true,lastSuccess:new Date().toISOString(),error:null};
}
export function parsePractice(html,uid){
 const m=html.match(/<script\b[^>]*\bid=["']lentille-context["'][^>]*>([\s\S]*?)<\/script>/i);
 if(!m)throw new Error('页面未提供公开练习数据，可能需要登录或受到访问限制。请手动导入，不要提供 Cookie 或密码。');
 let c;try{c=JSON.parse(m[1]);}catch{throw new Error('公开页面数据解析失败。');}
 const d=c.data,u=d?.user;
 if(c.status!==200||String(u?.uid)!==String(uid)||!Array.isArray(d.passed)||!Array.isArray(d.submitted))throw new Error('公开页面结构改变或账号不匹配，无法确认完整性。');
 const passed=[...new Set(d.passed.map(x=>normalizeId(x.pid)))];
 const submitted=[...new Set(d.submitted.map(x=>normalizeId(x.pid)))];
 if(!Number.isInteger(u.passedProblemCount)||passed.length!==u.passedProblemCount)throw new Error(`已通过列表 ${passed.length} 题与公开总数 ${u.passedProblemCount} 不符，可能是统计延迟、分页或数据不完整。请稍后重试或导入完整题号。`);
 // 洛谷的 submitted 列表为未通过题；公开总提交题数可能与 passed 有统计延迟，不能用相减推断题号。
 // 仅接受当前 user.show 的完整数组协议；出现分页字段则拒绝。
 for(const obj of [d,c])if(Object.keys(obj).some(k=>/^(?:pagination|nextPage|hasMore|passedPage|submittedPage)$/i.test(k)&&obj[k]))throw new Error('检测到分页，当前同步器无法确认完整性，请导入完整题号。');
 if(Number.isInteger(u.submittedProblemCount)&&passed.length+submitted.filter(x=>!passed.includes(x)).length<u.submittedProblemCount)throw new Error('尝试题列表可能不完整，请导入完整记录。');
 return {uid:String(uid),name:u.name,passed,attempted:submitted.filter(x=>!passed.includes(x)),complete:true,source:`洛谷公开练习页 · user.show 完整数组 · AC 总数核对 ${passed.length}/${u.passedProblemCount}`,url:`https://www.luogu.com.cn/user/${uid}/practice`,fetchedAt:new Date().toISOString()};
}
export function statistics(p,range='all'){
 const now=dateKey(),cut=range==='week'?addDays(now,-6):range==='month'?addDays(now,-29):'0000-00-00';
 const done=p.tasks.filter(t=>t.passedAt&&t.passedAt.slice(0,10)>=cut),days=[...new Set(p.tasks.filter(t=>t.passedAt).map(t=>t.passedAt.slice(0,10)))].sort();
 let streak=0,cursor=days.includes(now)?now:addDays(now,-1);while(days.includes(cursor)){streak++;cursor=addDays(cursor,-1);}
 const tasks=p.tasks.filter(t=>t.date>=cut&&t.date<=now);
 return {done:done.length,days:days.length,streak,rate:tasks.length?Math.round(tasks.filter(t=>t.status==='已通过').length/tasks.length*100):0,independent:done.length?Math.round(done.filter(t=>t.method==='完全独立').length/done.length*100):0,minutes:done.reduce((n,t)=>n+Number(t.minutes||0),0),daysList:days};
}
export function validateBank(value){
 if(!Array.isArray(value)||!value.length||value.length>50000)throw new Error('题库必须是 1～50000 条题目的 JSON 数组。');
 const seen=new Set();return expandCatalog(value).map((q)=>{
 const id=normalizeId(q.problemId);if(!/^[PBU]\d+$/.test(id))throw new Error(id+' 不是洛谷本地 P/B/U 题');if(seen.has(id))throw new Error('题库中有重复题号：'+id);seen.add(id);
 if(/USACO|Codeforces|AtCoder|SPOJ|UVa|UVA|Topcoder|\bPOJ\b|\bHDU\b|OpenJudge|BSGS|离散对数|Pollard|大整数分解/i.test(q.title||'')||(q.tags||[]).some(t=>/USACO|Codeforces|AtCoder|SPOJ|UVa|UVA|Topcoder|\bPOJ\b|\bHDU\b|OpenJudge/i.test(t)))throw new Error(id+' 含有已排除的外站来源标记');
 for(const k of ['title','topic','selectionReason','postSummary'])if(typeof q[k]!=='string'||!q[k].trim())throw new Error(id+' 缺少 '+k);
 if(!Number.isInteger(q.difficulty)||q.difficulty<1||q.difficulty>8||!Number.isFinite(q.estimatedMinutes)||q.estimatedMinutes<1)throw new Error(id+' 难度或时长不正确');
 if(q.type==='U'&&(!q.publicProblemVerified||!q.acceptLanguages?.length))throw new Error(id+' 缺少公开 U 题可提交信息核验');
 for(const k of ['tags','prerequisites','learningObjectives','hints','thinkingPatterns','commonMistakes','selfCheck','relatedProblems'])if(!Array.isArray(q[k])||!q[k].length&&!(k==='relatedProblems'&&q.editorialStatus==='metadata-only'))throw new Error(id+' 缺少 '+k);
 if(q.editorialStatus==='metadata-only'&&(!['P','B','U'].includes(q.type)||q.flag!==5||q.localJudge!==true||!Array.isArray(q.officialTagIds)||!Number.isFinite(q.totalSubmit)||q.totalSubmit<0||!Number.isFinite(q.totalAccepted)||q.totalAccepted<0))throw new Error(id+' 的洛谷本地提交标志或目录来源不合法');
 if(q.editorialStatus!==undefined&&!['metadata-only','curated'].includes(q.editorialStatus))throw new Error(id+' 的教学编辑状态不合法');
 if(q.editorialStatus==='curated'&&(q.type!=='P'||q.flag!==5||q.localJudge!==true))throw new Error(id+' 的精选题洛谷本地来源不合法');
 if(!q.preLearning?.idea||!q.preLearning?.code||!q.preLearning?.complexity)throw new Error(id+' 缺少前置教学');
 if(q.verificationStatus!=='verified'||!q.source?.url||!q.source?.verifiedAt)throw new Error(id+' 尚未填写核验来源与时间');
 for(const r of q.relatedProblems){if(!r||typeof r.title!=='string'||r.url!==`https://www.luogu.com.cn/problem/${normalizeId(r.problemId)}`)throw new Error(id+' 的变式链接不合法');}
 if(q.source.url!==`https://www.luogu.com.cn/problem/${id}`||Number.isNaN(Date.parse(q.source.verifiedAt)))throw new Error(id+' 的核验来源不合法');
 if(q.url!==`https://www.luogu.com.cn/problem/${id}`)throw new Error(id+' 链接不正确');
 return {...q,problemId:id};});
}
export function parseHistoryFile(text,filename='history.txt'){
 text=String(text).replace(/^\ufeff/,'').trim();
 if(/\.json$/i.test(filename)){
  const obj=JSON.parse(text);if(!Array.isArray(obj.passed)||!Array.isArray(obj.attempted))throw new Error('JSON 需包含 passed 和 attempted 数组。');
  return {passed:[...new Set(obj.passed.map(normalizeId))],attempted:[...new Set(obj.attempted.map(normalizeId))],uid:obj.uid?String(obj.uid):null};
 }
 const lines=text.split(/\r?\n/).filter(x=>x.trim());
 const split=line=>{const result=[];let cell='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){result.push(cell.trim());cell='';}else cell+=c;}if(quoted)throw new Error('CSV 引号不匹配。');result.push(cell.trim());return result;};
 const header=lines.length?split(lines[0]).map(x=>x.toLowerCase()):[];
 const index=header.findIndex(x=>['problemid','pid','题号'].includes(x));
 if(index>=0){
  const statusIndex=header.findIndex(x=>['status','状态'].includes(x)),passed=[],attempted=[];
  for(const line of lines.slice(1)){const cells=split(line),id=normalizeId(cells[index]),status=statusIndex<0?'passed':String(cells[statusIndex]||'').trim().toLowerCase();
   if(['passed','ac','accepted','已通过','通过'].includes(status))passed.push(id);
   else if(['attempted','wa','tle','mle','re','ce','未通过','已尝试'].includes(status))attempted.push(id);
   else throw new Error('无法识别的 CSV 状态：'+status);
  }
  return {passed:[...new Set(passed)],attempted:[...new Set(attempted)]};
 }
 const parsed=parseIds(text);if(parsed.rejected.length)throw new Error('文件含有无法识别的题号：'+parsed.rejected.slice(0,8).join('、'));return {passed:parsed.ids,attempted:[]};
}
