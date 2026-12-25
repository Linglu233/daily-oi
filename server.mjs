import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {parsePractice} from './public/core.mjs';
import {parseContestList,parsePublicProblem,parseContestDetail} from './public/competition.mjs';
const ROOT=path.dirname(fileURLToPath(import.meta.url));
const PORT=Number(process.env.DAILY_OI_PORT||19257);
const ORIGIN=`http://127.0.0.1:${PORT}`;
const DATA=process.env.DAILY_OI_DATA_DIR||path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share'),'DailyOI');
let syncRunning=false,lastSync=0,contestRunning=false,lastContest=0,lastProblem=0,lastContestDetail=0;
let contestFeed=JSON.parse(await fs.readFile(path.join(ROOT,'public','contests.json'),'utf8'));
try{const saved=JSON.parse(await fs.readFile(path.join(DATA,'contest-cache.json'),'utf8'));if(Array.isArray(saved.items)&&new Date(saved.fetchedAt)>new Date(contestFeed.fetchedAt))contestFeed=saved;}catch{} 
const officialTags=new Map(JSON.parse(await fs.readFile(path.join(ROOT,'public','luogu-tags.json'),'utf8')).tags.map(t=>[t.id,t]));
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
function reply(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
async function readBody(req){let size=0,chunks=[];for await(const b of req){size+=b.length;if(size>60e6)throw new Error('文件不能超过 60 MB。');chunks.push(b);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
 if(req.headers.host!==`127.0.0.1:${PORT}`){reply(res,403,{error:'只允许本机访问。'});return;}
 try{
 const u=new URL(req.url,ORIGIN);
 if(u.pathname.startsWith('/api/')){
  if((req.headers.origin&&req.headers.origin!==ORIGIN)||req.headers['x-dailyoi']!=='1'){reply(res,403,{error:'请从 Daily OI 本地页面操作。'});return;}
  if(u.pathname==='/api/contests'&&req.method==='GET'){
   if(u.searchParams.get('refresh')==='1'){
    if(contestRunning||Date.now()-lastContest<60000){reply(res,429,{error:'比赛刷新至少间隔 60 秒。'});return;}
    contestRunning=true;lastContest=Date.now();try{const items=new Map();for(let page=1;page<=3;page++){const r=await fetch('https://www.luogu.com.cn/contest/list?page='+page,{signal:AbortSignal.timeout(12000),redirect:'error'});if(!r.ok)throw new Error('洛谷返回 HTTP '+r.status);for(const c of parseContestList(await r.text()))items.set(c.id,c);if(page<3)await new Promise(r=>setTimeout(r,800));}contestFeed={fetchedAt:new Date().toISOString(),source:'https://www.luogu.com.cn/contest/list',pages:3,items:[...items.values()]};await fs.mkdir(DATA,{recursive:true});await fs.writeFile(path.join(DATA,'contest-cache.json'),JSON.stringify(contestFeed));}catch(e){reply(res,200,{...contestFeed,warning:'刷新失败，保留上次比赛目录：'+e.message});return;}finally{contestRunning=false;}
   }reply(res,200,contestFeed);return;
  }
  if(u.pathname==='/api/contest'&&req.method==='GET'){
   const id=u.searchParams.get('id')||'';if(!/^[1-9]\d{0,9}$/.test(id))throw new Error('比赛编号不正确。');if(Date.now()-lastContestDetail<10000){reply(res,429,{error:'比赛详情读取至少间隔 10 秒。'});return;}lastContestDetail=Date.now();const r=await fetch('https://www.luogu.com.cn/contest/'+id,{signal:AbortSignal.timeout(15000),redirect:'error'});if(!r.ok)throw new Error('洛谷返回 HTTP '+r.status+'，该比赛可能不公开。');reply(res,200,parseContestDetail(await r.text(),id));return;
  }
  if(u.pathname==='/api/problem'&&req.method==='GET'){
   const pid=(u.searchParams.get('pid')||'').trim().toUpperCase();if(!/^[PBU]\d{1,10}$/.test(pid))throw new Error('只支持 P/B/U 题号。');if(Date.now()-lastProblem<10000){reply(res,429,{error:'题目核验至少间隔 10 秒。'});return;}lastProblem=Date.now();const r=await fetch('https://www.luogu.com.cn/problem/'+pid,{signal:AbortSignal.timeout(15000),redirect:'error'});if(!r.ok)throw new Error('洛谷返回 HTTP '+r.status+'，未取得公开访问权限。');const q=parsePublicProblem(await r.text(),pid);if(q.officialTagIds.some(id=>[46,452].includes(id)))throw new Error('该题包含未接入的来源或主题标签。');q.tags=q.officialTagIds.map(id=>officialTags.get(id)?.name).filter(Boolean);reply(res,200,q);return;
  }
  if(u.pathname==='/api/health'&&req.method==='GET'){reply(res,200,{app:'DailyOI',version:1});return;}
  if(u.pathname==='/api/state'&&req.method==='GET'){
   try{reply(res,200,{state:JSON.parse(await fs.readFile(path.join(DATA,'state.json'),'utf8'))});}catch(e){if(e.code==='ENOENT')reply(res,200,{state:null});else throw new Error('本地数据文件无法读取，请检查备份。');}return;
  }
  if(u.pathname==='/api/state'&&req.method==='PUT'){
   const state=await readBody(req);if(state.version!==1||!state.profiles||typeof state.profiles!=='object')throw new Error('数据格式无效。');
   await fs.mkdir(DATA,{recursive:true});const dest=path.join(DATA,'state.json');
   try{await fs.copyFile(dest,path.join(DATA,'state.previous.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
   const temp=dest+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(temp,JSON.stringify(state,null,2));await fs.rename(temp,dest);reply(res,200,{ok:true});return;
  }
  if(u.pathname==='/api/sync'&&req.method==='GET'){
   const uid=u.searchParams.get('uid');if(!/^[1-9]\d{0,9}$/.test(uid||''))throw new Error('请输入正确的数字 UID。');
   if(syncRunning||Date.now()-lastSync<10000){reply(res,429,{error:'请稍后再同步（间隔至少 10 秒）。'});return;}
   syncRunning=true;lastSync=Date.now();try{
    const response=await fetch(`https://www.luogu.com.cn/user/${uid}/practice`,{signal:AbortSignal.timeout(18000),redirect:'error',headers:{'User-Agent':'DailyOI/1.0 (local learning app; public practice sync)','Accept':'text/html'}});
    if(!response.ok)throw new Error(`洛谷返回 HTTP ${response.status}。请稍后重试或手动导入。`);
    const html=await response.text();if(html.length>12e6)throw new Error('页面过大，已停止同步。');reply(res,200,parsePractice(html,uid));
   }finally{syncRunning=false;}return;
  }
  reply(res,404,{error:'接口不存在。'});return;
 }
 if(!['GET','HEAD'].includes(req.method)){reply(res,405,{error:'不支持的操作'});return;}
 const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));const target=path.resolve(ROOT,'public',file);
 if(!target.startsWith(path.join(ROOT,'public')+path.sep)){reply(res,403,{error:'访问被拒绝'});return;}
 const body=await fs.readFile(target);res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
 res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:body);
 }catch(e){reply(res,e.code==='ENOENT'?404:400,{error:e.name==='TimeoutError'?'同步超时，上次成功记录已保留。':e.message});}
});
function openBrowser(){if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',ORIGIN],{detached:true,stdio:'ignore',windowsHide:true}).unref();else if(process.platform==='darwin')spawn('open',[ORIGIN],{stdio:'ignore'}).unref();else spawn('xdg-open',[ORIGIN],{stdio:'ignore'}).unref();}
server.on('error',async e=>{if(e.code==='EADDRINUSE'){try{const r=await fetch(ORIGIN+'/api/health',{headers:{'X-DailyOI':'1'}});if((await r.json()).app==='DailyOI'){if(process.argv.includes('--open'))openBrowser();console.log('Daily OI 已经在运行。');process.exit(0);}}catch{}console.error(`端口 ${PORT} 被其他程序占用。请更改 DAILY_OI_PORT。`);}else console.error(e.message);process.exitCode=1;});
server.listen(PORT,'127.0.0.1',()=>{console.log(`\n  Daily OI 每日刷题\n  ${ORIGIN}\n  学习数据：${DATA}\n  关闭此窗口可停止服务。\n`);if(process.argv.includes('--open'))openBrowser();});
