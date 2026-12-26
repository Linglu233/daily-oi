import {SUMMARIES} from './summaries.mjs';
import {renderAtlas,renderCompetitions,nodeProblems,completedProblemIds,countCompleted} from './atlas-ui.mjs';
import {scheduleContest,contestCoversDate} from './competition.mjs';
import {TOPICS,SYLLABUS,KNOWLEDGE} from './knowledge.mjs';
import {dateKey,addDays,newProfile,normalizeId,parseIds,reliable,eligible,generatePlan,taskConflict,mergeSync,statistics,validateBank,parseHistoryFile,trainingStage,reorderPlan,migratePlanOrdering,DAY} from './core.mjs';
TOPICS.method='算法思想';
const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={home:'M3 10 12 3l9 7v10H4V10M9 20v-7h6v7',today:'M6 3v3m12-3v3M3 9h18M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2m3 9 3 3 5-6',book:'M3 4h6a4 4 0 0 1 3 2 4 4 0 0 1 3-2h6v15h-6a4 4 0 0 0-3 2 4 4 0 0 0-3-2H3V4m9 2v15',route:'M6 3v10a4 4 0 0 0 4 4h8m-4-4 4 4-4 4M3 3h6m6 0h6m-3 0v5',calendar:'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2m1-2v4m12-4v4M3 10h18m-13 4h1m6 0h1m-8 3h1m6 0h1',review:'M3 10a9 9 0 1 1 2 9M3 4v6h6m3-3v6l4 2',chart:'M4 3v18h17M8 17v-5m5 5V8m5 9V4',settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3m6 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',arrow:'M5 12h14m-5-5 5 5-5 5',plus:'M12 5v14M5 12h14',check:'M5 12l4 4L19 6',clock:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 4v6l4 2',shield:'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3m-4 9 3 3 5-6',sync:'M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5m-4 8a8 8 0 0 0 14 3l3-3m0 5v-5h-5',moon:'M20 15A9 9 0 0 1 9 4a8 8 0 1 0 11 11',sun:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8m0-6v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',external:'M14 3h7v7m0-7L10 14m0-10H4v16h16v-6',lock:'M6 10h12v11H6V10m3 0V6a3 3 0 0 1 6 0v4',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',user:'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M4 21v-3a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v3',close:'M6 6l12 12M6 18 18 6',fire:'M13 3c1 5-3 5-1 9 2-1 3-3 3-5 4 4 5 6 4 9-1 6-11 7-14 1C2 11 9 9 9 5c2 2 2 3 2 4 2-2 2-4 2-6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',info:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 8v6m0-10v1',code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18'};
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]||paths.info}"/></svg>`;
const btn=(label,action,cls='',extra='')=>`<button class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const tag=(text,cls='')=>`<span class="tag ${cls}">${esc(text)}</span>`;
const empty=(title,description,action='')=>`<div class="empty">${icon('book')}<h3>${esc(title)}</h3><p>${esc(description)}</p>${action}</div>`;
const lists=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
let atlasData=null,contestFeed=null,knowledgeMode='atlas',atlasUI={selected:null,query:'',tree:'all',category:'',problemPage:0},contestFilter='upcoming',contestBusy=false;
let state={version:1,activeUid:null,profiles:{},theme:'light',customBank:[]},bank=[],baseBank=[],difficulties=[],catalogManifest=null,bankPage=0,bankQuery='',view='home',selectedTask=null,selectedKnowledge=null,tab='learn',busy=false,serverAvailable=true,saveError='',loaded=false,pendingPlan=null,calendarDate=new Date(),calendarSelected=dateKey(),statsRange='all',knowledgeFilter='all',saveTimer,writeQueue=Promise.resolve(),toastTimer,closeAllowed=true;
const profile=()=>state.profiles[state.activeUid];
const problem=id=>bank.find(q=>q.problemId===id);
const task=()=>profile()?.tasks.find(t=>t.id===selectedTask);
const difficulty=n=>difficulties.find(d=>d.id===n)?.name||'未评级';
const when=s=>s?new Date(s).toLocaleString('zh-CN',{hour12:false}):'尚未成功同步';
const levelOptions=selected=>difficulties.filter(d=>d.id>0).map(d=>`<option value="${d.id}" ${Number(selected)===d.id?'selected':''}>${esc(d.name)}</option>`).join('');
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast')?.classList.remove('visible'),4200);}
async function api(url,options={}){const r=await fetch(url,{...options,headers:{'X-DailyOI':'1','Content-Type':'application/json',...options.headers}});let v;try{v=await r.json();}catch{throw new Error('本地服务响应无效。');}if(!r.ok)throw new Error(v.error||'请求失败');return v;}
function persist(){
 state.updatedAt=new Date().toISOString();let saved=true;
 try{localStorage.setItem('dailyoi-v1',JSON.stringify(state));}catch{saved=false;saveError='浏览器存储已满或被禁用，请立即导出备份。';}
 const snapshot=JSON.stringify(state);writeQueue=writeQueue.catch(()=>{}).then(()=>api('/api/state',{method:'PUT',body:snapshot})).then(()=>{serverAvailable=true;if(saved)saveError='';updateSaveStatus();}).catch(()=>{serverAvailable=false;saveError=saved?'本地服务未连接：已保存在当前浏览器，请在关闭前导出备份。':'保存失败：请立即导出备份并检查磁盘空间。';updateSaveStatus();});
 updateSaveStatus();
}
function updateSaveStatus(){const e=$('#save-status');if(e){e.textContent=saveError;e.hidden=!saveError;}}
function showModal(html,{wide=false,closable=true}={}){closeAllowed=closable;modal.className=wide?'wide':'';modal.innerHTML=html;if(!modal.open)modal.showModal();}
function closeModal(){if(closeAllowed)modal.close();}
const modalHeader=(title,description='',close=true)=>`<div class="modal-heading"><div><h2 id="modal-title">${esc(title)}</h2>${description?`<p class="subtitle">${esc(description)}</p>`:''}</div>${close?`<button class="icon-btn" data-action="close" aria-label="关闭">${icon('close')}</button>`:''}</div>`;
function activeTask(){const p=profile();if(!p)return null;return p.tasks.filter(t=>t.status!=='已通过'&&t.status!=='暂时跳过'&&!p.plans.find(x=>x.id===t.planId)?.paused).sort((a,b)=>a.date.localeCompare(b.date))[0]||p.tasks.filter(t=>t.status==='已通过').sort((a,b)=>b.passedAt.localeCompare(a.passedAt))[0]||null;}
function navigate(name){view=name;tab='learn';render();window.scrollTo(0,0);}
function heading(title,sub,action=''){return `<div class="page-heading"><div><div class="eyebrow">DAILY OI / 每日刷题</div><h1>${esc(title)}</h1>${sub?'<p class="subtitle">'+esc(sub)+'</p>':''}</div>${action}</div>`;}
function render(){
 document.body.classList.toggle('dark',state.theme==='dark');const p=profile(),s=p?statistics(p):{streak:0};
 const nav=[['home','home','学习首页'],['today','today','每日刷题'],['knowledge','book','算法知识库'],['route','route','学习路线'],['calendar','calendar','训练日历'],['review','review','错题与复习'],['contests','calendar','比赛训练'],['stats','chart','学习统计']];
 app.innerHTML=`<div id="save-status" class="storage-alert" ${saveError?'':'hidden'}>${esc(saveError)}</div><div class="layout"><aside class="sidebar"><div class="brand"><img src="/icon.svg" alt=""><span>每日刷题<small>DAILY OI</small></span></div><div class="nav-label">LEARNING SPACE</div><nav aria-label="主导航">${nav.map(([id,i,label])=>`<button class="nav-btn ${view===id?'active':''}" data-nav="${id}" title="${label}">${icon(i)}<span>${label}</span></button>`).join('')}</nav><div class="sidebar-bottom"><button class="nav-btn ${view==='settings'?'active':''}" data-nav="settings" title="设置">${icon('settings')}<span>设置与数据</span></button><div class="local-label">● 本地学习空间<br>每一天，都有新的进步。</div></div></aside><main class="main"><header class="topbar"><div class="breadcrumb">我的学习空间 <span class="muted"> / </span> ${nav.find(x=>x[0]===view)?.[2]||'设置与数据'}</div><div class="top-actions"><span class="streak">${icon('fire')} 连续学习 ${s.streak} 天</span><button class="icon-btn" data-action="theme" aria-label="切换深浅主题">${icon(state.theme==='dark'?'sun':'moon')}</button><button class="profile-btn" data-action="account"><span class="avatar">${esc((p?.name||'OI')[0].toUpperCase())}</span><span class="profile-name">${esc(p?.name||'绑定洛谷账号')}</span></button></div></header><div class="content">${!p?heading('欢迎来到每日刷题','绑定你的洛谷 UID，开始建立自己的算法学习路线。',btn('绑定账号','account','primary')):({home:renderHome,today:renderToday,knowledge:renderKnowledge,route:renderRoute,calendar:renderCalendar,review:renderReviews,contests:()=>renderCompetitions({feed:contestFeed,p:profile(),filter:contestFilter,busy:contestBusy}),stats:renderStats,settings:renderSettings}[view]||renderHome)()}</div></main></div>`;
}
function statsCards(){const p=profile(),s=statistics(p);return `<div class="grid stats-grid">${[['累计完成',s.done,'题','从真实训练记录累计','check'],['连续学习',s.streak,'天',`累计学习 ${s.days} 天`,'fire'],['独立完成率',s.independent,'%','通过方式：完全独立','chart'],['待复习',p.reviews.filter(r=>r.due<=dateKey()&&!r.done).length,'项','回忆、推导，再独立实现','review']].map(([label,n,unit,desc,i])=>`<div class="card stat"><div class="label">${label}<span class="stat-icon">${icon(i)}</span></div><div class="value">${n}<span>${unit}</span></div><small>${desc}</small></div>`).join('')}</div>`;}
function syncCard(){const p=profile(),s=p.sync;return `<div class="card"><div class="card-header"><h2>洛谷历史记录</h2>${tag(reliable(s)?'已完成去重核验':s.status==='error'?'同步异常':'等待核验',reliable(s)?'good':'warn')}</div><div class="row"><span class="avatar">${esc(p.name[0])}</span><div><h3>${esc(p.name)}</h3><small>UID ${esc(p.uid)} · 仅关联公开数据</small></div></div><div class="sync-numbers"><div><b>${s.lastSuccess?s.passed.length:'—'}</b><small>历史已通过</small></div><div><b>${s.lastSuccess?s.attempted.length:'—'}</b><small>尝试未通过</small></div></div><p class="sync-description">最近成功：${when(s.lastSuccess)}<br>${esc(s.error||s.source||'同步或导入完整历史，确保每道新题都未做过。')}</p><div class="row wrap">${btn(icon('sync')+(busy?'同步中…':'刷新历史'),'sync','small',busy?'disabled':'')}${btn('导入题号','import-history','small')}</div></div>`;}
function renderHome(){const cs=(profile().contests||[]).filter(c=>c.status==='已安排').sort((a,b)=>a.start.localeCompare(b.start)).slice(0,3);return renderTaskHome()+(cs.length?'<div class="card section-gap"><div class="card-header"><h2>接下来的比赛训练</h2><button class="btn small" data-nav="contests">比赛计划 →</button></div>'+cs.map(c=>'<div class="list-item"><div><p>'+esc(c.title)+'</p><small>'+when(c.start)+' · '+(c.mode==='virtual'?'模拟训练':'按比赛时间')+'</small></div>'+btn('记录 / 复盘','contest-record','small','data-id="'+c.id+'"')+'</div>').join('')+'</div>':'');}
function renderTaskHome(){const p=profile(),t=activeTask(),q=t&&problem(t.problemId),s=statistics(p),today=dateKey();return `${heading('每天一题，稳步向前。',`${new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'})} · 从理解出发，在实践中掌握。`,btn(icon('plus')+'创建学习计划','plan','primary'))}${statsCards()}<div class="grid grid2"><div class="card hero"><div class="row between"><span class="tag info">${t?'当前训练任务':'从一个小目标开始'}</span><span class="muted">${icon('code')}</span></div>${q?`<h2 class="hero-title">${esc(q.title)}</h2><div class="row wrap">${tag(q.problemId)}${tag(difficulty(q.difficulty),'d'+q.difficulty)}${tag(TOPICS[q.topic])}${tag(t.status,t.status==='已通过'?'good':'info')}</div>${q.editorialStatus!=="metadata-only"?`<p class="hero-desc">${esc(q.learningObjectives[0])}</p>`:""}<div class="hero-meta"><span>${icon('clock')} 预计 ${q.estimatedMinutes} 分钟</span><span>${icon('calendar')} ${esc(t.date)}</span><span>${icon('shield')} ${esc(taskConflict(p,t)||t.verification)}</span></div>${btn('继续学习 '+icon('arrow'),'open-task','primary',`data-id="${t.id}"`)}`:`<h2 class="hero-title">把刷过的题，变成掌握的知识。</h2><p class="hero-desc">选择一个专题，安排适合自己的节奏。做题前理解方法，通过后复盘思路，再用复习巩固。</p><div class="hero-meta"><span>${icon('book')} 前置知识</span><span>${icon('shield')} 历史去重</span><span>${icon('review')} 间隔复习</span></div>${btn('创建我的第一个计划 '+icon('arrow'),'plan','primary')}`}<div class="steps">${['理解知识','独立解题','总结思路','复习巩固'].map((x,i)=>`<div class="step ${i===0?'active':''}"><b>0${i+1}</b>${x}</div>`).join('')}</div></div>${syncCard()}</div><div class="grid grid2 section-gap"><div class="card"><div class="card-header"><h2>未来七天</h2><button class="tab blue" data-nav="calendar">查看日历 →</button></div><div class="week">${Array.from({length:7},(_,i)=>{const d=addDays(today,i),ts=p.tasks.filter(x=>x.date===d);return `<button class="week-day ${!i?'today':''}" data-action="calendar-day" data-id="${d}"><small>${['周日','周一','周二','周三','周四','周五','周六'][new Date(d+'T12:00:00').getDay()]}</small><div class="num">${Number(d.slice(-2))}</div><span class="dot ${ts.some(x=>x.status==='已通过')?'green':ts.length?'blue':''}"></span><br><small>${ts.length?ts.length+' 道训练':'休息 / 自习'}</small></button>`;}).join('')}</div><p class="footer-hint">蓝点为已安排训练，绿点为已完成。复习任务单独记录。</p></div><div class="card"><div class="card-header"><h2>知识掌握度</h2><button class="tab blue" data-nav="knowledge">知识库 →</button></div>${['basic','dp','ds','graph'].map(k=>{const ks=KNOWLEDGE.filter(x=>x.topic===k),score=Math.round(ks.reduce((n,x)=>n+Number(p.mastery[x.id]||0),0)/(ks.length*4)*100);return `<div class="mastery-item"><div class="row between"><span>${TOPICS[k]}</span><span class="muted">${score}%</span></div><progress value="${score}" max="100" aria-label="${TOPICS[k]}掌握度"></progress></div>`;}).join('')}<p class="footer-hint">掌握度来自自评，一次 AC 不代表熟练。</p></div></div><div class="grid grid2 section-gap"><div class="card"><div class="card-header"><h2>学习足迹</h2><small>最近 26 周</small></div>${heatmap(s.daysList)}<p class="footer-hint">${s.days?'已学习 '+s.days+' 天，继续保持自己的节奏。':'从第一道题开始，这里将留下你的学习足迹。'}</p></div><div class="card"><div class="card-header"><h2>最近完成</h2>${icon('check')}</div>${p.tasks.filter(x=>x.status==='已通过').sort((a,b)=>b.passedAt.localeCompare(a.passedAt)).slice(0,3).map(x=>`<div class="list-item"><div><p>${esc(problem(x.problemId)?.title||x.problemId)}</p><small>${esc(x.method)} · ${x.passedAt.slice(0,10)}</small></div>${btn('回顾','open-task','small',`data-id="${x.id}"`)}</div>`).join('')||empty('还没有完成记录','独立尝试、认真复盘，每一次训练都算数。')}</div></div>`;}
function heatmap(days){const set=new Set(days);return `<div class="heatmap" aria-label="学习热力图">${Array.from({length:182},(_,i)=>{const d=addDays(dateKey(),i-181);return `<div class="heat-cell ${set.has(d)?'done':''}" title="${d} ${set.has(d)?'已学习':'无完成记录'}"></div>`;}).join('')}</div>`;}
function codeBlock(code){return `<div class="code-box"><div class="code-head"><span>C++ · 通用模板</span>${btn('复制','copy-code','small')}</div><pre><code>${esc(code).replace(/\b(for|while|if|else|return|int|long|void|auto|vector|using)\b/g,'<span class="kw">$1</span>')}</code></pre></div>`;}
function noteEditor(key){const p=profile();return `<div class="field"><label for="personal-note">个人笔记 <small id="note-status">输入后自动保存 · 支持基础 Markdown</small></label><textarea id="personal-note" data-note="${esc(key)}" rows="7" placeholder="记录自己的思路、边界、踩坑和代码…">${esc(p.notes[key]||'')}</textarea></div><details><summary>预览笔记</summary><div class="note-preview" id="note-preview">${markdown(p.notes[key]||'暂无笔记。')}</div></details>`;}
function markdown(text){return esc(text).replace(/^### (.+)$/gm,'<h4>$1</h4>').replace(/^##? (.+)$/gm,'<h3>$1</h3>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>');}
function renderTaskLearning(q,k){
  if(q.editorialStatus==='metadata-only'){
    const nodes=(q.nodeIds||[]).map(id=>atlasData.nodes.find(n=>n.id===id)).filter(Boolean);
    return nodes.length?`<h3>相关知识点</h3><div class="chip-list">${nodes.map(n=>btn(esc(n.title),'atlas-node','small',`data-id="${esc(n.id)}"`)).join('')}</div>`:'';
  }
  return `<h3>${esc(k?.title||q.tags[0])}</h3><p>${esc(q.preLearning.idea)}</p>
    <h3>前置知识</h3><div class="chip-list">${q.prerequisites.map(x=>tag(x)).join('')}</div>
    ${k?`<h3>适用条件</h3><p>${esc(k.applies)}</p><h3>例子</h3><p>${esc(k.example)}</p>`:''}
    <h3>复杂度</h3><p>${esc(q.preLearning.complexity)}</p>${codeBlock(q.preLearning.code)}
    <h3>学习目标</h3>${lists(q.learningObjectives)}`;
}

function renderTaskSummary(p,t,q,k){
  if(t.status!=='已通过')return '<p class="muted">标记通过后解锁。</p>';
  const entry=SUMMARIES[q.problemId];
  const hasTeaching=q.editorialStatus!=='metadata-only';
  const link=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  const body=entry?`
    <h3>分析思路</h3><p>${esc(entry.idea)}</p>
    <h3>题型解构</h3><p>${esc(entry.model)}</p>
    <h3>处理手法</h3><p>${esc(entry.method)}</p>
    <small>${entry.source?link(entry.source,'参考题解'):link(q.url,'独立分析 · 题面')}</small>`
    :hasTeaching?`<h3>分析思路</h3><p>${esc(q.postSummary)}</p>
      <h3>题型解构</h3>${lists(q.thinkingPatterns)}<h3>处理手法</h3>${lists(q.commonMistakes)}`
    :q.difficulty>=8?'':link(`https://www.luogu.com.cn/problem/solution/${q.problemId}`,'查看洛谷题解');
  return body+(hasTeaching?`
    <details class="mt16"><summary>自测与变式</summary>
      ${q.selfCheck.map((x,i)=>`<label class="field">${esc(x)}<textarea rows="2" data-answer="${t.id}:${i}">${esc(p.notes['answer:'+t.id+':'+i]||'')}</textarea></label>`).join('')}
      ${q.relatedProblems.map(r=>`<p>${link(r.url,esc(r.problemId+' '+r.title))}</p>`).join('')}
      ${k?masteryControl(k):''}
    </details>`:'');
}

