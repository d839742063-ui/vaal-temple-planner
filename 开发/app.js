'use strict';
const T=Temple,$=id=>document.getElementById(id),N=k=>names[k][0],C=k=>names[k][2],S=k=>names[k][3];
const cards=[...T.types,...roadOrder],rooms=[...cards,...T.extras,...T.special],slot='vaal-planner.v1';
const modes={
 forge:['中轴供电','smith','主路从 E9 铺到 E3。发电机靠 E8，两侧用铁匠、魔像、铁匠向外延伸。','保发电机和五个供电铁匠位','03:24'],
 hydra:['九头蛇','golem','五条铁匠链配一条发电机链。追踪十间铁匠的进度，优先补缓冲最少的链尾。','分开建六条支链，留出末端缓冲','05:50'],
 queen:['秘藏连排','cmd','沿 E 列接女王。两侧按列留给秘藏，需要哪一间就从主路补短支线。','奖励沿列放，目标出现后接短路','01:55'],
 split:['秘藏分组','prize','沿 E 列接女王。外侧隔行留秘藏位，按小组独立接路，减少成片瓦解的风险。','奖励隔行放，按组接支线','02:38'],
 snake:['通货蛇庙','snake','左侧从魔像起手，右侧从通路接奇术师。先分两路，确认有安全拆口再合环。','两路沿边推进，拆掉临时路后转内圈','05:35']
};
// The first route is the default. Existing v1 saves and the solver keep the same goal IDs.
const families={
 forge:{name:'铁匠',routes:['forge','hydra'],hint:'优先给铁匠供电。选九头蛇可分别管理六条支链。'},
 queen:{name:'女王',routes:['queen','split'],hint:'接通皇家谒见厅和女王。秘藏可以沿列排，也可以隔行分组。'},
 snake:{name:'通货',routes:['snake'],hint:'沿外圈搭长链，确认能安全拆路后再向内延伸。'}
};
const familyOf=goal=>Object.keys(families).find(id=>families[id].routes.includes(goal));
const routeTitle=goal=>goal==='snake'?modes[goal][0]:families[familyOf(goal)].name+' · '+modes[goal][0];
function routeChoices(goal,picks){
 const next={};
 for(const [id,{routes}] of Object.entries(families)){
  next[id]=routes.includes(goal)?goal:routes.includes(picks?.[id])?picks[id]:routes[0];
 }
 return {goal,picks:next};
}
function routePicker(tabs,options,state,select){
 const {goal,picks}=state,id=familyOf(goal),family=families[id];
 if(!tabs.childElementCount)tabs.innerHTML=Object.entries(families).map(([key,f])=>
  '<button type="button" data-family="'+key+'" title="'+f.hint+'">'+icon(modes[f.routes[0]][1],18)+f.name+'</button>').join('');
 tabs.setAttribute('role','group');
 tabs.setAttribute('aria-label','玩法类别');
 options.setAttribute('role','group');
 options.setAttribute('aria-label',family.name+'搭法');
 for(const b of tabs.children){
  const active=b.dataset.family===id;
  b.setAttribute('aria-pressed',active);
  b.classList.toggle('active',active);
  b.onclick=()=>{if(!active)select(picks[b.dataset.family]);};
 }
 if(options.dataset.group!==id){
  options.dataset.group=id;
  options.innerHTML=family.routes.length===1?'<span class="onlyRoute">'+modes[goal][0]+'</span>':
   family.routes.map(k=>'<button type="button" data-route="'+k+'" title="'+modes[k][2]+'">'+modes[k][0]+'</button>').join('');
 }
 for(const b of options.querySelectorAll('[data-route]')){
  const k=b.dataset.route;
  b.setAttribute('aria-pressed',k===goal);
  b.onclick=()=>{if(k!==goal)select(k);};
 }
}
function empty(goal='forge',picks){
 const board=Array(81).fill(null);board[T.start]={t:'R15'};
 return {v:1,round:1,...routeChoices(goal,picks),limit:3,board,hand:[],ban:[],blocked:[],used:[],medals:[],sacrifices:0};
}
function validate(o){
 if(!o||o.v!==1||!Object.hasOwn(modes,o.goal)||![3,4].includes(o.limit)||!Number.isInteger(o.round)||o.round<1||o.round>1e6)throw Error();
 const q=empty(o.goal,o.picks);q.round=o.round;q.limit=o.limit;
 if(!Array.isArray(o.board)||o.board.length!==81||o.board[T.start]?.t!=='R15')throw Error();
 q.board=o.board.map(c=>{
  if(c===null)return null;
  if(!rooms.includes(c.t)||c.lv!=null&&![1,2,3,4].includes(c.lv))throw Error();
  return {t:c.t,lv:c.lv||1,plus:!!c.plus,lock:!!c.lock};
 });
 for(const k of ['arch','key','sac'])if(q.board.filter(c=>c?.t===k).length>1)throw Error();
 for(const k of ['hand','used','blocked','ban']){
  if(!Array.isArray(o[k])||o[k].length>(k==='hand'?16:k==='ban'?2500:81))throw Error();
  if(!o[k].every(a=>k==='blocked'?T.ids.includes(a)&&!q.board[a]:k==='ban'?typeof a==='string'&&cards.includes(a.split('@')[0])&&/^\w+@([0-9]|[1-7][0-9]|80)$/.test(a):cards.includes(a)))throw Error();
  q[k]=o[k].slice();
 }
 // Screenshot card numbers may have gaps for special cards and earlier moves.
 if(Array.isArray(o.handNos)&&o.handNos.length===q.hand.length&&
    o.handNos.every((n,j,a)=>Number.isInteger(n)&&n>(a[j-1]||0)&&n<=16))q.handNos=o.handNos.slice();
 q.redraw=!!o.redraw;q.medals=M.clean(o.medals);q.rewardPhase=!!o.rewardPhase;q.sacReview=!!o.sacReview;
 if(o.sacrifices!=null&&(!Number.isInteger(o.sacrifices)||o.sacrifices<0||o.sacrifices>16))throw Error();
 q.sacrifices=o.sacrifices||0;
 if(q.sacrifices&&Array.isArray(o.swordNos)&&o.swordNos.length===q.sacrifices&&
    o.swordNos.every((n,j,a)=>Number.isInteger(n)&&n>(a[j-1]||0)&&n<=16&&!q.handNos?.includes(n)))q.swordNos=o.swordNos.slice();
 return q;
}
let s=empty(),saved=true,storageWarn=false,demo=null,undo=[],redo=[],view,plan=[],checked=0,computing=false,failed=false;
let editing=false,brush='arch',square=false,guides=true,sel=-1,worker,delay,toastTimer,activeStep=0;
const handNumber=index=>s.handNos?.[index]??index+1;
const sourceText=(j,slot)=>slot!=null?'纹章 '+(slot+1):j>=0?'第 '+handNumber(j)+' 张':'请核对';
try{const data=localStorage.getItem(slot);if(data)s=validate(JSON.parse(data));}
catch{storageWarn=true;saved=false;}
const engineUrl=URL.createObjectURL(new Blob([$('engine').textContent],{type:'text/javascript'}));
function persist(){
 if(!demo&&!storageWarn){try{localStorage.setItem(slot,JSON.stringify(s));saved=true;}catch{saved=false;}}
 $('health').innerHTML='<i></i>'+(demo?'示例模式 · 不影响原存档':saved?'已保存在本机':'本地存储不可用，请导出备份');
 $('health').className=saved&&!demo?'':'warning';
}
function toast(msg){$('toast').textContent=msg;$('toast').className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',3000);}
function update(fn,keep=false){
 undo.push(structuredClone(s));if(undo.length>120)undo.shift();redo=[];
 fn();if(!keep)sel=-1;refresh();
}
function stepBack(back=true){
 const a=back?undo:redo,b=back?redo:undo;
 if(!a.length)return;b.push(s);s=a.pop();sel=-1;refresh();
}
function refresh(){
 persist();view=T.build(s.board,s.limit);plan=[];activeStep=0;failed=false;checked=0;
 clearTimeout(delay);worker?.terminate();worker=null;
 computing=!editing&&!s.redraw&&!!(s.hand.length||T.grants(s).length);paint();
 if(computing)delay=setTimeout(()=>{
   function show(r){computing=false;plan=r.steps||[];checked=r.checked||0;failed=!!r.error;paint();}
   function fallback(){try{show(T.solve(s));}catch(err){show({error:err});}}
   try{worker=new Worker(engineUrl);worker.onmessage=e=>show(e.data);worker.onerror=fallback;worker.postMessage(s);}
   catch{fallback();}
 },90);
}
const btn=(a,inside,style='',tip='')=>'<button data-a="'+a+'" class="'+style+'" '+(tip?'data-tip="'+tip+'" aria-label="'+tip+'"':'')+'>'+inside+'</button>';
const art=(k,sz=20)=>'<span class="art" style="--ink:'+C(k)+'">'+icon(k,sz)+'</span>';
const tag=(t,cl='')=>'<span class="tag '+cl+'">'+t+'</span>';
const desc=k=>N(k)+' · '+names[k][1];
function palette(){
 const items=editing?[...T.types,...T.extras]:T.types;
 const item=k=>{
   const n=editing?0:s.hand.filter(z=>z===k).length;
   const caption=({flesh:'合成血肉',asc:'升华兵营',level:'调阶 / 保护'})[k]||N(k);
   return btn('pick/'+k,art(k,21)+'<span>'+caption+'</span>'+(n?'<b>'+n+'</b>':''),'tile '+(editing&&brush===k?'on':n?'chosen':''),desc(k));
 };
 $('palette').innerHTML='<div class="head"><h2>'+(editing?'校准盘面':'选择手牌')+'</h2>'+ (editing?btn('edit','完成','link'):'<small>点击可重复添加</small>')+'</div>'+
 (editing?'<div class="special">'+['clear','stop','level','arch','key','prize'].map(item).join('')+'</div>':'')+
 '<div class="sub">房间卡</div><div class="tiles">'+items.map(item).join('')+'</div>'+
 '<div class="sub">通路卡 <small>按游戏中的朝向选择</small></div><div class="paths">'+roadOrder.map(k=>
 btn('pick/'+k,icon(k,23)+(s.hand.includes(k)&&!editing?'<b>'+s.hand.filter(z=>z===k).length+'</b>':''),'tile '+(editing&&brush===k?'on':s.hand.includes(k)&&!editing?'chosen':''),desc(k))).join('')+'</div>'+
 (editing?'<p class="minor">选上方工具再点格子。右键擦除，入口通路固定。调阶或保护需在游戏中实际生效。</p>':
 '<div class="extra"><button data-a="text">'+icon('edit',15)+' 批量录入</button><button data-a="level">'+icon('level',15)+' '+(s.limit===3?'最高 Ⅲ 阶':'最高 Ⅳ 阶')+'</button></div><p class="minor">已有神庙？'+btn('edit','先同步现有房间','link')+'</p>');
}
function geometry(){
 let p='<svg viewBox="0 0 600 600" fill="none" stroke="currentColor">';
 for(const r of [204,210,243,249,283,286,300])p+='<circle cx="300" cy="300" r="'+r+'" stroke-width=".8"/>';
 for(let i=0;i<120;i++)p+='<path transform="rotate('+i*3+' 300 300)" d="M300 20v'+(i%5===0?19:6)+'" stroke-width="'+(i%5===0?1.8:1)+'"/>';
 for(let i=0;i<8;i++)p+='<path transform="rotate('+i*45+' 300 300)" d="M300 9l15 34-15 18-15-18zM300 23v40M292 43l8-9 8 9-8 8zM215 30l85 71 85-71M203 34l97 79 97-79"/>';
 $('geometry').innerHTML=p+'</svg>';
}
// A sacrifice is a separate operation. Never add it to the room queue or
// let a projected cut become actionable before the player confirms the merge.
function currencyCut(state,steps,report){
 if(state.goal!=='snake'||steps.length||!state.sacrifices||state.redraw)return null;
 const op=(report||M.advise(state)).sac;
 if(op?.i==null)return null;
 const slot=state.swordNos?.[0];
 return {i:op.i,chamber:op.chamber,src:slot?'第 '+slot+' 张':'红剑',from:T.label(op.i),to:T.label(op.chamber)};
}
function cutInstruction(cut){
 return '先在游戏里预览。只拆 '+cut.from+' 临时通路，'+cut.to+' 献祭室升阶。若有其他格消失，取消并重新截图。';
}
function cutRemaining(state){
 return state.hand.length?'还剩 '+state.hand.length+' 张普通牌，确认拆路后继续排。':'先处理红剑，再核对开庙安排。';
}
function hintText(cut){
 if(editing)return '<b>'+N(brush)+'</b>　'+({stop:'点击空格设置或取消禁放。禁放会跨轮保留。',clear:'点击已消失的房间，或取消禁放。',level:'点击已建房间，按游戏状态调整等阶或保护。',arch:'点当前筑师位置，再补录已建房间。',key:'只点游戏中实际出现钥匙房的位置。'}[brush]||'点击格子记录实际房间，可连续录入。');
 if(cut)return '<b>红剑</b>　'+cutInstruction(cut);
 if(sel>=0)return '正在手动放置 <b>'+N(s.hand[sel])+'</b>，点亮起的格子落牌。'+btn('cancel','取消','link');
 if(plan.length){
  const hint=chainHint(s,plan,activeStep);
  return '<b>'+T.label(plan[activeStep].i)+'</b>　'+(hint||detail(plan[activeStep]));
 }
 return '<b>'+routeTitle(s.goal)+'</b>　'+modes[s.goal][3];
}
function simBoard(state,steps){
 const copy=state.board.slice();for(const {i,k} of steps)copy[i]={t:k};
 return copy;
}
function routeInfo(state,steps=[]){
 const v=T.build(simBoard(state,steps),state.limit),r=T.report(state,v);
 const caption=state.goal==='snake'?'按推荐全部放完后逐个模拟掉房。感叹号是需留意的链尾，缓表示单独消失不会切断主链的末端。实际瓦解随机。':'每个数字是最后一间铁匠或发电机后的连续缓冲房数量。横线表示未成形，问号表示分叉待核对。';
 const bars=r.buffers?'<div class="hydraBuffers" title="'+caption+'">'+(state.goal==='snake'?'瓦解检查 ':'缓冲 ')+r.buffers.map(a=>'<em class="'+(a.weak?'low':'')+'">'+a.name+' '+a.n+'</em>').join('')+'</div>':'';
 const cut=T.cutSite(state,v,simBoard(state,steps));
 const tip=cut>=0?(steps.length?'合环前先核对红剑能否只拆 '+T.label(cut)+'。不能单拆就保留缺口。':'临时成环。先核对红剑单拆 '+T.label(cut)+'，确认前暂停排牌。'):r.next;
 return '<div class="routeInfo"><b>'+(steps.length?'按推荐放完 · ':'')+r.progress+'</b><span>'+tip+'</span>'+bars+'</div>';
}
function preview(n=plan.length){
 const b=s.board.slice();
 for(const {i,k} of plan.slice(0,n))b[i]={t:k};
 return T.build(b,s.limit);
}
function detail({k,i}){
 const before=preview(Math.max(0,plan.findIndex(m=>m.i===i)));
 const ns=T.around[i],t=before.t;
 if(s.goal==='snake'){
   const after=preview(plan.findIndex(m=>m.i===i)+1);
   if(after.loops>before.loops)return '临时合环。先看「纹章」确认可单拆 '+T.label(T.cutSite(s,after,simBoard(s,plan)))+'，否则保留缺口。';
   if(i===77&&T.road(k))return '右路的临时通路。外圈接通前保留，等红剑拆路。';
   if(i===75&&k==='golem')return '左链从魔像起手，沿 C9 往左接铁匠。';
   if(T.road(k)&&T.x(i)!==4)return '从内侧给外圈提供临时接点，留意红剑和拆除预览。';
   if(!T.isEdge(i)&&T.joined(before)&&T.match('snake',i,k))return '从右侧向内续接单链，不填回 F9。';
 }
 if(k==='sac')return '放置献祭室后查看新发的红剑「献祭间」，出现时重新截图。';
 if(T.isQueen(s.goal)){
   if(ns.some(j=>t[j]==='prize'))return s.goal==='split'?'单独接入这一组秘藏，留出组间空位。':'从中路接向已标记的秘藏奖励房。';
   if(i===T.end)return '接通女王门前。进门还需要完成皇家谒见厅。';
   if(ns.includes(view.key))return '接入钥匙房，进庙时先完成皇家谒见厅。';
   if(ns.includes(view.arch)&&view.key<0)return '连通筑师，可争取下一次的秘藏房。';
   return T.x(i)===4?'沿中路向女王延伸，留出两侧空间。':'从主路分支连接目标，避开中央通道。';
 }
 if(s.goal==='hydra'){
   const h=T.hydra.inspect(before);
   const tail=ns.map(a=>h.tips.get(a)).find(a=>a&&T.link(before.t[a.tip],k));
   if(tail)return '补 '+T.label(tail.root)+' 支链的缓冲。末端混搭，方便下轮接不同的牌。';
   if(k==='power')return '保住发电机，供电给靠近中路的五间铁匠。';
   if(k==='smith'||k==='golem')return '按铁匠、魔像、铁匠排成一条支链，外端预留仓库。';
   if(T.road(k))return '先铺中间的供电通路，多余通路向上延伸。';
   return '给主路加缓冲，不把各条支链连成环。';
 }
 if(s.goal==='forge'){
   if(k==='power')return '从通路供电，让附近青铜工坊有机会再升一阶。';
   if(k==='golem')return '给相邻青铜工坊升阶，另一侧还可以接铁匠。';
   if(k==='smith')return ns.some(j=>t[j]==='golem')?'紧贴魔像工坊，利用相邻升级。':'给魔像工坊留出相邻位，再补发电机供电。';
   if(T.road(k))return T.x(i)===4?'铺中轴通路，为两侧留出建房位。':'延伸支路作缓冲，减少主路暴露。';
 }
 if(k==='spy'&&ns.some(j=>t[j]==='guard')||k==='guard'&&ns.some(j=>t[j]==='spy'))return '密探与护卫间相邻，转军团兵营增加稀有怪。';
 if(k==='arm'&&ns.some(j=>t[j]==='smith'))return '借青铜工坊升级仓库，继续接护卫间或炼金。';
 if(s.goal==='snake')return T.isEdge(i)?'沿外圈延伸，留意下一步是否需要临时接路。':'利用内圈补缓冲房，避免主链成环。';
 return '补齐侧翼的相邻组合，保留主通路。';
}
// Keep the pointer entirely inside the board stage. Its endpoints move with
// the actual rendered source card and cell, including in square view.
function drawDeployArrow(){
 const arrow=$('deployArrow'),cue=$('deployCue'),tile=$('board').querySelector('.cell.next');
 arrow.toggleAttribute('hidden',cue.hidden||!tile);
 if(cue.hidden||!tile)return;
 const box=arrow.getBoundingClientRect(),src=cue.getBoundingClientRect(),dst=tile.getBoundingClientRect();
 const top=src.width>box.width*.5,iconBox=cue.querySelector('.art').getBoundingClientRect();
 const x0=(top?iconBox.x+iconBox.width/2:src.right)-box.left;
 const y0=(top?src.bottom:src.y+src.height/2)-box.top;
 const cx=dst.x+dst.width/2-box.left,cy=dst.y+dst.height/2-box.top;
 const angle=Math.atan2(cy-y0,cx-x0),a=Math.cos(angle),b=Math.sin(angle);
 tile.classList.toggle('sideBadge',b>.72);
 const edge=dst.width/2/(square?Math.max(Math.abs(a),Math.abs(b)):Math.abs(a)+Math.abs(b));
 const path='M'+x0+' '+y0+'L'+(cx-a*(edge+3))+' '+(cy-b*(edge+3));
 // Keep step numbers readable where a long pointer crosses another move.
 $('keepNumbers').innerHTML=Array.from($('board').querySelectorAll('.planned b'),badge=>{
   const r=badge.getBoundingClientRect();
   return '<circle cx="'+(r.x+r.width/2-box.x)+'" cy="'+(r.y+r.height/2-box.y)+'" r="'+(r.width/2+1.5)+'"/>';
 }).join('');
 $('moveShadow').setAttribute('d',path);$('moveLine').setAttribute('d',path);
}
function deployment(steps,cut){
 const cue=$('deployCue'),step=handSteps(steps,s.hand)[activeStep];
 cue.classList.toggle('redSword',!!cut);
 if(cut){
  cue.hidden=false;
  cue.innerHTML='<small>先核对</small><strong>'+cut.src+'</strong>'+
   '<span class="art"><svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M9 13 17 3l4-.5-.5 4L11 15M5 10l9 9m-5-5-6 6 1 1 6-6"/></svg></span>'+
   '<span class="deployName">'+(cut.src==='红剑'?'献祭间':'红剑 · 献祭间')+'</span><b>拆 '+cut.from+'</b><span class="deployRef">升 '+cut.to+'</span>';
  drawDeployArrow();return;
 }
 cue.hidden=!step;
 if(!step){cue.innerHTML='';drawDeployArrow();return;}
 const {i,k,handIndex,medalSlot}=step,src=sourceText(handIndex,medalSlot);
 const phase=activeStep?'预览第 '+(activeStep+1)+' 步':'先放';
 const after=preview(activeStep+1),near=after.adj[i]||[];
 const prev=steps[activeStep-1]?.i,ref=near.includes(prev)?prev:near.find(j=>after.reached[j]);
 let relative='';
 if(ref!=null){
   const dirs=square?['正上','正右','正下','正左']:['右上','右下','左下','左上'];
   relative=T.label(ref)+' '+dirs[T.dirs[ref].indexOf(i)]+'方一格';
 }
 cue.innerHTML='<small>'+phase+'</small><strong>'+src+'</strong>'+art(k,29)+
  '<span class="deployName">'+(medalSlot!=null?'送房 · ':'')+N(k)+'</span>'+
  '<b>'+icon('arr',17)+T.label(i)+'</b><span class="deployRef">'+relative+'</span>';
 drawDeployArrow();
}
function focusMove(i){
 const n=plan.findIndex(m=>m.i===i);
 if(n<0||editing||sel>=0)return;
 activeStep=n;
 const keyboard=document.activeElement?.matches(':focus-visible');
 board();result();
 if(keyboard)document.querySelector('.step[aria-pressed="true"]')?.focus({preventScroll:true});
 if(matchMedia('(max-width:695px)').matches)$('deployCue').parentNode.scrollIntoView({block:'nearest'});
}
function board(){
 const g=s.goal,temp=T.template(g,view),picked=sel>=0?s.hand[sel]:null;
 const opts=picked?T.allowed(s,view,picked):[],previews=editing||picked?[]:plan;
 const cut=editing||picked||computing||failed?null:currencyCut(s,plan);
 const marks=g==='snake'&&!editing&&!picked&&!computing&&!cut?currencyMarks(s,previews):new Map();
 const steps=new Map(previews.map(({i,k},j)=>[i,{k,n:j+1}]));
 const place=i=>square?[10+T.x(i)*10,10+T.y(i)*10]:[50+(T.x(i)-T.y(i))*5.3,50+(T.x(i)+T.y(i)-8)*5.3];
 const style=(i,ink)=>'left:'+place(i)[0]+'%;top:'+place(i)[1]+'%;--ink:'+ink+';';
 const arr=ids=>ids.map(i=>{
  const a=view.t[i],z=steps.get(i),b=s.blocked.includes(i),lit=opts.includes(i);
  const ghost=!a&&!z&&!b&&guides&&!editing&&!picked?temp[i]:null,k=a||z?.k||ghost;
  let txt=T.label(i),tip=txt,cl='cell';
  if(a){cl+=' built';if(!view.reached[i])cl+=' isolated';tip+=' · '+desc(a)+(T.road(a)||T.special.includes(a)?'':' · 预计 '+view.level[i]+' 阶')+(view.power[i]?' · 供能 '+view.power[i]:'')+(s.board[i].lock?' · 已标记保护':'')+(!view.reached[i]?' · 未连通':'');}
  else if(z){cl+=' planned'+(z.n===activeStep+1?' next':'');tip+=' · 第 '+z.n+' 步 '+desc(k);}
  else if(b){cl+=' unused';tip+=' · 已禁放';}
  else if(ghost){cl+=' ghost';tip+=' · 参考位 '+(T.road(ghost)?'通路':N(ghost));}
  if(lit)cl+=' lit';
  let content=b?icon('stop',15):k?icon(k,'58%',square):'<em>'+txt+'</em>';
  if(z){
   if(z.n===activeStep+1)content='<strong class="targetId">'+txt+'</strong>';
   content+='<b>'+z.n+'</b>';
  }
  if(a&&s.board[i].lock)content+='<u>'+icon('lock',11)+'</u>';
  if(a&&!T.road(a)&&!T.special.includes(a))content+='<small>'+['','Ⅰ','Ⅱ','Ⅲ','Ⅳ'][view.level[i]]+'</small>';
  if(a&&view.power[i])content+='<i></i>';
  const mark=marks.get(i);
  if(mark){
    tip+=' · '+mark.tip;
    cl+=' cash-'+mark.kind;
    content+='<em class="cashSign">'+mark.text+'</em>';
  }
  const isCut=cut?.i===i,isRaise=cut?.chamber===i;
  if(isCut||isRaise){
    cl+=isCut?' next cutTarget':' raiseTarget';
    tip=txt+(isCut?' · 红剑只拆这格临时通路':' · 献祭室升阶')+' · 请核对游戏预览';
    content='<strong class="targetId">'+txt+'</strong><b>'+(isCut?'拆':'升')+'</b>';
  }
  return '<button class="'+cl+'" data-cell="'+i+'" style="'+style(i,k?C(k):'')+'" aria-label="'+tip+'" data-tip="'+tip+'"><span>'+content+'</span></button>';
 }).join('');
 let lines='';
 const line=(i,j,ghost)=>{let a=place(i),b=place(j);lines+='<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+(ghost?'#d8b570':'#6dc8b7')+'" stroke-width=".55" '+(ghost?'stroke-dasharray=".7 .5"':'')+'/>';};
 const copy=s.board.slice();for(const {i,k} of previews)copy[i]={t:k};
 const pv=T.build(copy,s.limit);
 for(const i of pv.wave)for(const j of pv.adj[i])if(i<j)line(i,j,steps.has(i)||steps.has(j));
 const entrance=square?'left:50%;top:98%':'left:23.5%;top:76.5%';
 const queen=square?'left:50%;top:2%':'left:76.5%;top:23.5%';
 $('board').className='board'+(square?' square':'')+(editing?' editing':'');
 $('board').innerHTML='<svg class="lines" viewBox="0 0 100 100">'+lines+'</svg>'+arr(T.ids)+
 '<div class="gate start" style="'+entrance+'">'+icon('entry',21)+'门厅</div><div class="gate queen" style="'+queen+'">'+icon('cmd',21)+'女王</div>';
 $('hint').innerHTML=hintText(cut);
 $('legend').innerHTML=btn('ghost',icon('layers',15)+(guides?' 隐藏参考位':' 显示参考位'),'subtle')+(s.ban.length?btn('unban','取消排除 '+s.ban.length,'link'):'');
 $('legend2').innerHTML='<span class="bullet">已建</span><span class="bullet gold">推荐</span>'+(guides&&!editing?'<span class="bullet dim">参考</span>':'');
 if(marks.size)$('legend2').innerHTML='<span class="bullet gold">推荐</span><span class="cashLabel danger">! 留意链尾</span><span class="cashLabel buffer">缓 独立缓冲</span>';
 deployment(previews,cut);
}
function summary(){
 const sim=plan.length>0&&sel<0, v=sim?preview():view;
 const count=k=>v.wave.filter(i=>v.t[i]===k).length;
 const msg=familyOf(s.goal)==='forge'?'铁匠 '+count('smith')+'　供电 '+v.wave.filter(i=>v.t[i]==='smith'&&v.power[i]).length+'　Ⅲ 阶以上 '+v.wave.filter(i=>v.t[i]==='smith'&&v.level[i]>=3).length:
 T.isQueen(s.goal)?'筑师 '+(v.arch<0?'未标':v.reached[v.arch]?'已通':T.label(v.arch))+'　钥匙 '+(v.key<0?'未标':v.reached[v.key]?'已通':T.label(v.key))+'　女王 '+(v.queen?'已通':'未通'):
 '军团 '+count('legion')+'　炼金 '+count('alch')+'　回路 '+v.loops;
 return (sim?'<b style="color:#80d9c0">预计</b>　':'')+msg;
}
function notes(){
 let a=[];const v=sel<0&&plan.length?preview():view;
 const isolated=v.occupied.filter(i=>!v.reached[i]&&!T.special.includes(v.t[i]));
 if(isolated.length)a.push('有 '+isolated.length+' 个普通格未接入门厅');
 if(T.isQueen(s.goal)){
  if(view.key<0&&view.arch<0)a.push('请在盘面标记筑师或钥匙房');
  if(v.key>=0&&v.reached[v.key]&&!v.queen)a.push('只通钥匙房，关庙后可能失去钥匙房');
  if(!view.queen&&v.queen&&v.key>=0&&v.reached[v.key])a.push('按此方案接通两处后，先完成钥匙房');
  if(view.queen&&view.key>=0&&view.reached[view.key])a.push('两处都已通，进庙先完成皇家谒见厅');
  if(v.queen&&v.key<0)a.push('完成皇家谒见厅后才能进女王房');
 }
 if(s.goal==='snake'&&view.loops&&T.cutSite(s,view,s.board)<0)a.push('现有盘面存在回路，请核对连线');
 if(s.goal==='snake'&&v.wave.some(j=>v.t[j]==='alch'&&v.level[j]>=3))a.push('高阶炼金房使用装置可能瓦解，核对通行和奖励');
 return a.join(' · ');
}
function result(){
 const h=s.hand;
 const ordered=handSteps(plan,h),focus=sel<0?ordered[activeStep]:null;
 let slotHtml=h.map((k,j)=>'<div class="slot '+(sel===j?'select':j===focus?.handIndex?'suggested':'')+'"><button data-a="sel/'+j+'" aria-label="'+sourceText(j)+' '+N(k)+'" data-tip="'+sourceText(j)+' · '+desc(k)+' · 点此手动放置"><span class="slotId">'+handNumber(j)+'</span>'+art(k,21)+'<small>'+S(k)+'</small></button>'+btn('drop/'+j,icon('close',10),'del','移除'+sourceText(j))+'</div>').join('');
 for(let i=h.length;i<6;i++)slotHtml+='<div class="slot blank">'+icon('plus',14)+'</div>';
 let hand='<div class="hand panel"><div class="head"><h2>本轮手牌 <strong>'+h.length+'</strong></h2>'+(h.length?btn('wipe','清空','link'):'<small>通常 6 张</small>')+'</div><div class="slots">'+slotHtml+'</div>'+(h.length?'<p class="handNumbers">'+(s.handNos?'沿用本次截图左栏原编号，确认后不改号':'按上方手牌编号，特殊卡不计入')+'</p>':'')+'</div>';
 const report=M.advise(s,plan),review=s.medals.filter(m=>m.review).length;
 const cut=editing||sel>=0||computing||failed?null:currencyCut(s,plan,report);
 const lines=computing||cut?[]:M.summary(report);
 hand+= '<div class="mBar'+(focus?.medalSlot!=null?' giftFocus':'')+'"><button data-a="medals" class="mOpen">'+icon('prize',16)+' 纹章 '+s.medals.length+'/6'+(s.sacrifices?' · 献祭间 ×'+s.sacrifices:'')+'<b>'+(focus?.medalSlot!=null?'用纹章 '+(focus.medalSlot+1)+' 送房':review?'核对 '+review:'查看与调整')+' ›</b></button>'+
  (lines.length?'<div class="mQuick">'+lines.map(t=>'<div>'+t+'</div>').join('')+'</div>':'')+'</div>';
 const [,ico,description]=modes[s.goal],title=routeTitle(s.goal);
 const remainder=()=>chainRemainder(s,plan);
 let inside='',warn=notes();
 if(editing){
  inside='<div class="intro"><h3>按游戏实况调整</h3><p>选择左侧工具，再点盘面。先用擦除移走瓦解的房间，变成道路的格子直接改为通路。</p><p>建筑师、钥匙和奖励房要按游戏位置补录。禁放可以留出你想保留的格子。</p>'+btn('edit','完成校准 '+icon('ok'),'primary')+'</div>';
 }else if(computing){
  inside='<div class="intro"><p>正在比较落点和出牌顺序…</p></div>';
 }else if(failed){
  inside='<div class="intro"><p>计算未完成，请检查盘面或重新载入存档。</p>'+btn('edit','检查盘面','primary')+'</div>';
 }else if(sel>=0){
  const list=T.allowed(s,view,h[sel]);
  inside='<div class="intro">'+art(h[sel],30)+'<h3>手动放置'+N(h[sel])+'</h3><p>'+(list.length?'点盘面上的亮格，可选 '+list.length+' 个位置。':'当前没有符合规则的落点。若游戏允许，可在校准模式记录。')+'</p>'+btn('cancel','返回自动推荐','primary')+'</div>';
 }else if(plan.length){
  const m=ordered[0],left=h.length-ordered.filter(a=>a.medalSlot==null).length;
  inside='<div class="sequence">'+ordered.map(({k,i,handIndex,medalSlot},j)=>{
   const source=sourceText(handIndex,medalSlot),target=T.label(i);
   return '<button class="step '+(j===activeStep?'first':'')+'" aria-pressed="'+(j===activeStep)+'" data-a="focus/'+i+'" aria-label="第 '+(j+1)+' 步，'+source+' '+N(k)+' 放到 '+target+'" data-tip="'+source+' · '+desc(k)+' → '+target+' · 在盘面定位"><i>'+(j+1)+'</i><small class="moveSource">'+source+'</small>'+art(k,19)+'<span class="moveName">'+N(k)+'</span><b>'+target+'</b></button>';
  }).join('')+'</div>'+
   '<p class="minor">'+(left?remainder()||'建议暂留 '+left+' 张。':'')+'点步骤看连线，确认后自动重算。</p>'+
   '<div class="actions">'+(activeStep?btn('first',icon('undo')+' 回到首步 '+T.label(m.i),'outline')+'<small>正在预览，请先按第 1 步放牌</small>':
   btn('confirm','已放 '+T.label(m.i)+'，确认此步 '+icon('ok'),'primary')+btn('ban','这格放不了，换个方案','link'))+'</div>';
 }else if(cut){
   inside='<div class="intro cutPanel"><h3>核对红剑「献祭间」</h3>'+
    '<div class="cutPair"><strong>拆 '+cut.from+'</strong>'+icon('arr',18)+'<strong>升 '+cut.to+'</strong></div>'+
    '<p>'+cutInstruction(cut)+'</p><p>'+cutRemaining(s)+'</p>'+
    btn('sacrifice','已在游戏单拆 '+cut.from+'，记录结果','outline')+'</div>';
 }else if(!h.length&&!s.used.length&&!M.has(s)){
  const how=desktopCapture?desktopCapture.prompt('intro'):'按 Ctrl + V 粘贴完整神庙截图';
  inside='<div class="intro"><div class="medal">'+icon(ico,30)+'</div><h3>'+title+'</h3><p>'+description+'</p><ol><li>'+how+'</li><li>核对手牌，或从左侧手动录入</li><li>跟着盘面编号逐张放置</li></ol>'+btn('demo',demo?'退出示例':'试算一手牌 '+icon('arr',16),'outline')+'</div>';
 }else{
  const can=h.some(k=>T.allowed(s,view,k).length);
  const alt=can?T.alternative(s):null;
  const fallback=alt?handSteps([alt],h)[0]:null;
  const option=fallback&&fallback.handIndex>=0?
   '<div class="fallback">若必须放牌，可选'+btn('sel/'+fallback.handIndex,sourceText(fallback.handIndex)+art(fallback.k,18)+N(fallback.k)+' → <b>'+T.label(fallback.i)+'</b>','outline','选中'+sourceText(fallback.handIndex)+'，再点 '+T.label(fallback.i))+'</div>':'';
  inside='<div class="intro"><h3>'+(h.length?(can?'建议留空关键位置':'暂无可用落点'):'这手牌已放完')+'</h3><p>'+(h.length?remainder()||(can?'继续放牌可能占用主路或破坏目标布局。'+(option?'':'点手牌查看可用格。'):'检查通路朝向、禁放格和已排除的方案。也可以补录新牌。'):'本轮已确认 '+s.used.length+' 张。关庙后进入下一轮，按实际瓦解结果校准。')+'</p>'+option+btn('edit','核对盘面','outline')+'</div>';
 }
 if(!cut&&!editing&&!computing&&!failed&&!plan.length&&sel<0&&M.has(s)){
  inside='<div class="afterPlan">'+(report.sac?'<p class="warning">'+report.sac.text+'。'+report.sac.note+'</p>':'')+
    (report.sac?.i!=null?btn('sacrifice','记录实际献祭 '+T.label(report.sac.i),'outline'):'')+
    report.rows.filter(r=>r.kind==='target'||r.kind==='reroll').map(r=>btn('useMedal/'+r.slot,'纹章 '+M.key(r)+' · 已'+M.name(r)+(r.i!=null?' '+T.label(r.i):''),'outline')).join('')+
    '<p class="minor">开庙前核对亮格，按实际使用结果记录。'+(s.hand.length?'可点手牌手动放置。':'')+'</p>'+btn('medals','查看纹章与献祭安排','link')+'</div>';
 }
 if(s.redraw&&!editing)inside='<div class="intro"><h3>请同步重掷后的新牌</h3><p>重新截图或批量录入新牌，再继续安排剩余纹章。</p></div>';
 $('result').innerHTML=(editing?'':hand)+'<div class="panel advise"><div class="head"><h2>'+(editing?'校准指引':'落牌建议')+'</h2>'+(plan.length&&!editing?tag('建议 '+plan.length+' 步','green'):tag(title))+'</div>'+inside+(warn?'<p class="warning warn">'+warn+'</p>':'')+'<div class="meter">'+summary()+'</div></div>'+
 (editing?'':btn('round','结束本轮，校准瓦解 '+icon('arr',16),'roundbtn'));
}
function paint(){
 $('tip').style.display='none';
 routePicker($('goals'),$('mainRoutes'),s,k=>action('goal/'+k));
 $('trial').textContent=demo?'退出示例':'试用示例';$('trial').className=demo?'active':'';
 $('saves').innerHTML=icon('save')+' 存档';$('help').innerHTML=icon('info',19);
 $('round').innerHTML=demo?'示例 · 第 '+s.round+' 轮':'第 '+s.round+' 轮';
 $('status').textContent='已建 '+view.occupied.length+' / 81';
 $('undo').innerHTML=icon('undo');$('redo').innerHTML=icon('redo');$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('layout').innerHTML=icon('grid',16)+(square?' 菱形':' 方格');
 $('edit').className=editing?'active':'';$('edit').innerHTML=icon(editing?'ok':'edit',16)+(editing?' 完成校准':' 校准盘面');
 $('mainReport').innerHTML=routeInfo(s,sel<0&&!editing?plan:[]);
 palette();board();result();
}
