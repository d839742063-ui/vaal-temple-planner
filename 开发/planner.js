'use strict';
// Grid indices run from A1 (0) to I9 (80). Clockwise 45° in game view.
const Temple=(()=>{
const ids=Array.from({length:81},(_,i)=>i),start=76,end=4;
const x=i=>i%9,y=i=>Math.floor(i/9),pos=(a,b)=>b*9+a;
const label=i=>'ABCDEFGHI'[x(i)]+(y(i)+1);
const dirs=ids.map(i=>[y(i)?i-9:-1,x(i)<8?i+1:-1,y(i)<8?i+9:-1,x(i)?i-1:-1]);
const around=dirs.map(d=>d.filter(i=>i>=0));
const dist=(i,j)=>Math.abs(x(i)-x(j))+Math.abs(y(i)-y(j));
const road=t=>t?.[0]==='R',mask=t=>road(t)?+t.slice(1):0;
const types=['smith','golem','power','arm','guard','cmd','spy','alch','mage','corrupt','sac','vault','flesh','doc'];
const special=['arch','key','prize'],extras=['legion','asc'];
const up={guard:['cmd','arm','spy','flesh'],cmd:['guard','asc'],arm:['smith','alch'],smith:['golem'],power:['mage','sac'],legion:['arm','spy','flesh'],flesh:['doc'],doc:['flesh'],asc:['flesh'],alch:['mage'],mage:['sac'],corrupt:['mage','sac']};
const link=(a,b)=>!!a&&!!b&&(road(a)||road(b)||special.includes(a)||special.includes(b)||up[a]?.includes(b)||up[b]?.includes(a));
const points={smith:1,golem:2,flesh:1,asc:1};
function makeTemplates(){
 const forge={},queen={},snake={};
 for(let r=0;r<9;r++)queen[pos(4,r)]='R15';
 for(let r=3;r<9;r++){
   forge[pos(4,r)]='R15';
   for(const side of [-1,1]){
     let line=['smith','golem','smith','arm'];
     if((r===8&&side<0)||(r===5&&side>0))line=['power','mage','alch','arm'];
     if((r===6&&side<0)||(r===4&&side>0))line=['guard','cmd','guard','arm'];
     line.forEach((t,j)=>forge[pos(4+side*(j+1),r)]=t);
   }
 }
 snake[start]='R15';
 for(const s of [-1,1]){
  const track=[];
  for(let d=1;d<=4;d++)track.push(pos(4+s*d,8));
  for(let r=7;r>=0;r--)track.push(pos(4+4*s,r));
  for(let d=3;d>=1;d--)track.push(pos(4+s*d,0));
  const seq=s<0?['guard','cmd','guard','arm','alch','mage','corrupt','sac','mage','alch','arm','guard','spy','guard','arm']:['R15','alch','arm','guard','spy','guard','arm','alch','mage','power','mage','alch','arm','guard','cmd'];
  track.forEach((i,n)=>snake[i]=seq[n]);
 }
 return {forge,queen,snake};
}
const templates=makeTemplates();
function build(board,limit=3) {
 const raw=board.map(c=>c?.t||''),t=raw.slice(),adj=Array(81),occupied=[],level=new Uint8Array(81),power=new Uint8Array(81);
 const near=(i,k)=>around[i].some(j=>t[j]===k);
 for(let i=0;i<81;i++)if(raw[i]){
   occupied.push(i);
   if(raw[i]==='guard'||raw[i]==='legion'){
    if(near(i,'flesh'))t[i]='asc';else if(near(i,'spy'))t[i]='legion';
   }
 }
 const reached=new Uint8Array(81),depth=new Int16Array(81).fill(-1);
 for(const i of occupied)adj[i]=around[i].filter(j=>link(t[i],t[j]));
 let wave=t[start]?[start]:[],edges=0;
 if(wave.length)reached[start]=1,depth[start]=0;
 for(let n=0;n<wave.length;n++){
   let i=wave[n];edges+=adj[i].length;
   for(const j of adj[i])if(!reached[j]){wave.push(j);depth[j]=depth[i]+1;reached[j]=1;}
 }
 const count=(i,k)=>around[i].filter(j=>t[j]===k).length;
 const cap=(i,z)=>Math.min(limit,Math.max(board[i].lv||1,z)+(board[i].plus?1:0));
 for(const i of occupied){
   const a=t[i];let z=1;
   if(a==='cmd')z=Math.max(1,Math.min(3,count(i,'guard')+count(i,'asc')));
   if(a==='guard')z+=Number(near(i,'cmd'))+Number(near(i,'arm'));
   if(a==='legion')z=2+Number(near(i,'arm'));
   if(a==='asc')z=2;
   if(a==='smith')z+=Number(near(i,'golem'));
   if(a==='flesh')z+=Number(near(i,'doc'));
   if(a==='alch')z+=Math.min(2,count(i,'mage'));
   if(['arm','power','corrupt'].includes(a))z+=up[a].filter(k=>near(i,k)).length;
   level[i]=cap(i,z);
 }
 // Each generator contributes once per room. Only Paths conduct through tiles.
 for(const root of occupied)if(t[root]==='power'){
   const seen=new Set([root]),q=[[root,0]],radius=Math.min(3,level[root])+2;
   for(let n=0;n<q.length;n++){
    const [a,d]=q[n];if(d>=radius)continue;
    for(const b of around[a])if(!seen.has(b)){
     if(road(t[b])){seen.add(b);q.push([b,d+1]);}
     else if(a!==root&&points[t[b]]){seen.add(b);power[b]++;}
    }
   }
 }
 for(const i of occupied)if(points[t[i]])level[i]=Math.min(limit,Math.max(board[i].lv||1,(t[i]==='asc'?2:1)+(t[i]==='smith'&&near(i,'golem')?1:0)+(t[i]==='flesh'&&near(i,'doc')?1:0)+Math.min(points[t[i]],power[i]))+(board[i].plus?1:0));
 for(const i of occupied)if(['doc','mage'].includes(t[i])){
    const want=t[i]==='doc'?'flesh':'sac';
    level[i]=cap(i,Math.min(t[i]==='mage'?limit:3,Math.max(1,...around[i].filter(j=>t[j]===want).map(j=>level[j]))));
 }
 let front=ids.filter(i=>!t[i]&&(i===start||around[i].some(j=>reached[j]&&!special.includes(t[j]))));
 return {t,raw,level,adj,power,depth,occupied,reached,wave,front,loops:wave.length?edges/2-wave.length+1:0,arch:t.indexOf('arch'),key:t.indexOf('key'),queen:!!reached[end],sac:t.includes('sac')};
}
function legal(v,i,k){
 if(!Number.isInteger(i)||i<0||i>80||v.t[i]||k==='sac'&&v.sac)return false;
 if(i===start)return road(k)?!!(mask(k)&4):true;
 const ns=around[i],T=v.t;
 if(road(k))return ns.some(j=>v.reached[j]&&road(T[j])&&(mask(k)&(1<<dirs[i].indexOf(j))));
 if(k==='spy'&&ns.some(j=>T[j]==='guard'&&v.adj[j].some(u=>T[u]==='cmd')))return false;
 let final=k;
 if(k==='guard'){if(ns.some(j=>T[j]==='flesh'))final='asc';else if(ns.some(j=>T[j]==='spy'))final='legion';}
 for(const j of ns){
   const a=T[j];
   if(!v.reached[j]||special.includes(a))continue;
   if(road(a)){
     if(k!=='power'||(mask(a)&(1<<dirs[j].indexOf(i))))return true;
     continue;
   }
   if(!link(a,final))continue;
   if(k==='golem'&&a==='smith'&&v.adj[j].some(u=>T[u]==='golem'))continue;
   if(k==='mage'&&a==='corrupt'&&v.adj[j].some(u=>T[u]==='mage'))continue;
   if(k==='mage'&&a==='alch'&&v.adj[j].filter(u=>T[u]==='mage').length>=2)continue;
   if(k==='cmd'&&a==='guard'&&v.adj[j].some(u=>T[u]==='cmd'))continue;
   if(k==='spy'&&a==='legion'&&v.adj[j].some(u=>T[u]==='spy'))continue;
   if(k==='flesh'&&a==='asc'&&v.adj[j].some(u=>T[u]==='flesh'))continue;
   return true;
 }
 return false;
}
const isEdge=i=>x(i)===0||x(i)===8||y(i)===8||y(i)===0;
function match(g,i,k){const a=templates[g][i];return a&&(a===k||road(k)&&road(a));}
function gap(v,goal){if(goal<0)return 0;if(v.reached[goal])return 0;let d=dist(start,goal)+1;for(const a of v.wave)if(!special.includes(v.t[a]))d=Math.min(d,dist(a,goal));return d;}
function target(v){return v.key>=0?v.key:v.arch;}
// Route around an occupied middle lane. Reverse BFS returns only the nearest
// empty attachment sites. Direction and the actual card are checked separately.
function detour(v,s) {
 if(s.goal==='snake'||!v.t[start])return null;
 let r=8;
 while(r>=0&&v.reached[pos(4,r)]&&road(v.t[pos(4,r)]))r--;
 const low=s.goal==='forge'?3:0;
 if(r<low)return null;
 const closed=i=>v.t[i]||s.blocked.includes(i);
 if(!closed(pos(4,r)))return null;
 while(r>=low&&closed(pos(4,r)))r--;
 if(r<low)return null;
 const q=[pos(4,r)],seen=new Set(q),cost=new Uint8Array(81);
 let best=100,sites=[];
 for(let n=0;n<q.length;n++){
   const a=q[n];if(cost[a]>best)break;
   if(around[a].some(b=>v.reached[b]&&road(v.t[b]))){sites.push(a);best=cost[a];}
   for(const b of around[a])if(!closed(b)&&!seen.has(b)){seen.add(b);cost[b]=cost[a]+1;q.push(b);}
 }
 return sites;
}
function quick(v,g,k,i,bypass){
 let pts=0,mid=x(i)===4,rs=road(k),linked=0,tail=0,fit=match(g,i,k);
 const ns=around[i];
 for(const j of ns)if(v.reached[j]&&link(k,v.t[j])){linked++;tail=Math.max(tail,v.depth[j]);}
 const loop=Math.max(0,linked-1);
 if(i===start)return rs?90+(g==='forge'&&(mask(k)&8)?5:0):-130;
 if(bypass?.includes(i))return rs?46:-115;
 if(g==='forge'){
   if(templates.forge[i]==='power'&&k!=='power'&&!v.t.includes('power'))return -140;
   if(templates.forge[i]==='smith'&&Math.abs(x(i)-4)===1&&k!=='smith'&&k!=='power')return -120;
   if(mid&&y(i)>=3)return rs?48-10*loop+(i===pos(4,5)&&(mask(k)&2)?6:0):-130;
   if(fit)pts+=27;
   if(y(i)>=3&&!mid){
    if(rs)pts-=42;
    else if(!fit)pts-=24;
    if(k==='smith')pts+=17;
    if(k==='power')pts+=v.t.includes('power')?4:12;
    if(k==='golem'&&ns.some(j=>v.t[j]==='smith'))pts+=19;
    if(k==='arm'&&ns.some(j=>v.t[j]==='smith'))pts+=10;
    if(k==='smith'&&Math.abs(x(i)-4)===1)pts+=9;
   }else pts+=rs?12:7;
   pts-=loop*18;
   if(i===end)pts-=75;
 }else if(g==='queen'){
   const z=target(v),key=v.key>=0;
   const gapNow=z>=0?gap(v,z):0;
   if(mid)pts+=rs?45:(i===end?30:-105);
   else{
    pts+=rs?-2:-8;
    if(y(i)<3&&Math.abs(x(i)-4)<=1)pts-=14;
    if(rs&&y(i)<2)pts+=7;
   }
   if(z>=0&&gapNow>0){
    const delta=gapNow-dist(i,z);
    if(delta>0)pts+=rs?32:13;
    if(dist(i,z)===1)pts+=key&&!v.queen?4:32;
   }
    if(!mid&&!rs&&linked===1&&y(i)<5&&Math.abs(x(i)-4)>=2)pts+=8;
   pts-=loop*10;
 }else{
   pts+=({guard:9,cmd:10,spy:11,arm:9,alch:14,mage:11,corrupt:12,sac:9,golem:2,smith:2,vault:6,flesh:2,doc:1})[k]||0;
   if(isEdge(i)){
    pts+=rs?(i===77?21:-14):13;
    if(fit)pts+=8;
    if(tail===0&&!fit&&!['guard','arm','spy','alch'].includes(k))pts-=15;
   }else{
    if(mid&&rs)pts+=y(i)>=4?8:-15;
    else pts+=Math.abs(x(i)-4)<=2?1:3;
   }
   if(i===end)pts-=100;
   if(v.arch>=0&&dist(i,v.arch)===1&&!v.reached[v.arch])pts-=40;
   pts+=Math.min(tail,14)*.4;
   pts-=loop*90;
 }
 return pts;
}
function bonus(v,g){
 let pts=0;
 if(g==='queen'){
  const z=target(v);
  pts-=gap(v,end)*11;
  if(z>=0)pts-=gap(v,z)*11;
  if(v.queen)pts+=90;
  if(v.key>=0&&v.reached[v.key])pts+=v.queen?210:-105;
  if(v.key<0&&v.arch>=0&&v.reached[v.arch])pts+=96;
 }else if(g==='forge'){
  for(const i of v.wave){
   let k=v.t[i];
   if(k==='smith')pts+=(v.level[i]-1)*23+(v.power[i]?17:0);
   if(k==='power')pts+=(v.level[i]-1)*9;
   if(k==='golem')pts+=(v.level[i]-1)*6;
  }
 }else{
  for(const i of v.wave){
    let k=v.t[i];
    if(k==='legion')pts+=16;
    if(['alch','cmd','corrupt','arm','mage'].includes(k))pts+=(v.level[i]-1)*7;
  }
  pts-=v.loops*45;
 }
 return pts;
}
const forbidden=(s,k,i)=>s.blocked.includes(i)||s.ban.includes(k+'@'+i);
function allowed(s,v,k){return v.front.filter(i=>!forbidden(s,k,i)&&legal(v,i,k));}
// A single conditional move if the preferred route would leave every card unused.
// Relax the strategic score threshold only. Never bypass placement or exclusion rules.
function alternative(s){
 const v=build(s.board,s.limit),g=s.goal,bypass=detour(v,s);
 let choice=null,best=-Infinity;
 for(const k of new Set(s.hand))for(const i of allowed(s,v,k)){
   const board=s.board.slice();board[i]={t:k};
   const w=build(board,s.limit);
   if(!w.reached[i]||v.wave.some(j=>!w.reached[j])||g==='snake'&&w.loops>v.loops)continue;
   const score=quick(v,g,k,i,bypass)+bonus(w,g);
   if(score>best){best=score;choice={i,k};}
 }
 return choice;
}
// A Uromoti is a separate source of a specific room. Prefer a real card of
// the same kind, then use the first matching medallion exactly once.
function grants(s){
 return s.rewardPhase&&!s.hand.length?[]:(s.medals||[]).filter(m=>m.id==='uromoti'&&!m.review&&types.includes(m.room));
}
function solve(s){
 const extra=grants(s),pool=s.hand.concat(extra.map(m=>m.room)),groups=new Map();
 for(const m of extra){if(!groups.has(m.room))groups.set(m.room,[]);groups.get(m.room).push(m.slot);}
 const g=s.goal,base=build(s.board,s.limit),baseBonus=bonus(base,g),width=pool.length>7?26:42;
 let best={score:0,steps:[]},beam=[{v:base,board:s.board,hand:pool,steps:[],score:0,immediate:0}],checked=0;
 for(let n=0;n<pool.length;n++){
  const next=[],seen=new Set();
  for(const parent of beam){
   let v=parent.v,cand=[],bypass=detour(v,s);
   for(const k of new Set(parent.hand)){
    const slots=groups.get(k);
    const medalSlot=slots?.[slots.length-parent.hand.filter(t=>t===k).length];
    for(const i of allowed(s,v,k)){
     // Saving a finite medallion is preferable to filling an unhelpful gap.
     let p=quick(v,g,k,i,bypass)-(medalSlot==null?0:19);
     if(p>-85)cand.push({i,k,p,medalSlot});
    }
   }
   cand.sort((a,b)=>b.p-a.p||a.i-b.i);
   let byCard={};
   for(let c=0;c<cand.length;c++){
    const {i,k,p,medalSlot}=cand[c];
    if(n>0&&c>=14&&(byCard[k]||0)>=2)continue;
    byCard[k]=(byCard[k]||0)+1;
    const steps=parent.steps.concat(medalSlot==null?{i,k}:{i,k,medalSlot});
    const hash=steps.map(q=>q.i+'='+q.k).sort().join(',');
    if(seen.has(hash))continue;
    seen.add(hash);
    const board=parent.board.slice();board[i]={t:k};
    const w=build(board,s.limit);checked++;
    if(!w.reached[i]||v.wave.some(j=>!w.reached[j]))continue;
    if(g==='snake'&&w.loops>v.loops)continue;
    const hand=parent.hand.slice();hand.splice(hand.indexOf(k),1);
    const immediate=parent.immediate+p*(1-n*.012);
    const score=immediate+bonus(w,g)-baseBonus;
    const child={score,immediate,steps,board,hand,v:w};
    if(score>best.score+0.01)best=child;
    next.push(child);
   }
  }
  if(!next.length)break;
  next.sort((a,b)=>b.score-a.score);
  beam=next.slice(0,width);
 }
 return {steps:best.steps,checked};
}
return {ids,start,end,label,x,y,pos,dirs,around,road,mask,types,special,extras,link,templates,build,legal,allowed,grants,solve,alternative,match,dist,isEdge,points};
})();
if(typeof module!=='undefined')module.exports=Temple;
if(typeof document==='undefined'&&typeof self!=='undefined')self.onmessage=e=>{try{self.postMessage(Temple.solve(e.data));}catch(err){self.postMessage({error:String(err)});}};