function renderToday(){
  const p=profile();
  const t=task()||activeTask();
  selectedTask=t?.id;
  const q=t&&problem(t.problemId);
  if(!q)return `${heading('每日刷题','',btn('创建计划','plan','primary'))}<div class="card"><p class="muted">暂无训练任务</p></div>`;
  const k=KNOWLEDGE.find(x=>x.id===q.knowledgeId);
  const conflict=taskConflict(p,t);
  const plan=p.plans.find(x=>x.id===t.planId);
  const hasHints=q.editorialStatus!=='metadata-only'&&q.hints.length>0;
  const tabs=[['learn','做题前学习'],...(hasHints?[['hints','提示']]:[]),['summary','AC 后总结'],['notes','个人笔记']];
  if(!tabs.some(([id])=>tab===id))tab='learn';
  const content={
    learn:()=>renderTaskLearning(q,k),
    hints:()=>q.hints.map((h,i)=>`<details><summary>提示 ${i+1}</summary><p>${esc(h)}</p></details>`).join(''),
    summary:()=>renderTaskSummary(p,t,q,k),
    notes:()=>noteEditor('problem:'+q.problemId)
  }[tab]();
  return `${heading('每日刷题',`${plan?.name||'学习计划'} · ${t.date}`,btn('查看学习路线','go-route'))}
    <div class="card task-info mb16">
      <div class="row between wrap">
        <div class="row wrap">${tag(q.problemId)}${tag(difficulty(q.difficulty),'d'+q.difficulty)}${tag(TOPICS[q.topic])}${tag(t.status,t.status==='已通过'?'good':'info')}</div>
        <small>${icon('clock')} 预计 ${q.estimatedMinutes} 分钟</small>
      </div>
      <h2 class="task-heading">${esc(q.title)}</h2>
      ${t.passedAt?`<small>${esc(t.passedAt.slice(0,10))} · ${esc(t.method)} · ${Number(t.minutes||0)} 分钟</small>`:''}
      ${conflict?`<div class="notice error">${esc(conflict)} ${btn('重新选题','replace','small',`data-id="${t.id}"`)}</div>`
        :t.status!=='已通过'&&!reliable(p.sync)&&t.verification!=='单题手动确认'?`<div class="notice warn">历史核验已过期 ${btn('确认本题未做过','confirm-task','small',`data-id="${t.id}"`)}</div>`:''}
      <div class="row wrap mt16">
        <a class="btn primary" href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">洛谷题面 ${icon('external')}</a>
        <select id="task-status" aria-label="当前任务状态" data-task="${t.id}">
          ${['尚未开始','正在学习','正在做题','遇到困难','已通过','暂时跳过'].map(x=>`<option ${t.status===x?'selected':''}>${x}</option>`).join('')}
        </select>
        ${t.status==='已通过'?btn('撤销本地 AC','undo-pass','small',`data-id="${t.id}"`):btn(icon('check')+'标记通过','pass','',`data-id="${t.id}" ${conflict?'disabled':''}`)}
        ${btn('加入复习','add-review','small',`data-id="${t.id}"`)}
      </div>
    </div>
    <div class="card task-study">
      <div class="tabs" role="tablist">
        ${tabs.map(([id,name])=>`<button role="tab" aria-selected="${tab===id}" class="tab ${tab===id?'active':''}" data-action="task-tab" data-id="${id}">${name}${id==='summary'&&t.status!=='已通过'?' '+icon('lock'):''}</button>`).join('')}
      </div>
      <div class="prose" role="tabpanel">${content}</div>
    </div>`;
}
function masteryControl(k){const m=Number(profile().mastery[k.id]||0);return `<div class="field"><label>知识自评 · ${esc(k.title)}</label><select data-mastery="${k.id}">${['未学习','学习中','初步理解','能够应用','熟练掌握'].map((x,i)=>`<option value="${i}" ${i===m?'selected':''}>${x}</option>`).join('')}</select><small>建议多次独立完成变式后再提高掌握度。</small></div>`;}
function renderKnowledge(){if(knowledgeMode==='legacy')return `<div class="row mb16">${btn('← 查看星图节点分类','go-atlas')}</div>`+renderLegacyKnowledge();return renderAtlas({atlas:atlasData,bank,p:profile(),ui:atlasUI,difficulty})+(atlasUI.selected?`<div class="card section-gap"><h2>本知识点个人笔记</h2>${noteEditor('knowledge:'+atlasUI.selected)}</div>`:'');}
function renderLegacyKnowledge(){const p=profile();if(selectedKnowledge){const k=KNOWLEDGE.find(x=>x.id===selectedKnowledge);if(k)return `${heading(k.title,'知识与前置依赖 · 原创教学笔记',btn('返回知识库','knowledge-back'))}<div class="grid grid2"><div class="card prose"><h3>核心思想</h3><p>${esc(k.idea)}</p><h3>前置依赖</h3><div class="chip-list">${k.prerequisites.map(x=>tag(x)).join('')}</div><h3>适用与不适用</h3><p>${esc(k.applies)}</p><h3>示例</h3><p>${esc(k.example)}</p><h3>复杂度</h3><p>${esc(k.complexity)}</p>${codeBlock(k.code)}<h3>常见错误</h3>${lists(k.mistakes)}<h3>自测</h3>${lists(k.check)}<p><a href="https://oi-wiki.org/" target="_blank" rel="noopener noreferrer">延伸阅读：OI Wiki ↗</a></p>${noteEditor('knowledge:'+k.id)}</div><div class="card"><h2>学习状态</h2>${masteryControl(k)}<h3>已核验练习</h3>${bank.filter(q=>q.knowledgeId===k.id).map(q=>`<div class="list-item"><div><p><a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${q.problemId} ${esc(q.title)}</a></p><small class="d${q.difficulty}">${esc(difficulty(q.difficulty))}</small></div></div>`).join('')}</div></div>`;}
return `${heading('算法知识库','先理解原理，再用练习检验。当前有 '+KNOWLEDGE.length+' 个完整知识单元。')}<div class="filters"><select id="knowledge-filter" aria-label="筛选专题"><option value="all">全部专题</option>${Object.entries(TOPICS).map(([id,n])=>`<option value="${id}" ${id===knowledgeFilter?'selected':''}>${n}</option>`).join('')}</select></div><div class="knowledge-grid">${KNOWLEDGE.filter(k=>knowledgeFilter==='all'||k.topic===knowledgeFilter).map(k=>`<div class="card knowledge-card">${tag(TOPICS[k.topic],'info')}<h3>${k.title}</h3><p>前置：${esc(k.prerequisites.join(' · '))}</p><div class="row full between"><small>${['未学习','学习中','初步理解','能够应用','熟练掌握'][Number(p.mastery[k.id]||0)]}</small><small>${bank.filter(q=>q.knowledgeId===k.id).length} 道练习</small></div><progress value="${Number(p.mastery[k.id]||0)}" max="4" aria-label="${k.title}掌握度"></progress>${btn('打开知识单元 '+icon('arrow'),'open-knowledge','small',`data-id="${k.id}"`)}</div>`).join('')}</div><div class="card section-gap"><h2>完整专题目录</h2><p class="subtitle">目录可用于规划；未出现在上方的知识点尚未编写完整教学单元，不参与自动选题。</p>${Object.entries(SYLLABUS).map(([id,items])=>`<details><summary>${TOPICS[id]} · ${items.length} 项</summary><div class="chip-list mt16">${items.map(x=>tag(x)).join('')}</div></details>`).join('')}</div>`;}
function taskTable(tasks){const p=profile();return tasks.length?`<div class="table-scroll"><table><thead><tr><th>日期</th><th>训练题</th><th>难度</th><th>训练阶段</th><th>状态 / 核验</th><th>操作</th></tr></thead><tbody>${tasks.map(t=>{const q=problem(t.problemId),c=taskConflict(p,t);return `<tr><td>${esc(t.date)}</td><td class="title-cell"><b>${esc(t.problemId)}</b><br>${esc(q?.title||'题目内容未导入')}</td><td class="d${q?.difficulty||0}">${esc(difficulty(q?.difficulty))}</td><td>${tag(t.trainingStageLabel||trainingStage(q||{}).label,(t.trainingStage||trainingStage(q||{}).key)==='template'?'info':'')}</td><td>${tag(c||t.status,c?'warn':t.status==='已通过'?'good':'')}<br><small>${esc(t.verification)}</small></td><td><div class="row">${btn('学习','open-task','small',`data-id="${t.id}"`)}${t.status!=='已通过'?btn('调整','edit-task','small',`data-id="${t.id}"`):''}</div></td></tr>`;}).join('')}</tbody></table></div>`:empty('该日期没有训练','可以休息，也可以在学习路线中调整任务日期。');}
function renderRoute(){const p=profile();return renderTaskRoute()+'<div class="card section-gap"><div class="card-header"><h2>比赛与模拟训练安排</h2><button class="btn small" data-nav="contests">选择洛谷比赛 →</button></div>'+((p.contests||[]).length?p.contests.map(c=>'<div class="list-item"><div><p>'+esc(c.date)+' · '+esc(c.title)+'</p><small>'+esc(p.plans.find(pl=>pl.id===c.planId)?.name||'独立比赛计划')+' · '+esc(c.status)+'</small></div>'+btn('复盘记录','contest-record','small','data-id="'+c.id+'"')+'</div>').join(''):'<p class="subtitle">还没有比赛安排。可以加入即将开始的比赛，或安排历史赛模拟。</p>')+'</div>';}
function renderTaskRoute(){const p=profile();return `${heading('学习路线','',btn(icon('plus')+'创建计划','plan','primary'))}${p.plans.length?p.plans.map(pl=>{const ts=p.tasks.filter(t=>t.planId===pl.id).sort((a,b)=>a.date.localeCompare(b.date)),done=ts.filter(t=>t.status==='已通过').length;return `<div class="card mb16"><div class="card-header"><div><div class="row wrap"><h2>${esc(pl.name)}</h2>${pl.paused?tag('已暂停','warn'):tag('进行中','info')}</div><p class="subtitle">${pl.topics.map(x=>TOPICS[x]).join(' / ')} · ${done}/${ts.length} 道完成 · 每日 ${pl.minutes} 分钟 · ${esc(pl.goal||'系统学习')}</p></div><div class="row wrap">${btn('优化顺序并排期','optimize-plan','small',`data-id="${pl.id}"`)}${btn(pl.paused?'恢复':'暂停','pause-plan','small',`data-id="${pl.id}"`)}${btn('顺延至下个学习日','delay-plan','small',`data-id="${pl.id}"`)}</div></div><progress value="${done}" max="${ts.length||1}" aria-label="计划进度"></progress><div class="mt16">${taskTable(ts)}</div></div>`;}).join(''):`<div class="card">${empty('还没有学习计划','',btn('创建学习计划','plan','primary'))}</div>`}<div class="card section-gap"><h2>知识依赖与训练阶段</h2>${['数组与循环 → 前缀和 / 排序 → 二分与贪心','递归 → DFS / BFS → 记忆化搜索','状态与转移 → 线性 DP → 背包 DP → 区间 / 树形 DP','前缀和与位运算 → 树状数组；集合与树 → 并查集','图遍历与堆 → 最短路；并查集与贪心 → 最小生成树'].map((x,i)=>`<div class="route-node"><h3>0${i+1} · ${x.split(' → ')[0]}</h3><p>${esc(x)}</p></div>`).join('')}</div>${adaptation()}`;}
function adaptation(){const p=profile(),recent=p.tasks.filter(t=>t.status==='已通过').sort((a,b)=>b.passedAt.localeCompare(a.passedAt)).slice(0,3);if(recent.length<3)return '';const independent=recent.every(t=>t.method==='完全独立');const help=recent.filter(t=>['参考代码','尚未理解','阅读题解后独立实现'].includes(t.method)).length>=2;if(!independent&&!help)return '';return `<div class="notice"><b>学习建议</b><br>${independent?'最近三题均独立完成，可以考虑为下一份计划提高一级难度。':'最近几题较依赖题解，建议先回到前置知识，安排基础难度或复习。'} ${btn('按建议创建新计划','plan','small')}</div>`;}
function renderCalendar(){return renderTrainingCalendar()+renderContestDay(calendarSelected);}
function renderTrainingCalendar(){const p=profile(),y=calendarDate.getFullYear(),m=calendarDate.getMonth(),first=new Date(y,m,1),start=new Date(y,m,1-((first.getDay()+6)%7));return `${heading('训练日历','新题与复习分别记录，未完成任务始终保留。')}<div class="card"><div class="calendar-head"><h2>${y} 年 ${m+1} 月</h2><div class="row">${btn(icon('left'),'month-prev','small','aria-label="上个月"')}${btn('本月','month-now','small')}${btn(icon('right'),'month-next','small','aria-label="下个月"')}<input type="month" id="calendar-month" value="${y}-${String(m+1).padStart(2,'0')}" aria-label="跳转年月"></div></div><div class="calendar">${['一','二','三','四','五','六','日'].map(x=>`<div class="calendar-label">周${x}</div>`).join('')}${Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);const key=dateKey(d),ts=p.tasks.filter(t=>t.date===key),rs=p.reviews.filter(r=>r.due===key&&!r.done);return `<button class="calendar-cell ${key===dateKey()?'today':''} ${d.getMonth()!==m?'faded':''}" data-action="calendar-day" data-id="${key}" aria-label="${key}，${ts.length} 道训练，${rs.length} 项复习"><span>${d.getDate()}</span>${ts.slice(0,2).map(t=>tag((t.status==='已通过'?'✓ ':'')+t.problemId,t.status==='已通过'?'good':'info')).join('')}${ts.length>2?`<small>另 ${ts.length-2} 项</small>`:''}${rs.length?tag('复习 '+rs.length,'warn'):''}${(p.contests||[]).filter(c=>contestCoversDate(c,key)&&c.status!=='已取消').slice(0,1).map(c=>`<span class="tag contest-cal-tag">比赛 · ${esc(c.mode==='virtual'?'模拟':'正式')}</span>`).join('')}</button>`;}).join('')}</div></div><div class="card section-gap"><div class="card-header"><h2>${calendarSelected} 的任务</h2></div>${taskTable(p.tasks.filter(t=>t.date===calendarSelected))}${p.reviews.filter(r=>r.due===calendarSelected).map(r=>`<div class="list-item"><span>${tag('复习','warn')} ${esc(r.problemId)} · ${r.done?'已完成':r.mode}</span>${btn('前往复习','go-review','small')}</div>`).join('')}</div>`;}
function renderReviews(){const p=profile(),pending=p.reviews.filter(r=>!r.done).sort((a,b)=>a.due.localeCompare(b.due));return `${heading('错题与复习','不是多做一遍，而是再独立想清楚一次。',btn('手动添加复习','review-new'))}<div class="notice">默认间隔：1、3、7、14、30 天。复习允许使用旧题，单独统计，不计入每日新题。</div>${pending.length?pending.map(r=>{const q=problem(r.problemId);return `<div class="card review-card"><div class="row between wrap"><div class="row wrap">${tag('复习','warn')}${tag(r.problemId)}${tag(r.due<=dateKey()?'待复习':'已安排',r.due<=dateKey()?'warn':'')}${tag('第 '+(Number(r.step||0)+1)+' 轮')}</div><small>${r.due}</small></div><h3>${esc(q?.title||r.problemId)}</h3><p class="subtitle">${esc(r.mode)} · 错因：${esc(r.reason)}</p><div class="row wrap mt16"><a class="btn small" href="https://www.luogu.com.cn/problem/${encodeURIComponent(r.problemId)}" target="_blank" rel="noopener noreferrer">去洛谷复习 ↗</a>${btn('完成本轮','review-done','primary small',`data-id="${r.id}"`)}${btn('延期 1 天','review-delay','small',`data-id="${r.id}"`)}</div></div>`;}).join(''):`<div class="card">${empty('复习队列很清爽','遇到困难时随时添加，或在通过后将需要巩固的题加入复习。')}</div>`}<div class="card section-gap"><h2>最近复习记录</h2>${p.events.filter(e=>e.type==='review').slice(-10).reverse().map(e=>`<div class="list-item"><span>${esc(e.problemId)} · ${esc(e.mode)}</span><small>${esc(e.date)}</small></div>`).join('')||'<p class="subtitle">还没有完成的复习记录。</p>'}</div>`;}
function renderStats(){const cs=(profile().contests||[]).filter(c=>c.status==='已完成');return renderTaskStats()+'<div class="card section-gap"><h2>比赛训练（独立统计）</h2><p class="subtitle">累计完成 '+cs.length+' 场 · 记录用时 '+cs.reduce((n,c)=>n+Number(c.minutes||0),0)+' 分钟 · 手动记录独立完成 '+cs.reduce((n,c)=>n+Number(c.solved||0),0)+' 题。比赛题不计入每日新题数量。</p></div>';}
function renderTaskStats(){const p=profile(),s=statistics(p,statsRange),cut=statsRange==='week'?addDays(dateKey(),-6):statsRange==='month'?addDays(dateKey(),-29):'0000',done=p.tasks.filter(t=>t.passedAt&&t.passedAt.slice(0,10)>=cut),reviews=p.events.filter(e=>e.type==='review'&&e.date>=cut),bar=(label,n,max)=>`<div class="bar-row"><span>${esc(label)}</span><progress value="${n}" max="${max||1}" aria-label="${esc(label)} ${n}"></progress><span class="text-right">${n}</span></div>`;return `${heading('学习统计','只记录真实发生的学习，每一点进步都有迹可循。')}<div class="filters">${[['week','最近 7 天'],['month','最近 30 天'],['all','全部记录']].map(([id,name])=>btn(name,'stats-range',statsRange===id?'primary':'',`data-id="${id}"`)).join('')}</div><div class="grid stats-grid">${[['已完成训练',s.done,'题'],['任务完成率',s.rate,'%'],['独立解题率',s.independent,'%'],['训练用时',s.minutes,'分钟']].map(([label,n,u])=>`<div class="card stat"><div class="label">${label}</div><div class="value">${n}<span>${u}</span></div></div>`).join('')}</div><div class="grid grid-equal"><div class="card"><h2>难度分布</h2>${difficulties.filter(d=>d.id>0).map(d=>bar(d.name,done.filter(t=>problem(t.problemId)?.difficulty===d.id).length,done.length)).join('')}</div><div class="card"><h2>通过方式与题解依赖</h2>${['完全独立','少量提示','阅读题解后独立实现','参考代码','尚未理解'].map(x=>bar(x,done.filter(t=>t.method===x).length,done.length)).join('')}<p class="footer-hint">复习完成 ${reviews.length} 轮；当前待复习 ${p.reviews.filter(r=>!r.done&&r.due<=dateKey()).length} 项。</p><h3 class="mt16">错因记录</h3>${['知识不足','算法识别','状态设计','复杂度','边界','实现','审题'].map(x=>bar(x,p.reviews.filter(r=>r.reason===x&&r.createdAt.slice(0,10)>=cut).length,p.reviews.length)).join('')}</div></div><div class="card section-gap"><h2>掌握度变化</h2>${p.events.filter(e=>e.type==='mastery'&&e.date>=cut).slice(-15).reverse().map(e=>`<div class="list-item"><span>${esc(KNOWLEDGE.find(k=>k.id===e.key)?.title||atlasData?.nodes.find(n=>n.id===e.key)?.title||e.key)} · ${['未学习','学习中','初步理解','能够应用','熟练掌握'][e.value]}</span><small>${esc(e.date)}</small></div>`).join('')||empty('等待第一条自评','到知识库中记录理解状态，之后可在这里查看变化。')}</div>`;}
function renderSettings(){const p=profile();return `${heading('设置与数据','你的账号、学习偏好和本地资料，都由你管理。')}<div class="grid grid-equal"><div>${syncCard()}<div class="card section-gap"><h2>学习偏好</h2><form id="preferences-form"><div class="field"><label>每日可用时间（分钟）</label><input name="minutes" type="number" min="10" max="480" value="${p.preferences.minutes}" required></div><div class="field"><label>目标竞赛</label><select name="goal">${['CSP-J','CSP-S','NOIP','NOI','系统学习'].map(x=>`<option ${p.preferences.goal===x?'selected':''}>${x}</option>`).join('')}</select></div><label class="checkbox"><input type="checkbox" name="excludeAttempted" ${p.preferences.excludeAttempted?'checked':''}>每日新题排除已尝试但未通过的题</label><label class="checkbox"><input type="checkbox" name="review" ${p.preferences.review?'checked':''}>非独立通过后，自动加入复习</label><div class="form-footer"><button class="btn primary" type="submit">保存偏好</button></div></form></div></div><div><div class="card"><h2>本地备份与恢复</h2><p class="subtitle">备份包含全部已绑定账号的计划、历史、笔记、复习与自定义题库。请妥善保管。</p><div class="row wrap mt16">${btn(icon('download')+'导出完整备份','export-backup')}${btn('恢复备份','restore-backup')}${btn('导出学习记录 CSV','export-records')}</div><p class="footer-hint">本机数据：%LOCALAPPDATA%\DailyOI\state.json<br>另保留上一版 state.previous.json。浏览器也会保存副本。<br>备份恢复前会展示账号与记录数量，并先下载当前备份。</p></div><div class="card section-gap"><div class="card-header"><h2>可扩展题库</h2>${tag('已完成 '+countCompleted(bank,completedProblemIds(p))+' / '+bank.length,'info')}</div><p class="subtitle">内置 ${bank.length} 道洛谷本地题目，其中 ${bank.filter(q=>q.editorialStatus==='curated').length} 道带逐题原创总结、${bank.filter(q=>q.editorialStatus==='metadata-only').length} 道为官方元数据目录（个性化教学尚未编辑）；另有 ${KNOWLEDGE.length} 个完整知识单元。可按题号、题名和标签分页搜索。</p><div class="row wrap mt16">${btn('导出完整题库','export-bank')}${btn('导入题库 JSON','import-bank')}${btn('查看题库清单','show-bank')}</div><p class="footer-hint">只接受字段完整、标明核验来源的题目。导入按题号更新，已完成的学习记录会保留。自定义内容的真实性需由维护者核验。</p></div><div class="card section-gap"><h2>账号与外观</h2><p class="subtitle">关联 UID 用于读取公开记录，不等同于洛谷登录或所有权验证。无需密码与 Cookie。</p><div class="row wrap mt16">${btn('切换 / 绑定其他账号','account')}${btn('切换深色 / 浅色','theme')}</div><p class="footer-hint">每个 UID 有独立学习档案；同一 Windows 用户下的本地资料不提供访问隔离。</p></div><div class="card section-gap"><h2>关于每日刷题</h2><p class="subtitle">Daily OI 1.3 · 模板递进与日期排期<br>无需注册，无付费 API。学习内容和已保存记录可离线使用；同步与洛谷做题需要网络。<br>不内置在线判题或 AI 教练，不收集密码。</p></div></div></div>`;}
function accountDialog(){const first=!profile();showModal(`<img class="bind-logo" src="/icon.svg" alt="">${modalHeader(first?'让学习，从你的起点开始。':'绑定 / 切换洛谷账号',first?'填写你的洛谷 UID，建立属于自己的本地学习空间。':'不同 UID 的历史、计划和笔记分别保存。',!first)}${Object.values(state.profiles).length?`<div class="field"><label>已有本地档案</label><div class="chip-list">${Object.values(state.profiles).map(p=>btn(esc(p.name)+' · '+esc(p.uid),'switch-account','small',`data-id="${esc(p.uid)}"`)).join('')}</div></div>`:''}<form id="bind-form"><div class="field"><label for="bind-uid">洛谷 UID</label><input id="bind-uid" name="uid" inputmode="numeric" pattern="[1-9][0-9]{0,9}" placeholder="例如：个人主页 /user/ 后面的数字" required autofocus><small>打开洛谷个人主页，复制网址末尾的数字。每个人都填写自己的 UID。</small></div><div class="field"><label for="bind-name">本地显示名称（选填）</label><input id="bind-name" name="name" maxlength="40" placeholder="你希望如何被称呼"></div><label class="checkbox"><input type="checkbox" name="sync" checked>绑定后同步公开过题记录</label><div class="bind-points"><span>${icon('shield')} 不需要密码 / Cookie</span><span>${icon('lock')} 学习资料保存在本机</span></div><div class="notice">这里关联的是公开账号记录，不验证账号所有权。同步受限时，可手动导入完整题号继续使用。</div><p class="form-error" id="form-error"></p><div class="form-footer"><button class="btn primary full" type="submit">${first?'建立学习空间':'绑定并切换'} ${icon('arrow')}</button></div></form>`,{closable:!first});}
async function syncHistory(){if(busy)return;const p=profile();if(!p)return;busy=true;render();toast('正在读取洛谷公开练习页…');try{const result=await api('/api/sync?uid='+encodeURIComponent(p.uid));p.name=result.name||p.name;p.sync=mergeSync(p.sync,result);persist();toast(`同步成功：${p.sync.passed.length} 道 AC，${p.sync.attempted.length} 道尝试未通过。`);}catch(e){p.sync={...p.sync,status:'error',error:e.message};persist();toast(e.message);}finally{busy=false;render();}}
function importHistoryDialog(){const p=profile();showModal(`${modalHeader('导入完整过题记录','支持粘贴题号、文本 / CSV 文件，或含 passed、attempted 数组的 JSON。')}<form id="history-form"><div class="field"><label>读取文件（可选）</label><input type="file" id="history-file" accept=".txt,.csv,.json,text/plain,application/json,text/csv"><small>JSON 格式：{"passed":["P1001"],"attempted":["P1002"]}；CSV 可使用 problemId,status 表头，状态为 passed 或 attempted；纯题号文本默认读入已通过列表。</small></div><div class="field"><label>全部已通过题号</label><textarea name="passed" id="history-passed" placeholder="P1001 P1048 CF4A AT_abc001_a" rows="4">${esc(p.sync.passed.join(' '))}</textarea></div><div class="field"><label>全部已尝试但未通过题号</label><textarea name="attempted" id="history-attempted" rows="3" placeholder="不同题号用空格、逗号或换行分隔">${esc(p.sync.attempted.join(' '))}</textarea></div><label class="checkbox"><input type="checkbox" name="complete" required>我确认这两份列表是当前账号完整的历史记录（确无记录时允许留空）</label><p class="subtitle">导入与已保存题号合并，不会因漏填删除已知 AC。手动声明完整性会标记为“用户导入”。</p><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary" type="submit">核验题号并导入</button></div></form>`,{wide:true});}
function planDialog(nodeId=''){
  const p=profile();
  pendingPlan=null;
  const atlasMode=Boolean(nodeId);
  const coverage=new Map(atlasData.coverage.map(item=>[item.nodeId,item.total]));
  showModal(`${modalHeader('创建学习计划')}
    <form id="plan-form" class="plan-form">
      <div class="form-grid plan-fields">
        <label class="field wide">计划名称
          <input name="name" maxlength="60" value="${esc(atlasMode?atlasData.nodes.find(n=>n.id===nodeId)?.title+'专项计划':'我的算法进阶计划')}" required>
        </label>
        <label class="field">开始日期<input name="start" type="date" value="${dateKey()}" required></label>
        <label class="field">题数<input name="count" type="number" min="1" max="180" value="7" required></label>
        <label class="field">每日分钟<input name="minutes" type="number" min="10" max="480" value="${p.preferences.minutes}" required></label>
        <label class="field">难度上限<select name="targetLevel" id="plan-target-level">${levelOptions(4)}</select></label>
      </div>
      <fieldset class="plan-section">
        <legend>学习日</legend>
        <div class="plan-days">
          ${['一','二','三','四','五','六','日'].map((d,i)=>{
            const day=(i+1)%7;
            return `<label><input name="days" type="checkbox" value="${day}" ${p.preferences.days.includes(day)?'checked':''}><span>周${d}</span></label>`;
          }).join('')}
        </div>
      </fieldset>
      <fieldset class="plan-section">
        <legend>训练范围</legend>
        <div class="plan-modes">
          <label><input type="radio" name="planMode" value="topics" ${atlasMode?'':'checked'}><span>按专题</span></label>
          <label><input type="radio" name="planMode" value="atlas" ${atlasMode?'checked':''}><span>按星图节点</span></label>
        </div>
        <div id="plan-topics" ${atlasMode?'hidden':''}>
          <div class="plan-choices">
            ${Object.entries(TOPICS).map(([id,name])=>`<label><input type="checkbox" name="topics" value="${id}" ${id==='dp'?'checked':''}><span>${esc(name)}</span></label>`).join('')}
          </div>
          <details class="plan-options" id="plan-topic-options">
            <summary>起点与知识点</summary>
            <div class="plan-topics">
              ${Object.entries(TOPICS).map(([id,name])=>`
                <section class="plan-topic" data-topic="${id}">
                  <label class="field">${esc(name)}起点难度<select name="level-${id}">${levelOptions(3)}</select></label>
                  <div class="chip-list">
                    ${KNOWLEDGE.filter(k=>k.topic===id).map(k=>`<label class="checkbox"><input type="checkbox" name="knowledge" value="${k.id}" checked>${esc(k.title)}</label>`).join('')}
                  </div>
                </section>`).join('')}
            </div>
          </details>
        </div>
        <div id="plan-atlas" ${atlasMode?'':'hidden'}>
          <div class="form-grid">
            <label class="field">搜索节点<input type="search" id="plan-node-search" placeholder="输入知识点名称"></label>
            <label class="field">起点难度<select name="startLevel" id="plan-start-level">${levelOptions(3)}</select></label>
          </div>
          <div class="plan-nodes">
            ${atlasData.categories.map(c=>`
              <section data-node-group>
                <h3>${c.tree==='beginner'?'入门':'进阶'} · ${esc(c.name)}</h3>
                ${atlasData.nodes.filter(n=>n.category===c.id).map(n=>`<label data-plan-node><input type="checkbox" name="atlasNodeIds" value="${n.id}" ${n.id===nodeId?'checked':''}><span>${esc(n.title)}</span><small>${coverage.get(n.id)||0} 题</small></label>`).join('')}
              </section>`).join('')}
          </div>
          <small id="plan-node-count"></small>
          <p id="plan-node-empty" class="muted" hidden>未找到节点</p>
        </div>
      </fieldset>
      <details class="plan-options">
        <summary>更多设置</summary>
        <label class="field">目标竞赛
          <select name="goal">${['CSP-J','CSP-S','NOIP','NOI','系统学习'].map(x=>`<option ${p.preferences.goal===x?'selected':''}>${x}</option>`).join('')}</select>
        </label>
      </details>
      ${reliable(p.sync)?'':`
        <details class="plan-options">
          <summary>历史未核验 · 手动确认题号</summary>
          <label class="field">题号<textarea name="manualIdsText" rows="2" placeholder="例如 P1048 P1002"></textarea></label>
          <label class="checkbox"><input name="confirmManual" type="checkbox">以上题目均未通过、尝试或安排</label>
        </details>`}
      <p class="form-error" id="form-error" role="alert"></p>
      <div class="form-footer">
        ${btn('取消','close','','type="button"')}
        <button class="btn primary" type="submit">预览计划 ${icon('arrow')}</button>
      </div>
    </form>`,{wide:true});
  modal.scrollTop=0;
  updatePlanChoices($('#plan-form'));
}

