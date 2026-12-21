'use strict';
// Slots are the six positions in the game's right-hand tray, independent of hand order.
const M=(()=>{
 const kinds={
   uromoti:['送房','武罗摩提'],quipolatl:['升阶','奎波拉特尔'],juatalotli:['保护','华塔洛蒂'],
   puhuarte:['重掷手牌','普华特'],hayoxi:['重掷秘藏','海幽夏'],estazunti:['加秘藏','埃斯塔祖提'],zantipi:['加词缀','赞提佩']
 };
 const key=m=>m.slot+1;
 const name=m=>kinds[m.id]?.[0]||'待核对';
 function clean(list=[]){
   if(!Array.isArray(list)||list.length>6)throw Error('纹章数量异常');
   const seen=new Set();
   return list.map(m=>{
     if(!Number.isInteger(m.slot)||m.slot<0||m.slot>5||seen.has(m.slot)||typeof m.id!=='string'||m.id&&!Object.hasOwn(kinds,m.id))throw Error('纹章位置或类型异常');
     seen.add(m.slot);
     const room=m.id==='uromoti'&&T.types.includes(m.room)?m.room:'';
     return {id:m.id,room,slot:m.slot,review:!!m.review||!m.id||m.id==='uromoti'&&!room};
   }).sort((a,b)=>a.slot-b.slot);
 }
 function weight(goal,t){
   const ranks={
    forge:{smith:100,power:82,golem:58,arm:42,cmd:23,guard:21,mage:24,sac:22},
    snake:{legion:100,asc:90,alch:86,spy:76,guard:67,arm:62,corrupt:55,mage:52,cmd:49,sac:42},
    queen:{power:22,cmd:20,smith:18}
   };
   return ranks[T.isQueen(goal)?'queen':goal==='hydra'?'forge':goal][t]||0;
 }
 function sacrifice(state,steps,v,board){
   const chamber=v.t.indexOf('sac');
   if(state.redraw)return null;
   if(!state.sacrifices){
     if(steps.some(m=>m.k==='sac'))return {text:'放下献祭室后查看新牌',note:'出现红剑「献祭间」时重新截图，再决定献祭目标。'};
     return null;
   }
   const skip=note=>({text:'暂留献祭间',note});
   if(chamber<0||!v.reached[chamber])return skip('未找到已连通的献祭室，请先核对盘面。');
   if(state.sacReview)return skip('请先在「修正识别」中核对盘面疑问格。');
   if(v.level[chamber]>=state.limit)return skip('显示已达上限，请核对游戏预览。用过升阶纹章时，基础等阶可能不同。');
   if(state.goal==='snake'){
     const i=T.cutSite(state,v,board);
     if(i>=0)return {i,chamber,text:(steps.length?'放牌后':'')+'拆 '+T.label(i)+' 临时通路 → '+T.label(chamber)+' 升阶',
       note:'先确认红剑只移除 '+T.label(i)+'，其余全通。不能单拆就别合环，成功后重新截图。'};
     return skip('蛇庙的红剑留给临时接路和合环。没有找到能安全移除的接点，先核对实机。');
   }
   const buffers=state.goal==='hydra'?T.hydra.inspect(v).tails.flatMap(t=>t.tail):[];
   const pool=[];
   for(const i of v.wave){
     const t=v.t[i],c=board[i];
     // A tentative suggestion must never consume a newly recommended move, a
     // modifier-bearing tile, a connector, a valuable chain or a special room.
     if(buffers.includes(i)||!state.board[i]||i===T.start||i===T.end||i===chamber||T.special.includes(t)||
        t==='vault'||c.lock||c.plus||v.level[i]>1||v.adj[i].length!==1||
        T.match(state.goal,i,t,v)||weight(state.goal,t)>=40||
        T.isQueen(state.goal)&&T.x(i)===4)continue;
     const copy=board.slice();copy[i]=null;
     const w=T.build(copy,state.limit);
     if(v.wave.some(j=>j!==i&&(!w.reached[j]||v.t[j]!==w.t[j]||w.level[j]<v.level[j]||w.power[j]<v.power[j])))continue;
     pool.push({i,score:weight(state.goal,t)+(T.road(t)?12:0)});
   }
   pool.sort((a,b)=>a.score-b.score||a.i-b.i);
   if(!pool.length)return skip('未找到低价值末端格。保留主路、供能和有纹章的房间。');
   const i=pool[0].i;
   return {i,chamber,text:(steps.length?'放牌后':'')+'献祭 '+T.label(i)+' '+N(v.t[i])+' → '+T.label(chamber)+' 升阶',
     note:'仅当游戏允许且预览只移除该格时使用。献祭室预计 '+v.level[chamber]+' → '+(v.level[chamber]+1)+' 阶，完成后重新截图。'};
 }
 function advise(state,steps=[]){
   const board=state.board.slice();
   for(const q of steps)board[q.i]={t:q.k};
   const v=T.build(board,state.limit);
   const sac=sacrifice(state,steps,v,board);
   const taken=new Set([T.start,sac?.i,sac?.chamber]);
   const chain=state.goal==='snake'?T.chains.watch(state,v,board):null;
   const available=i=>!taken.has(i)&&!board[i].plus&&!board[i].lock&&!T.special.includes(v.t[i])&&v.t[i]!=='vault';
   const after=steps.length?'放牌后':'开庙前';
   const used=new Set(),rows=[];
   const priority=m=>chain&&m.id==='juatalotli'?1.5:({uromoti:0,puhuarte:1,quipolatl:2,juatalotli:3})[m.id]??4;
   for(const m of [...(state.medals||[])].sort((a,b)=>priority(a)-priority(b)||a.slot-b.slot)){
     const r={...m,kind:'hold',text:'保留',note:''};
     rows.push(r);
     if(m.review||!m.id){r.kind='review';r.text='请核对';r.note='确认种类和房型后再加入推荐。';continue;}
     if(state.redraw){r.note='重掷后请先重新截图。';continue;}
     if(state.rewardPhase&&!state.hand.length&&m.id!=='estazunti'){r.note='当前在选秘藏，回到普通搭建阶段再截图。';continue;}
     if(m.id==='uromoti'){
       const n=steps.findIndex(q=>q.medalSlot===m.slot);
       if(n<0){r.note='暂不消耗'+N(m.room)+'，等合适的空位。';continue;}
       r.i=steps[n].i;r.kind='place';r.n=n;r.text='第 '+(n+1)+' 步 · '+N(m.room)+' → '+T.label(r.i);
       r.note='用这枚纹章添加房间，再按推荐落位。';continue;
     }
     const upgrade=m.id==='quipolatl';
     if(upgrade||m.id==='juatalotli'){
       if(['forge','hydra'].includes(state.goal)&&!upgrade&&rows.slice(0,-1).some(q=>q.id==='juatalotli'&&q.kind==='target')&&
           !state.medals.some(q=>q.id==='juatalotli'&&!q.review&&q.slot>m.slot)){
         r.note='前面的保护已安排，按视频思路留最后一枚备用。';continue;
       }
       const list=[];
       for(const i of v.wave){
         const t=v.t[i];
         if(!available(i))continue;
         let score=weight(state.goal,t);
         if(upgrade){
           if(state.goal==='hydra'&&(t==='corrupt'||t==='alch'||t==='mage'))continue;
           if(state.goal==='snake'&&t==='alch'&&v.level[i]>=2)continue;
           if(['forge','hydra'].includes(state.goal)&&t==='smith'&&v.power[i])score+=40;
           if(state.goal==='snake'&&!T.isEdge(i)&&(t==='mage'||t==='corrupt'))score+=35;
           if(T.road(t)||v.level[i]>=state.limit||t==='sac'||score<20)continue;
           score+=v.level[i]*6+(v.level[i]===state.limit-1?14:0);
         }else{
           if(T.road(t))score=T.match(state.goal,i,t,v)?80:0;
           if(['forge','hydra'].includes(state.goal)&&t==='power')score+=125;
           if(['forge','hydra'].includes(state.goal)&&i===67&&T.road(t))score+=70;
           if(chain){
             // Don't spend the lock on expendable padding or a future cut.
             if(i===77||T.road(t)||!chain.main.includes(i)&&!chain.warnings.has(i))continue;
             score+=chain.warnings.has(i)?175+chain.warnings.get(i).weight:chain.risk.includes(i)?70:30;
           }
           if(score<20)continue;
           score+=v.level[i]*8+(v.adj[i].length===1?23:0);
         }
         list.push({i,score});
       }
       list.sort((a,b)=>b.score-a.score||a.i-b.i);
       if(!list.length){r.note=upgrade?'暂无合适的未满阶核心房。':'暂时没有适合保护的关键格。';continue;}
       const i=r.i=list[0].i;taken.add(i);r.kind='target';
       r.text=after+' · '+T.label(i)+' '+N(v.t[i])+(upgrade?' '+v.level[i]+'→'+(v.level[i]+1)+' 阶':'');
       r.note=upgrade?'先看实机等阶和升级预览，满阶或已有纹章就留用。':(chain?.exposed.includes(i)?'这是外露的主链末端。':'')+'仅保这一格免于下次瓦解，确认游戏亮格再用。';
       continue;
     }
     if(used.has(m.id)){r.note='留待下一次机会，使用后先核对新面板。';continue;}
     used.add(m.id);
     if(m.id==='puhuarte'){
       const left=state.hand.length-steps.filter(q=>q.medalSlot==null).length;
       if(left<=0){r.note='没有要重掷的剩余普通手牌。';continue;}
       if(state.sacrifices||sac){r.note='先处理红剑「献祭间」，核对新手牌再考虑重掷。';continue;}
       r.kind='reroll';r.text=(steps.length?'放完推荐牌后':'现在可考虑')+'重掷余下 '+left+' 张';
       r.note='先放想保留的牌。会重掷剩余普通牌，不含秘藏牌，换牌后重新截图。';
     }else if(m.id==='hayoxi'){
       const i=v.wave.find(i=>v.t[i]==='prize');
       if(i==null){r.note='盘上没有已连通的秘藏奖励房。';continue;}
       r.kind='optional';r.i=i;r.text='不满意 '+T.label(i)+' 的奖励时重掷';r.note='先核对秘藏类型，重掷后重新截图。';
     }else if(m.id==='estazunti'){
       if(v.arch<0||!v.reached[v.arch]){r.note='先连通并击败建筑师，再安排额外秘藏。';continue;}
       r.kind='optional';r.text='击败建筑师后多放一张秘藏牌';r.note='进入秘藏选牌环节再按游戏提示使用。';
     }else if(m.id==='zantipi'){
       r.kind='optional';r.text='开庙前按难度决定是否加词缀';r.note='未满 8 条且能承受额外难度时再用。词缀随机，每 10 座衰减 1 条。';
     }
   }
   return {sac,rows};
 }
 const has=(state,steps=[])=>state.medals?.length||state.sacrifices||steps.some(m=>m.k==='sac');
 function summary(report){
   const entries=report.rows.map(r=>'纹章 '+key(r)+' '+name(r)+' · '+r.text);
   if(report.sac)entries.unshift(report.sac.text+(report.sac.i==null?' · '+report.sac.note:' · 请核对亮格和拆除预览'));
   return entries;
 }
 function editor(list,report,preview){
   let out=report.sac?'<div class="sacPlan"><b>献祭间　'+report.sac.text+'</b><span>'+report.sac.note+'</span></div>':'';
   out+='<div class="medalGrid">';
   for(let slot=0;slot<6;slot++){
     const m=list.find(m=>m.slot===slot),r=report.rows.find(m=>m.slot===slot),num=slot+1;
     out+='<div class="mSlot '+(m?.review?'needsCheck':m?'filled':'')+'"><div class="mHead">'+
       (preview&&m?.size?'<canvas data-crop="'+slot+'" width="76" height="76"></canvas>':'')+
       '<b>'+num+'</b><select data-medal="'+slot+'" aria-label="纹章 '+num+'">'+
       (m?.review&&!m.id?'<option value="?" selected>待核对</option>':'')+'<option value="">空位</option>'+
       Object.entries(kinds).map(([id,[title,who]])=>'<option value="'+id+'" '+(id===m?.id?'selected':'')+'>'+title+' · '+who+'</option>').join('')+'</select></div>';
     if(m?.id==='uromoti')out+='<select class="mRoom" data-room="'+slot+'" aria-label="纹章 '+num+' 的房型"><option value="">请选房型</option>'+T.types.map(k=>'<option value="'+k+'" '+(m.room===k?'selected':'')+'>'+N(k)+'</option>').join('')+'</select>';
     if(m?.review&&m.id&&(m.id!=='uromoti'||m.room))out+='<button class="mVerify" data-verify="'+slot+'">确认类型</button>';
     if(r)out+='<div class="mAdvice '+r.kind+'"><b>'+r.text+'</b><span>'+r.note+'</span></div>';
     out+='</div>';
   }
   return out+'</div>';
 }
 function bind(el,list,change){
   const set=(slot,id,room)=>{
      const old=list.find(m=>m.slot===slot);
      const next=list.filter(m=>m.slot!==slot);
      if(id)next.push({...old,slot,id,room,review:id==='uromoti'&&!room});
      change(next.sort((a,b)=>a.slot-b.slot));
   };
   for(const x of el.querySelectorAll('[data-medal]'))x.onchange=()=>{if(x.value!=='?')set(+x.dataset.medal,x.value,'');};
   for(const x of el.querySelectorAll('[data-room]'))x.onchange=()=>set(+x.dataset.room,'uromoti',x.value);
   for(const x of el.querySelectorAll('[data-verify]'))x.onclick=()=>{const m=list.find(z=>z.slot===+x.dataset.verify);set(m.slot,m.id,m.room);};
 }
 return {clean,advise,summary,has,editor,bind,name,key};
})();