function updatePlanChoices(form){
  const atlasMode=form.elements.planMode.value==='atlas';
  $('#plan-topics').hidden=atlasMode;
  $('#plan-atlas').hidden=!atlasMode;
  form.querySelectorAll('[data-topic]').forEach(topic=>{
    topic.hidden=!form.querySelector('input[name="topics"][value="'+topic.dataset.topic+'"]').checked;
  });
  $('#plan-topic-options').hidden=!form.querySelector('input[name="topics"]:checked');
  $('#plan-node-count').textContent='已选 '+form.querySelectorAll('input[name="atlasNodeIds"]:checked').length+' 个节点';
}

function filterPlanNodes(query){
  const keyword=query.trim().toLowerCase();
  let found=false;
  for(const group of $('#plan-atlas').querySelectorAll('[data-node-group]')){
    const category=group.querySelector('h3').textContent.toLowerCase();
    const nodes=Array.from(group.querySelectorAll('[data-plan-node]'));
    for(const node of nodes)node.hidden=!category.includes(keyword)&&!node.textContent.toLowerCase().includes(keyword);
    group.hidden=nodes.every(node=>node.hidden);
    found||=!group.hidden;
  }
  $('#plan-node-empty').hidden=found;
}

function previewPlan(config,manualIds,form){
  const result=generatePlan(profile(),bank,config,{manualIds});
  pendingPlan={config,manualIds,form};
  showModal(`${modalHeader('预览计划',`${result.tasks.length} 道 · 每日 ${config.minutes} 分钟 · ${config.goal}`)}
    ${result.shortage?`<p class="notice warn">符合条件 ${result.tasks.length} 道，还差 ${result.shortage} 道。</p>`:''}
    <div class="preview-list plan-preview">
      ${result.tasks.map(t=>{
        const q=problem(t.problemId);
        return `<div class="list-item plan-row">
          <time datetime="${esc(t.date)}">${esc(t.date)}</time>
          <span><small>${esc(t.problemId)}</small> ${esc(q?.title)}</span>
          <div class="row wrap">${tag(difficulty(q?.difficulty),'d'+q?.difficulty)}${tag(t.trainingStageLabel)}${t.verification==='单题手动确认'?tag('手动确认','warn'):''}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="form-footer">${btn('返回修改','edit-plan')}${btn('创建计划','commit-plan','primary')}</div>`,{wide:true});
  modal.scrollTop=0;
}

function readPlan(form,fd){
  const atlasMode=fd.get('planMode')==='atlas';
  const nodeIds=atlasMode?fd.getAll('atlasNodeIds'):[];
  const topics=atlasMode
    ?[...new Set(atlasData.nodes.filter(n=>nodeIds.includes(n.id)).map(n=>n.topic))]
    :fd.getAll('topics');
  if(atlasMode&&!nodeIds.length)throw new Error('请选择至少一个星图节点。');
  if(!topics.length)throw new Error('请选择至少一个专题。');
  const checkedKnowledge=new Set(fd.getAll('knowledge'));
  const knowledgeIds=KNOWLEDGE.filter(k=>atlasMode||!topics.includes(k.topic)||checkedKnowledge.has(k.id)).map(k=>k.id);
  if(!atlasMode&&!KNOWLEDGE.some(k=>topics.includes(k.topic)&&knowledgeIds.includes(k.id))&&
    topics.some(topic=>KNOWLEDGE.some(k=>k.topic===topic)))throw new Error('请选择至少一个知识点。');
  const levels=Object.fromEntries(topics.map(topic=>[topic,Number(fd.get('level-'+topic))]));
  const config={
    name:String(fd.get('name')).trim(),start:fd.get('start'),count:Number(fd.get('count')),
    minutes:Number(fd.get('minutes')),days:fd.getAll('days').map(Number),topics,levels,
    level:Number(fd.get('startLevel')),targetLevel:Number(fd.get('targetLevel')),difficultyMode:'progressive',
    knowledgeIds,goal:fd.get('goal'),nodeIds,allowCatalog:knowledgeIds.length===KNOWLEDGE.length
  };
  const manual=parseIds(String(fd.get('manualIdsText')||''));
  if(manual.rejected.length)throw new Error('无效题号：'+manual.rejected.join('、'));
  if(manual.ids.length&&!fd.has('confirmManual'))throw new Error('请确认填写的题目均未做过。');
  previewPlan(config,manual.ids,form);
}
function passDialog(id){const p=profile(),t=p.tasks.find(x=>x.id===id);if(!t)return;const c=taskConflict(p,t);if(c){toast('发现历史冲突，请先更换题目。');return;}if(!reliable(p.sync)&&t.verification!=='单题手动确认'){toast('历史核验已过期，请先同步或明确确认本题未做过。');return;}showModal(`${modalHeader('记录通过')}<form id="pass-form" data-task="${id}"><div class="field"><label>通过方式</label><select name="method">${['完全独立','少量提示','阅读题解后独立实现','参考代码','尚未理解'].map(x=>`<option>${x}</option>`).join('')}</select></div><div class="field"><label>实际用时（分钟）</label><input name="minutes" type="number" min="1" max="1440" value="${problem(t.problemId)?.estimatedMinutes||60}" required></div><label class="checkbox"><input type="checkbox" name="review" ${p.preferences.review?'checked':''}>非独立通过时，加入间隔复习</label><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary" type="submit">保存并解锁总结</button></div></form>`);}
function reviewDialog(problemId=''){showModal(`${modalHeader('添加复习','旧题用于巩固，独立于每日新题。')}<form id="review-form"><div class="form-grid"><div class="field"><label>洛谷题号</label><input name="problemId" value="${esc(problemId)}" placeholder="例如 P1048" required></div><div class="field"><label>复习日期</label><input name="due" type="date" value="${addDays(dateKey(),1)}" required></div><div class="field"><label>主要错因</label><select name="reason">${['知识不足','算法识别','状态设计','复杂度','边界','实现','审题'].map(x=>`<option>${x}</option>`).join('')}</select></div><div class="field"><label>复习方式</label><select name="mode">${['回忆思想','重新推导','独立重写','变式练习'].map(x=>`<option>${x}</option>`).join('')}</select></div></div><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary">加入复习</button></div></form>`);}
function addReview(id,{due=addDays(dateKey(),1),reason='知识不足',mode='独立重写'}={}){const p=profile();if(p.reviews.some(r=>r.problemId===id&&!r.done))return false;p.reviews.push({id:crypto.randomUUID(),problemId:id,due,reason,mode,step:0,done:false,createdAt:new Date().toISOString()});return true;}
function editTaskDialog(id){const t=profile().tasks.find(x=>x.id===id);if(!t)return;showModal(`${modalHeader('调整任务',t.problemId+' · '+(problem(t.problemId)?.title||''))}<form id="edit-task-form" data-task="${id}"><div class="field"><label>训练日期</label><input name="date" type="date" value="${t.date}" required></div><div class="row wrap">${btn('更换同专题相同难度题','replace','',`data-id="${id}"`)}${btn('与前一未完成任务交换日期','move-earlier','small',`data-id="${id}"`)}</div><p class="subtitle">替换再次进行完整去重；没有可靠历史时请先同步或导入。原题若需保留，可先加入复习。</p><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary">保存日期</button></div></form>`);}
function download(name,content,type='application/json'){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function exportBackup(){download('DailyOI-备份-'+dateKey()+'.json',JSON.stringify(state,null,2));}
function chooseFile(accept,handler){const e=document.createElement('input');e.type='file';e.accept=accept;e.addEventListener('change',async()=>{if(!e.files[0])return;try{if(e.files[0].size>60e6)throw new Error('文件过大，最多 60 MB。');await handler(await e.files[0].text());}catch(error){toast(error.message);}});e.click();}
function validateBackup(s){
 if(!s||s.version!==1||!s.profiles||typeof s.profiles!=='object'||Array.isArray(s.profiles))throw new Error('备份格式或版本不受支持。');
 const uids=Object.keys(s.profiles);if(uids.length>100||uids.some(x=>!/^[1-9]\d{0,9}$/.test(x)))throw new Error('账号数据不正确。');
 if(s.activeUid!==null&&!uids.includes(String(s.activeUid)))throw new Error('当前账号不存在于备份。');
 if(s.customBank?.length)validateBank(s.customBank);
 for(const p of Object.values(s.profiles)){p.contests??=[];if(!Array.isArray(p.contests))throw new Error('比赛档案格式不正确。');for(const c of p.contests)if(!/^[a-zA-Z0-9_-]{1,80}$/.test(c.id)||!Number.isInteger(c.contestId)||c.url!==`https://www.luogu.com.cn/contest/${c.contestId}`||Number.isNaN(Date.parse(c.start))||Number.isNaN(Date.parse(c.end))||!['已安排','已完成','已跳过','已取消'].includes(c.status))throw new Error('比赛记录无效。');}
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d));
 const validUuid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id);
 for(const [uid,p] of Object.entries(s.profiles)){
  if(String(p.uid)!==uid||typeof p.name!=='string'||!p.name||!p.sync||!p.preferences||!p.notes||typeof p.notes!=='object'||!p.mastery||typeof p.mastery!=='object')throw new Error('档案缺少必要字段。');
  for(const k of ['plans','tasks','localAC','reviews','events'])if(!Array.isArray(p[k])||p[k].length>100000)throw new Error('档案数组格式不正确：'+k);
  for(const k of ['passed','attempted'])if(!Array.isArray(p.sync[k])||p.sync[k].some(x=>normalizeId(x)!==x))throw new Error('历史题号不规范。');
  if(p.localAC.some(x=>normalizeId(x)!==x)||!Array.isArray(p.preferences.days)||!p.preferences.days.length||p.preferences.days.some(x=>!Number.isInteger(x)||x<0||x>6))throw new Error('偏好或本地题号不正确。');
  if(typeof p.preferences.excludeAttempted!=='boolean'||typeof p.preferences.review!=='boolean'||!Number.isFinite(p.preferences.minutes)||p.preferences.minutes<10||p.preferences.minutes>480)throw new Error('学习偏好不正确。');
  if(Object.values(p.notes).some(x=>typeof x!=='string')||Object.values(p.mastery).some(x=>!Number.isInteger(x)||x<0||x>4))throw new Error('笔记或掌握度格式不正确。');
  const plans=new Set();for(const pl of p.plans){if(!validUuid(pl.id)||plans.has(pl.id)||typeof pl.name!=='string'||!Array.isArray(pl.topics)||!pl.topics.length||pl.topics.some(x=>!TOPICS[x]))throw new Error('计划结构不正确。');plans.add(pl.id);}
  const taskIds=new Set();for(const t of p.tasks){if(!validUuid(t.id)||taskIds.has(t.id)||!plans.has(t.planId)||!validDate(t.date)||normalizeId(t.problemId)!==t.problemId||!['尚未开始','正在学习','正在做题','遇到困难','已通过','暂时跳过'].includes(t.status))throw new Error('任务结构不正确。');taskIds.add(t.id);if(t.status==='已通过'&&(typeof t.passedAt!=='string'||Number.isNaN(Date.parse(t.passedAt))))throw new Error('通过记录缺少有效日期。');}
  for(const r of p.reviews)if(!validUuid(r.id)||normalizeId(r.problemId)!==r.problemId||!validDate(r.due)||!Number.isInteger(r.step)||r.step<0||r.step>4||typeof r.createdAt!=='string')throw new Error('复习记录不正确。');
  for(const e of p.events)if(!e||typeof e.type!=='string'||!validDate(e.date))throw new Error('学习事件不正确。');
 }
 return {...s,theme:s.theme==='dark'?'dark':'light',customBank:s.customBank||[]};
}
async function restoreBackup(text){const restored=validateBackup(JSON.parse(text));const count=Object.values(restored.profiles).reduce((n,p)=>n+p.tasks.length,0);showModal(`${modalHeader('确认恢复本地资料','恢复会替换当前应用内的全部账号档案。')}<div class="notice">备份包含 ${Object.keys(restored.profiles).length} 个账号、${count} 条训练记录。<br>备份时间：${esc(restored.updatedAt?when(restored.updatedAt):'未知')}<br>继续时将先下载当前资料备份。</div><div class="form-footer">${btn('取消','close')}${btn('备份当前资料并恢复','commit-restore','primary')}</div>`);window.pendingRestore=restored;}
function openTask(id){selectedTask=id;const t=task();if(!t){toast('任务不存在。');return;}view='today';tab='learn';render();window.scrollTo(0,0);}
async function action(name,id,el){const p=profile();switch(name){
 case 'go-atlas':knowledgeMode='atlas';selectedKnowledge=null;navigate('knowledge');break;
 case 'go-legacy':knowledgeMode='legacy';selectedKnowledge=null;navigate('knowledge');break;
 case 'atlas-node':atlasUI.selected=id;atlasUI.problemPage=0;knowledgeMode='atlas';navigate('knowledge');break;
 case 'atlas-back':atlasUI.selected=null;render();break;
 case 'atlas-prev':atlasUI.problemPage=Math.max(0,atlasUI.problemPage-1);render();break;
 case 'atlas-next':atlasUI.problemPage=Math.min(Math.max(0,Math.ceil(nodeProblems(bank,id).length/50)-1),atlasUI.problemPage+1);render();break;
 case 'atlas-plan':planDialog(id);break;
 case 'public-problem':publicProblemDialog(id);break;
 case 'contest-refresh':await refreshContests();break;
 case 'contest-link':showModal(`${modalHeader('读取公开洛谷比赛','输入比赛链接或编号，核验公开元数据后再安排。')}<form id="contest-link-form"><div class="field"><label>比赛链接或编号</label><input name="link" placeholder="例如 https://www.luogu.com.cn/contest/373991" required></div><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary" type="submit">核验比赛信息</button></div></form>`);break;
 case 'contest-add':contestDialog(Number(id));break;
 case 'contest-record':contestRecordDialog(id);break;
 case 'contest-cancel':{const c=p.contests.find(x=>x.id===id);if(c){c.status='已取消';persist();render();toast('已取消本地比赛安排，已有任务日期保留，可在路线中调整。');}break;}
 case 'close':closeModal();break;
 case 'theme':state.theme=state.theme==='dark'?'light':'dark';persist();render();break;
 case 'account':accountDialog();break;
 case 'switch-account':if(state.profiles[id]){state.activeUid=id;selectedTask=null;selectedKnowledge=null;persist();modal.close();closeAllowed=true;render();}break;
 case 'sync':await syncHistory();break;
 case 'import-history':importHistoryDialog();break;
 case 'plan':planDialog();break;
 case 'edit-plan':if(pendingPlan){
   const {form}=pendingPlan;
   showModal(modalHeader('创建学习计划'),{wide:true});
   modal.append(form);
   modal.scrollTop=0;
   form.elements.name.focus();
   pendingPlan=null;
 }break;
 case 'commit-plan':if(pendingPlan){const r=generatePlan(p,bank,pendingPlan.config,{manualIds:pendingPlan.manualIds});p.plans.push(r.plan);p.tasks.push(...r.tasks);p.preferences.days=r.plan.days;p.preferences.minutes=r.plan.minutes;p.preferences.goal=r.plan.goal;pendingPlan=null;persist();modal.close();view='route';render();toast('计划已创建。');}break;
 case 'open-task':closeModal();openTask(id);break;
 case 'go-route':navigate('route');break;
 case 'task-tab':tab=id;render();break;
 case 'copy-code':{const code=el.closest('.code-box').querySelector('code').textContent;try{await navigator.clipboard.writeText(code);toast('通用模板已复制。');}catch{toast('复制受浏览器限制，请选中代码手动复制。');}break;}
 case 'pass':passDialog(id);break;
 case 'undo-pass':{const t=p.tasks.find(x=>x.id===id);if(t){t.status='正在做题';t.passedAt=null;t.method=null;if(!p.tasks.some(x=>x.problemId===t.problemId&&x.status==='已通过'))p.localAC=p.localAC.filter(x=>x!==t.problemId);persist();render();toast('已撤销本地 AC，洛谷历史 AC 仍然保留。');}break;}
 case 'confirm-task':{const t=p.tasks.find(x=>x.id===id);if(!t||taskConflict(p,t))throw new Error('此题有历史冲突，不能确认为新题。');showModal(`${modalHeader('确认这道题从未做过',t.problemId+' · '+(problem(t.problemId)?.title||''))}<div class="notice warn">历史核验当前不可用。继续即表示你确认此题此前没有通过、尝试或在其他计划安排。记录将明确标记为单题手动确认。</div><div class="form-footer">${btn('取消','close')}${btn('我确认此题从未做过','commit-confirm','primary',`data-id="${id}"`)}</div>`);break;}
 case 'commit-confirm':{const t=p.tasks.find(x=>x.id===id);if(t&&!taskConflict(p,t)){t.verification='单题手动确认';persist();modal.close();render();}break;}
 case 'add-review':{const t=p.tasks.find(x=>x.id===id);if(t)reviewDialog(t.problemId);break;}
 case 'review-new':reviewDialog();break;
 case 'go-review':navigate('review');break;
 case 'review-done':{const r=p.reviews.find(x=>x.id===id);if(!r)break;p.events.push({type:'review',problemId:r.problemId,date:dateKey(),mode:r.mode});const intervals=[1,3,7,14,30];r.step=Number(r.step||0)+1;if(r.step>=intervals.length){r.step=4;r.done=true;toast('五轮复习已完成。');}else{r.due=addDays(dateKey(),intervals[r.step]);r.mode=['回忆思想','重新推导','独立重写','变式练习'][Math.min(r.step,3)];toast('已记录，下一轮：'+r.due);}persist();render();break;}
 case 'review-delay':{const r=p.reviews.find(x=>x.id===id);if(r){r.due=addDays(r.due,1);persist();render();}break;}
 case 'open-knowledge':knowledgeMode='legacy';selectedKnowledge=id;navigate('knowledge');break;
 case 'knowledge-back':selectedKnowledge=null;render();break;
 case 'optimize-plan':{const result=reorderPlan(p,bank,id);persist();render();toast('已按难度和模板顺序重排 '+result.taskCount+' 道未完成题目，并更新具体日期。');break;}
 case 'pause-plan':{const pl=p.plans.find(x=>x.id===id);if(pl){pl.paused=!pl.paused;if(!pl.paused)migratePlanOrdering(p,bank);persist();render();}break;}
 case 'delay-plan':{const pending=p.tasks.filter(t=>t.planId===id&&t.status!=='已通过').sort((a,b)=>a.date.localeCompare(b.date));if(!pending.length){toast('没有待顺延任务。');break;}const first=pending[0].date<dateKey()?dateKey():pending[0].date;reorderPlan(p,bank,id,{fromDate:addDays(first,1)});persist();render();toast('已顺延至后续学习日，并避开已有任务和比赛。');break;}
 case 'edit-task':editTaskDialog(id);break;
 case 'move-earlier':{const t=p.tasks.find(x=>x.id===id),ts=p.tasks.filter(x=>x.planId===t.planId&&x.status!=='已通过').sort((a,b)=>a.date.localeCompare(b.date)),i=ts.findIndex(x=>x.id===id);if(i<1)throw new Error('已经是最早的未完成任务。');const prev=ts[i-1];[t.date,prev.date]=[prev.date,t.date];persist();modal.close();render();toast('已交换日期。');break;}
 case 'replace':{const t=p.tasks.find(x=>x.id===id),q=t&&problem(t.problemId);if(!q)break;const config={topics:[q.topic],level:q.difficulty,minutes:Math.max(q.estimatedMinutes,p.plans.find(x=>x.id===t.planId)?.minutes||60)};const c=eligible(p,bank,config,{exceptTask:t.id}).find(x=>x.problemId!==q.problemId&&x.knowledgeId===q.knowledgeId);if(!c)throw new Error('没有同知识目标、同难度且通过去重的新题。请同步历史、扩充题库或明确调整计划。');showModal(`${modalHeader('确认替换任务','同知识目标、相同难度，再次核验历史。')}<div class="notice">${esc(q.problemId+' '+q.title)}<br>↓<br><b>${esc(c.problemId+' '+c.title)}</b><br>${esc(difficulty(c.difficulty))} · ${esc(c.learningObjectives[0])}</div><div class="form-footer">${btn('取消','close')}${btn('确认替换','commit-replace','primary',`data-id="${t.id}" data-new="${c.problemId}"`)}</div>`);break;}
 case 'commit-replace':{const t=p.tasks.find(x=>x.id===id),q=t&&problem(t.problemId),next=el.dataset.new,c=eligible(p,bank,{topics:[q.topic],level:q.difficulty,minutes:480},{exceptTask:t.id}).find(x=>x.problemId===next&&x.knowledgeId===q.knowledgeId);if(!c)throw new Error('候选已不再符合去重要求，请重新选题。');p.events.push({type:'replacement',date:dateKey(),from:t.problemId,to:c.problemId});t.problemId=c.problemId;t.status='尚未开始';t.verification='完整历史去重';reorderPlan(p,bank,t.planId);persist();modal.close();render();toast('已替换并更新阶段、顺序和日期，历史记录保留。');break;}
 case 'month-prev':calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()-1,1);render();break;
 case 'month-next':calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()+1,1);render();break;
 case 'month-now':calendarDate=new Date();render();break;
 case 'calendar-day':calendarSelected=id;calendarDate=new Date(id+'T12:00:00');view='calendar';render();break;
 case 'stats-range':statsRange=id;render();break;
 case 'export-backup':exportBackup();toast('备份文件已生成。');break;
 case 'restore-backup':chooseFile('.json',restoreBackup);break;
 case 'commit-restore':{if(!window.pendingRestore)break;exportBackup();state=window.pendingRestore;window.pendingRestore=null;bank=mergeBank(baseBank,state.customBank);selectedTask=null;selectedKnowledge=null;persist();modal.close();closeAllowed=true;render();if(!profile())accountDialog();toast('资料已恢复。');break;}
 case 'export-bank':download('DailyOI-题库-'+dateKey()+'.json',JSON.stringify(bank,null,2));break;
 case 'import-bank':chooseFile('.json',async text=>{const parsed=validateBank(JSON.parse(text));for(const q of parsed)if(!TOPICS[q.topic]||q.knowledgeId!=='catalog'&&!KNOWLEDGE.some(k=>k.id===q.knowledgeId&&k.topic===q.topic))throw new Error(q.problemId+' 的专题或 knowledgeId 未在知识单元中定义。');window.pendingBank=parsed;showModal(`${modalHeader('确认导入题库','题目内容的真实性与核验记录由维护者负责。')}<div class="notice">共 ${parsed.length} 道完整题目。按题号新增或更新，已有学习记录保留。</div><div class="form-footer">${btn('取消','close')}${btn('确认导入','commit-bank','primary')}</div>`);});break;
 case 'commit-bank':if(window.pendingBank){state.customBank=mergeBank(state.customBank,window.pendingBank).map(q=>({...q,custom:true}));bank=mergeBank(bank,state.customBank);window.pendingBank=null;persist();modal.close();render();toast('题库已更新。');}break;
 case 'show-bank':bankPage=0;bankQuery='';showBankPage();break;
 case 'bank-next':bankPage=Math.min(bankPage+1,Math.ceil(bankFiltered().length/100)-1);showBankPage();break;
 case 'bank-prev':bankPage=Math.max(0,bankPage-1);showBankPage();break;
 case 'export-records':{const rows=[['题号','题名','计划日期','状态','通过时间','通过方式','分钟','历史核验'],...p.tasks.map(t=>[t.problemId,problem(t.problemId)?.title||'',t.date,t.status,t.passedAt||'',t.method||'',t.minutes||0,t.verification])];download('DailyOI-学习记录-'+dateKey()+'.csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');break;}
}}
function bankFiltered(){const query=bankQuery.trim().toLowerCase();if(/^[pbu]\d+$/.test(query))return bank.filter(q=>q.problemId.toLowerCase()===query);return bank.filter(q=>!query||[q.problemId,q.title,TOPICS[q.topic],difficulty(q.difficulty),...q.tags].join(' ').toLowerCase().includes(query));}
function showBankPage(){const found=bankFiltered(),count=Math.max(1,Math.ceil(found.length/100)),page=Math.min(bankPage,count-1);bankPage=page;const slice=found.slice(page*100,(page+1)*100);showModal(`${modalHeader('洛谷本地题库目录',`题库已完成 ${countCompleted(bank,completedProblemIds(profile()))} / ${bank.length} · 当前筛选 ${countCompleted(found,completedProblemIds(profile()))} / ${found.length} · 第 ${page+1}/${count} 页`)}<div class="field"><label for="catalog-search">按题号、题名、官方标签、专题或难度搜索</label><input id="catalog-search" value="${esc(bankQuery)}" placeholder="例如 P1048、背包、提高、动态规划"></div><div class="table-scroll"><table><thead><tr><th>题号</th><th>题名</th><th>难度 / 标签</th><th>AC 后总结</th></tr></thead><tbody>${slice.map(q=>`<tr><td><a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.problemId)} ↗</a></td><td class="title-cell">${esc(q.title)}</td><td>${esc(difficulty(q.difficulty))}<br>${esc(q.tags.slice(0,4).join(' / '))}</td><td>${SUMMARIES[q.problemId]||q.editorialStatus!=='metadata-only'?tag('已收录','good'):''}</td></tr>`).join('')||'<tr><td colspan="4">没有匹配题目。</td></tr>'}</tbody></table></div><div class="form-footer">${btn('上一页','bank-prev','small',page?'':'disabled')}${btn('下一页','bank-next','small',page+1<count?'':'disabled')}${btn('完成','close')}</div>`,{wide:true});const input=$('#catalog-search');input?.focus();input?.setSelectionRange(input.value.length,input.value.length);}
function mergeBank(base,custom=[]){const m=new Map(base.map(q=>[q.problemId,q]));for(const q of custom)m.set(q.problemId,q);return [...m.values()];}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action],[data-nav]');if(!el)return;try{if(el.dataset.nav){navigate(el.dataset.nav);return;}await action(el.dataset.action,el.dataset.id,el);}catch(error){toast(error.message);}});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!f.id)return;e.preventDefault();const fd=new FormData(f),p=profile();const error=()=>$('#form-error');try{
 switch(f.id){
 case 'bind-form':{const uid=String(fd.get('uid')).trim();if(!/^[1-9]\d{0,9}$/.test(uid))throw new Error('请输入正确的数字 UID。');if(!state.profiles[uid])state.profiles[uid]=newProfile(uid,String(fd.get('name')||'').trim());state.activeUid=uid;selectedTask=null;selectedKnowledge=null;closeAllowed=true;persist();modal.close();render();if(fd.has('sync'))await syncHistory();else toast('已建立学习空间。请先导入完整历史再创建计划。');break;}
 case 'history-form':{const passed=parseIds(fd.get('passed')),attempted=parseIds(fd.get('attempted'));if(!fd.has('complete'))throw new Error('请确认列表完整性。');if(passed.rejected.length||attempted.rejected.length)throw new Error('以下内容不是有效题号，请检查：'+[...passed.rejected,...attempted.rejected].slice(0,12).join('、'));p.sync=mergeSync(p.sync,{passed:passed.ids,attempted:attempted.ids,complete:true,source:'用户导入 · 用户声明完整历史 · 合并保留已知题号'});persist();modal.close();render();toast('已导入完整历史记录。');break;}
 case 'plan-form':readPlan(f,fd);break;
 case 'pass-form':{const t=p.tasks.find(x=>x.id===f.dataset.task);if(!t||taskConflict(p,t)||(!reliable(p.sync)&&t.verification!=='单题手动确认'))throw new Error('任务核验状态已变化，请重新核验。');t.status='已通过';t.passedAt=dateKey()+'T'+new Date().toTimeString().slice(0,8);t.method=fd.get('method');t.minutes=Number(fd.get('minutes'));if(!p.localAC.includes(t.problemId))p.localAC.push(t.problemId);if(fd.has('review')&&t.method!=='完全独立')addReview(t.problemId);persist();modal.close();selectedTask=t.id;view='today';tab='summary';render();toast('已记录通过。');break;}
 case 'review-form':{const id=normalizeId(fd.get('problemId'));if(!addReview(id,{due:fd.get('due'),reason:fd.get('reason'),mode:fd.get('mode')}))throw new Error('此题已有待完成的复习安排。');persist();modal.close();view='review';render();toast('已加入独立复习队列。');break;}
 case 'edit-task-form':{const t=p.tasks.find(x=>x.id===f.dataset.task);if(t){t.date=fd.get('date');persist();modal.close();render();toast('任务日期已保存。');}break;}
 case 'contest-link-form':{const text=String(fd.get('link')||'').trim(),match=text.match(/(?:\/contest\/)?([1-9]\d{0,9})(?:[/?#].*)?$/);if(!match)throw new Error('比赛链接或编号不正确。');const button=f.querySelector('button[type=submit]');button.disabled=true;try{const c=await api('/api/contest?id='+match[1]);contestFeed.items=contestFeed.items.filter(x=>x.id!==c.id).concat(c);contestDialog(c.id);}finally{button.disabled=false;}break;}
 case 'contest-form':{const c=contestFeed.items.find(x=>x.id===Number(f.dataset.contest));if(!c)throw new Error('比赛不在当前公开目录中，请刷新。');const r=scheduleContest(p,c,{mode:fd.get('mode'),start:fd.get('start'),minutes:Number(fd.get('minutes')),planId:fd.get('planId'),deferDaily:fd.has('deferDaily')});persist();modal.close();view='contests';render();toast('比赛已加入本地计划'+(r.shifted.length?'，顺延 '+r.shifted.length+' 道未完成任务。':'。'));break;}
 case 'contest-record-form':{const c=p.contests.find(x=>x.id===f.dataset.contest);if(!c)throw new Error('比赛记录不存在。');c.status=fd.get('status');c.minutes=Number(fd.get('minutes'));c.solved=Number(fd.get('solved'));c.notes=String(fd.get('notes')||'');persist();modal.close();render();toast('比赛训练与复盘已保存，单独统计。');break;}
 case 'public-problem-form':{const pid=String(fd.get('pid')||'').replace(/^.*\/problem\//,'').split(/[?#]/)[0].trim().toUpperCase();if(!/^[PBU]\d+$/.test(pid))throw new Error('请填写 P/B/U 题号或对应洛谷题目链接。');if(!fd.has('confirmNode'))throw new Error('请确认你已核对该题与所选节点的关联。');const button=f.querySelector('button[type=submit]');button.disabled=true;try{const q=await api('/api/problem?pid='+encodeURIComponent(pid));const raw={_compact:true,problemId:q.problemId,title:q.title,type:q.type,flag:q.flag,difficulty:q.difficulty,tags:q.tags,officialTagIds:q.officialTagIds,totalSubmit:q.totalSubmit,totalAccepted:q.totalAccepted,publicProblemVerified:q.publicProblemVerified,acceptLanguages:q.acceptLanguages,url:q.url,verifiedAt:q.verifiedAt,sourceLabel:'洛谷公开 problem.show 逐条核验；关联知识点由用户声明',topic:atlasData.nodes.find(n=>n.id===fd.get('nodeId'))?.topic||'basic',knowledgeId:'catalog',nodeIds:[],userNodeIds:[fd.get('nodeId')],estimatedMinutes:60,verificationStatus:'verified',editorialStatus:'metadata-only',localJudge:true};const record=validateBank([raw])[0];state.customBank=mergeBank(state.customBank,[record]);bank=mergeBank(bank,[record]);persist();modal.close();render();toast('公开题核验成功；用户声明的节点关联另列，不充当官方核验题量。');}finally{button.disabled=false;}break;}
 case 'preferences-form':p.preferences={...p.preferences,minutes:Number(fd.get('minutes')),goal:fd.get('goal'),excludeAttempted:fd.has('excludeAttempted'),review:fd.has('review')};persist();render();toast('学习偏好已保存。');break;
 }
 }catch(err){if(error())error().textContent=err.message;else toast(err.message);}
});
document.addEventListener('change',async e=>{const el=e.target,p=profile();try{
 if(el.id==='task-status'){const t=p.tasks.find(x=>x.id===el.dataset.task);if(el.value==='已通过'){el.value=t.status;passDialog(t.id);}else if(t.status==='已通过'){el.value=t.status;toast('请使用“撤销本地 AC”修改通过记录。');}else{t.status=el.value;persist();render();}}
 if(el.dataset.mastery){const key=el.dataset.mastery,value=Number(el.value);p.mastery[key]=value;p.events.push({type:'mastery',date:dateKey(),key,value});persist();toast('知识掌握度已保存。');}
 if(el.form?.id==='plan-form'&&['planMode','topics','atlasNodeIds'].includes(el.name))updatePlanChoices(el.form);
 if(el.id==='plan-start-level'||el.name?.startsWith('level-')){const end=$('#plan-target-level');if(end&&Number(end.value)<Number(el.value))end.value=el.value;}
 if(el.id==='atlas-tree'){atlasUI.tree=el.value;atlasUI.category='';render();}
 if(el.id==='atlas-category'){atlasUI.category=el.value;render();}
 if(el.id==='contest-filter'){contestFilter=el.value;render();}
 if(el.id==='knowledge-filter'){knowledgeFilter=el.value;render();}
 if(el.id==='catalog-search'){bankQuery=el.value;bankPage=0;showBankPage();}
 if(el.id==='calendar-month'&&el.value){calendarDate=new Date(el.value+'-01T12:00:00');render();}
 if(el.id==='history-file'&&el.files[0]){const file=el.files[0];if(file.size>60e6)throw new Error('文件最多 60 MB。');const text=(await file.text()).replace(/^\ufeff/,'');const parsed=parseHistoryFile(text,file.name);if(parsed.uid&&parsed.uid!==p.uid)throw new Error('导入文件 UID 与当前账号不一致。');$('#history-passed').value=parsed.passed.join(' ');$('#history-attempted').value=parsed.attempted.join(' ');}
 }catch(err){const msg=$('#form-error');if(msg)msg.textContent=err.message;else toast(err.message);}});
document.addEventListener('input',e=>{const el=e.target,p=profile();if(el.id==='plan-node-search'){filterPlanNodes(el.value);return;}if(el.id==='atlas-search'){atlasUI.query=el.value;render();const q=$('#atlas-search');q?.focus();q?.setSelectionRange(q.value.length,q.value.length);return;}if(el.id==='catalog-search'){bankQuery=el.value;bankPage=0;showBankPage();return;}if(!p)return;if(el.dataset.note||el.dataset.answer){const key=el.dataset.note||'answer:'+el.dataset.answer;p.notes[key]=el.value;const status=$('#note-status');if(status)status.textContent='正在保存…';const preview=$('#note-preview');if(preview&&el.dataset.note)preview.innerHTML=markdown(el.value);clearTimeout(saveTimer);saveTimer=setTimeout(()=>{persist();if(status)status.textContent='已自动保存到本机';},400);}});
window.addEventListener('pagehide',()=>{if(loaded){try{localStorage.setItem('dailyoi-v1',JSON.stringify(state));}catch{}}});
modal.addEventListener('cancel',e=>{if(!closeAllowed)e.preventDefault();});
async function init(){
 try{const r=await Promise.all([fetch('/bank.json').then(r=>r.json()),fetch('/difficulties.json').then(r=>r.json()),fetch('/catalog-manifest.json').then(r=>r.json()),fetch('/atlas.json').then(r=>r.json()),api('/api/contests').catch(()=>fetch('/contests.json').then(r=>r.json()))]);bank=validateBank(r[0]);baseBank=bank;difficulties=r[1];catalogManifest=r[2];atlasData=r[3];contestFeed=r[4];
 let local=null;try{const raw=localStorage.getItem('dailyoi-v1');if(raw)local=validateBackup(JSON.parse(raw));}catch{saveError='浏览器副本无法读取，正在尝试本机数据。';}
 let disk=null;try{disk=(await api('/api/state')).state;if(disk)disk=validateBackup(disk);}catch{serverAvailable=false;saveError='本机数据未能读取，使用浏览器副本。请导出备份并检查本地服务。';}
 if(local||disk)state=(!disk||local&&new Date(local.updatedAt||0)>new Date(disk.updatedAt||0))?local:disk;
 bank=mergeBank(bank,state.customBank);let migratedPlans=0;for(const learner of Object.values(state.profiles)){try{migratedPlans+=migratePlanOrdering(learner,bank).length;}catch(e){saveError='部分旧计划无法自动排期：'+e.message;}}loaded=true;if(migratedPlans)persist();render();if(migratedPlans)toast('已优化 '+migratedPlans+' 份旧计划：未完成题目按模板与难度排序，并安排到具体学习日。');if(!profile())accountDialog();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
 // 每次打开最多自动刷新一次；24 小时缓存内不请求洛谷。
 if(profile()&&(!profile().sync.lastSuccess||Date.now()-new Date(profile().sync.lastSuccess).getTime()>DAY))await syncHistory();
 }catch(e){app.innerHTML=`<div class="boot"><div><h2>打开失败</h2><p>${esc(e.message)}</p><p>请使用“启动每日刷题.cmd”启动本地服务，保留 data 备份后重新解压程序。</p></div></div>`;}
}
init();
function renderContestDay(date){const cs=(profile().contests||[]).filter(c=>contestCoversDate(c,date)&&c.status!=='已取消');return cs.length?`<div class="card section-gap"><h2>${esc(date)} 的比赛训练</h2>${cs.map(c=>`<div class="list-item"><div><p>${tag(c.mode==='virtual'?'模拟训练':'正式比赛','info')} <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.title)} ↗</a></p><small>${when(c.start)} 至 ${when(c.end)} · ${esc(c.status)}</small></div>${btn('复盘记录','contest-record','small',`data-id="${c.id}"`)}</div>`).join('')}</div>`:'';}
function contestDialog(id){const c=contestFeed.items.find(x=>x.id===id);if(!c){toast('比赛不在当前目录中，请刷新。');return;}const archive=c.endTime*1000<Date.now(),d=new Date();d.setDate(d.getDate()+1);const start=dateKey(d)+'T18:00';showModal(`${modalHeader('安排比赛训练',c.name)}<form id="contest-form" data-contest="${id}"><div class="notice">官方赛程：${when(c.startTime*1000)} 至 ${when(c.endTime*1000)}<br>主办方：${esc(c.host)} · ${c.problemCount} 题<br>这里只建立本地学习安排，报名和权限请前往洛谷核对。</div><div class="form-grid"><div class="field"><label>训练方式</label><select name="mode">${!archive?'<option value="official">按洛谷比赛时间参赛</option>':''}<option value="virtual" ${archive?'selected':''}>历史赛 / 自定时段模拟</option></select></div><div class="field"><label>关联学习计划</label><select name="planId"><option value="">独立比赛计划</option>${profile().plans.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div><div class="field"><label>模拟训练开始（正式模式忽略）</label><input name="start" type="datetime-local" value="${start}" required></div><div class="field"><label>模拟训练分钟</label><input name="minutes" type="number" min="15" max="1440" value="${Math.max(15,Math.min(1440,Math.round((c.endTime-c.startTime)/60)))}" required></div></div><label class="checkbox"><input type="checkbox" name="deferDaily" checked>比赛覆盖日期只安排比赛，将这些日期尚未完成的新题按学习日顺延</label><p class="subtitle">后续新题会依次避开已安排比赛日期；已完成的历史记录保持原日期。不会自动将整场比赛的赛题计作每日新题。</p><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary" type="submit">加入学习计划</button></div></form>`,{wide:true});}
function contestRecordDialog(id){const c=profile().contests.find(x=>x.id===id);if(!c)return;showModal(`${modalHeader('比赛训练记录与复盘',c.title)}<form id="contest-record-form" data-contest="${id}"><div class="form-grid"><div class="field"><label>训练状态</label><select name="status">${['已安排','已完成','已跳过','已取消'].map(x=>`<option ${c.status===x?'selected':''}>${x}</option>`).join('')}</select></div><div class="field"><label>实际分钟</label><input name="minutes" type="number" min="0" max="10080" value="${Number(c.minutes||0)}" required></div><div class="field"><label>独立完成题数（手动记录）</label><input name="solved" type="number" min="0" max="1000" value="${Number(c.solved||0)}" required></div></div><div class="field"><label>赛后复盘：时间分配、失误、补题计划</label><textarea name="notes" rows="7" maxlength="50000">${esc(c.notes||'')}</textarea></div><p class="subtitle">比赛完成记录单独统计，不自动增加每日新题 AC。补题时仍须核对历史，旧题进入复习。</p><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary" type="submit">保存比赛复盘</button></div></form>`,{wide:true});}
async function refreshContests(){if(contestBusy)return;contestBusy=true;render();try{const feed=await api('/api/contests?refresh=1');if(!Array.isArray(feed.items))throw new Error('比赛目录响应不完整。');contestFeed=feed;toast(feed.warning||'已刷新洛谷公开比赛目录。');}catch(e){toast(e.message+'；当前保留原比赛目录。');}finally{contestBusy=false;render();}}
function publicProblemDialog(nodeId){showModal(`${modalHeader('核验公开 P/B/U 题目','U 题仅按明确链接核验；不枚举私有编号，不要求 Cookie 或密码。')}<form id="public-problem-form"><div class="field"><label>题号或洛谷题目链接</label><input name="pid" placeholder="例如 U123456 或 https://www.luogu.com.cn/problem/U123456" required></div><div class="field"><label>用户声明关联的知识节点</label><select name="nodeId">${atlasData.nodes.map(n=>`<option value="${n.id}" ${n.id===nodeId?'selected':''}>${esc(n.title)}</option>`).join('')}</select></div><label class="checkbox"><input name="confirmNode" type="checkbox" required>我已阅读题面，确认该题训练所选知识点</label><div class="notice warn">程序只核验此题公开、本地题型、评级和可提交语言信息。节点关联来自你的声明，会单独列出，不计入官方标签 / 题单核验的 300 道指标。私有、仅团队、未评级、外站来源或不支持的主题会拒绝。</div><p class="form-error" id="form-error"></p><div class="form-footer">${btn('取消','close')}<button class="btn primary" type="submit">读取公开页并补录</button></div></form>`,{wide:true});}
