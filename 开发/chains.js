'use strict';
// The simulator does not roll a collapse. It tests two concrete changes:
// losing a pendant room and a spent room becoming an ordinary Path.
// A central twig must never be used as evidence that an outer end is safe.
function createChainGuard({start,at,cells,around,special,link,road,build,snake,inner,rim,hydra,chainStage,isEdge,cutSite}){
 const future=new Set([...rim,...inner]);
 const feeds=[cells('E8 E7 D7 C7 B7 B8'),cells('E8 E7 E6 D6 C6 C7 B7 B8'),cells('E8 E7 E6 D6 C6 B6 B7 B8')];
 // A spare beside the normal B8 approach is possible if there is still
 // a complete alternative approach. No occupied tile is assumed to vanish.
 function approach(v,blocked=[]){
   if(v.t[at('D9')]&&v.t[at('D9')]!=='golem'||v.t[at('C9')]&&v.t[at('C9')]!=='smith'||v.t[at('B9')])return null;
   return feeds.find(line=>line.every((a,n)=>!blocked.includes(a)&&
     (v.t[a]?road(v.t[a])&&(a!==at('B8')||v.adj[a].length===1):
     around[a].every(j=>!v.t[j]||j===(n?line[n-1]:start)||j===line[n+1]))))||null;
 }
 // Look from the next temporary socket back to a live road. A future
 // Path links to every neighbour, so an occupied side square can block
 // a route even if the socket and every square in the corridor are free.
 const gateRows=[
   [3,5,'A8','A7'],[5,7,'A6','B6'],[7,9,'A4','B4'],[9,11,'A2','B2'],
   [2,7,'I6','H6'],[7,9,'I4','H4'],[9,11,'I2','H2'],[11,13,'H1','G2']
 ].map(([lo,hi,goal,pad])=>({lo,hi,goal:at(goal),pad:at(pad),left:goal[0]==='A'}));
 const bridges=new WeakMap(),innerBypass=at('G7');
 function routeTo(v,pad,blocked,allowDetour=false){
   if(blocked.includes(pad))return null;
   if(v.t[pad])return road(v.t[pad])&&v.reached[pad]&&v.adj[pad].length===1?[pad]:null;
   const queue=[[pad]],seen=new Set([pad]);
   for(let n=0;n<queue.length;n++){
     const path=queue[n],i=path[0];
     const adjacent=around[i].filter(j=>v.t[j]);
     if(adjacent.length){
       const j=adjacent[0];
       if(adjacent.length===1&&road(v.t[j])&&v.reached[j]&&j!==at('F9'))return [j,...path];
       continue;
     }
     for(const j of around[i]){
       if(seen.has(j)||blocked.includes(j)||v.t[j]||j===at('F8')||
         (future.has(j)&&!(allowDetour&&j===innerBypass)))continue;
       seen.add(j);queue.push([j,...path]);
     }
   }
   return null;
 }
 function pending(v,blocked=[]){
   const old=bridges.get(v);
   if(old&&old.blocked===blocked)return old.items;
   const {l,r,linked}=chainStage(v),items=[];
   if(!linked)for(const gate of gateRows){
     const n=gate.left?l:r;
     if(n<gate.lo||n>=gate.hi||v.t[gate.goal]||blocked.includes(gate.goal))continue;
     const straight=routeTo(v,gate.pad,blocked);
     const backup=!gate.left&&(!straight||straight.length>5)&&routeTo(v,gate.pad,blocked,true);
     const path=backup&&(!straight||backup.length+1<straight.length)?backup:straight;
     if(path)items.push({...gate,path,detour:path.includes(innerBypass)});
   }
   bridges.set(v,{blocked,items});return items;
 }
 function blockedBridge(v,w,blocked){
   for(const gate of pending(v,blocked)){
     if(w.t[gate.goal]||gate.goal===at('H1')&&w.t[at('G1')])continue;
     const next=pending(w,blocked).find(it=>it.goal===gate.goal);
     if(!next||next.path.length>Math.max(8,gate.path.length))return gate;
   }
   return null;
 }
 // On the projected board, test every exposed end individually. Dropping
 // an apparently disposable end can still reduce a nearby level. A live
 // approach to a future corner is never advertised as disposable padding.
 function watch(s,v,board){
   const stats=inspect('snake',v,board),guarded=new Set(),warnings=new Map();
   for(const gate of pending(v,s.blocked))for(const i of gate.path)guarded.add(i);
   for(const i of approach(v,s.blocked)||[])guarded.add(i);
   const loose=[],supply=[],atRisk=[];
   for(const i of [...stats.exposed,...stats.loose]){
     const loss=remove('snake',v,board,i,s.limit);
     const neighbour=v.adj[i][0];
     const next=neighbour!==start&&v.adj[neighbour]?.length===2&&core('snake',v,neighbour)&&
        !board[neighbour]?.lock&&!road(v.t[neighbour])&&!special.includes(v.t[neighbour])?neighbour:null;
     const exposed=stats.exposed.includes(i);
     if(exposed||loss.broken.length||loss.weakened.length||next!=null){
       atRisk.push(i);
       warnings.set(i,{...loss,next,weight:loss.broken.length*60+loss.weakened.length*28+(next!=null?16:0)+(exposed?12:0)});
     }else if(guarded.has(i))supply.push(i);
     else loose.push(i);
   }
   atRisk.sort((a,b)=>warnings.get(b).weight-warnings.get(a).weight);
   return {...stats,loose,supply,atRisk,warnings};
 }
 const axis=new Set(cells('E5 E6 E7 E8 E9'));
 const rewards=new Set(['prize','key','arch','vault']);
 const devices=new Set(['corrupt','mage','alch']);
 const center=new Set(cells('E8 E7 E6 E5 E4 C4 D4 F4 C5 D5 F5 C6 D6 F6'));
 const central=i=>!future.has(i)&&i!==start;
 const active=g=>g==='snake'||g==='hydra';
 function core(g,v,i){
   if(i===start)return true;
   if(g==='hydra')return hydra.access(v).core.has(i)||axis.has(i);
   return isEdge(i)||inner.includes(i)&&!road(v.t[i]);
 }
 function riskRoom(t){return rewards.has(t)||devices.has(t);}
 // Check the footprint of a possible Path. Only orthogonally adjacent live
 // neighbours that have no current edge can acquire a new connection.
 function crosses(v,i,g){
   if(!riskRoom(v.t[i])||road(v.t[i]))return false;
   return around[i].some(j=>v.reached[j]&&!v.adj[i].includes(j)&&(core(g,v,i)||core(g,v,j)));
 }
 // Prune disposable leaves up to (but not through) important rooms.
 // This is a deterministic topology test, not a probability or a guarantee.
 function inspect(g,v,board){
   const main=[],exposed=[],loose=[],risk=[],padding=new Set(),depth=new Uint8Array(81);
   const degree=v.adj.map(a=>a?.length||0);
   for(const i of v.wave){
     if(core(g,v,i))main.push(i);
     if(crosses(v,i,g))risk.push(i);
   }
   const fixed=i=>core(g,v,i)||special.includes(v.t[i])||['vault','sac','power'].includes(v.t[i])||board[i]?.lock||board[i]?.plus;
   const q=v.wave.filter(i=>!fixed(i)&&degree[i]===1);
   for(const i of q)depth[i]=1;
   for(let n=0;n<q.length;n++){
     const i=q[n];
     if(padding.has(i))continue;
     padding.add(i);
     if(depth[i]===1)loose.push(i);
     for(const j of v.adj[i])if(!padding.has(j)){
       degree[j]--;
       depth[j]=Math.max(depth[j],depth[i]+1);
       if(degree[j]===1&&!fixed(j))q.push(j);
     }
   }
   for(const i of main)if(i!==start&&!road(v.t[i])&&!board[i]?.lock&&v.adj[i].length===1&&!special.includes(v.t[i]))exposed.push(i);
   return {main,exposed,loose,risk,padding};
 }
 // Reserve both the next room AND the future edge into it. A room can
 // occupy a seemingly empty square today and close a second loop tomorrow.
 function spareScore(v,i,k,hand=[k]){
   const {l,r,linked,support}=chainStage(v),rs=road(k);
   const outerReady=linked||l===16&&r>=14;
   if(!central(i)||i===at('G4')&&!v.t.includes('arch')||k==='sac')return -Infinity;
   if(i===at('F8')||l<3&&i===at('C8'))return -Infinity;
   if(!rs&&!outerReady&&(i===at('E8')||i===at('E7')))return -Infinity;
   // Save alchemy for the first inner tile while the bridge is pending.
   if(outerReady&&!v.t[at('G8')]&&k==='alch'&&hand.indexOf(k)===hand.lastIndexOf(k))return -Infinity;
   if(!rs&&support.has(i)&&!linked)return -Infinity;
   // A filler must not tie the centre to an existing or future strand.
   // Device-to-Path conversions are separately evaluated below.
   if(around[i].some(j=>future.has(j)&&(link(k,v.t[j]||snake[j])||
       (j===at('F2')||j===at('B2'))&&link(k,'arm'))))return -Infinity;
   if(rs)return 22+(center.has(i)?8:0)+(i%9===4?9:0);
   return 14+(center.has(i)?6:0)-(devices.has(k)?2:0);
 }
 function hydraSpare(v,i,k){
   const a=hydra.access(v);
   if(road(k)||i===4||axis.has(i)||a.layout[i]||k==='sac')return -Infinity;
   if(around[i].some(j=>a.layout[j]&&!axis.has(j)&&link(k,a.layout[j])))return -Infinity;
   return 9;
 }
 // Check all operating edges after conversions. A centre branch must not
 // borrow a reward room or cost an existing chain a level or a power source.
 function safe(g,v,w,i,blocked){
   if(w.adj[i].some(j=>special.includes(w.t[j])))return false;
   for(const j of v.wave){
     if(!core(g,v,j))continue;
     if(w.level[j]<v.level[j]||w.power[j]<v.power[j]||v.adj[j].some(a=>!w.adj[j].includes(a)))return false;
   }
   if(g==='snake'&&central(i)&&chainStage(v).l<3&&approach(v,blocked)&&!approach(w,blocked))return false;
   if(g==='snake'&&central(i)&&blockedBridge(v,w,blocked))return false;
   return true;
 }
 // Every prefix is evaluated separately. Reward expendable leaves and
 // prefer a free end. Avoid a new hazardous contact even if it is legal.
 function delta(g,v,w,i,medal){
   let value=0;
   if(!core(g,w,i)){
     const leaf=w.adj[i].length===1;
     if(leaf&&!rewards.has(w.t[i])){
       const prev=w.adj[i][0];
       if(!core(g,v,prev)&&v.adj[prev]?.length===1)value+=3;
       else value+=7;
     }
     if(g==='snake'&&medal&&!road(w.t[i]))value-=50;
     if(g==='hydra'&&medal&&!hydra.inspect(v).tips.has(w.adj[i][0]))value-=40;
   }
   for(const j of [i,...around[i]])if(w.reached[j]&&crosses(w,j,g)&&(!v.reached[j]||!crosses(v,j,g)))value-=core(g,w,i)?4:15;
   return value;
 }
 // Compare whole layouts, without assuming any particular random roll.
 // Examples: two independent ends versus a long twig off one hub,
 // or a newly spent device which could connect two independent lines.
 function resilience(s,v){
   const a=inspect(s.goal,v,s.board);
   const locks=(s.medals||[]).filter(m=>m.id==='juatalotli'&&!m.review).length;
   const open=a.exposed.length;
   const branches=Math.min(a.loose.length,5),reserve=Math.min(a.padding.size,10);
   let score=branches*10+reserve*2-Math.max(0,open-locks)*6-a.risk.length*7;
   if(s.goal==='snake'){
     if(road(v.t[at('E8')]))score+=16;
     if(road(v.t[at('E7')]))score+=10;
     // A short viable approach makes later repairs cheaper.
     const feed=approach(v,s.blocked);
     if(feed)score-=3*(feed.length-feeds[0].length);
     for(const p of pending(v,s.blocked))score-=(p.detour?22:0)+Math.max(0,p.path.length-4)*2;
   }
   return score;
 }
 function scenario(s,steps,index){
   const board=s.board.slice(),g=s.goal;
   for(const {i,k} of steps.slice(0,index))board[i]={t:k};
   const v=build(board,s.limit),{i,k}=steps[index];
   board[i]={t:k};
   const w=build(board,s.limit),stats=inspect(g,w,board);
   const final=board.slice();
   for(const m of steps.slice(index+1))final[m.i]={t:m.k};
   const planned=build(final,s.limit);
   const loss=remove(g,planned,final,i,s.limit);
   const cut=w.loops>v.loops?cutSite(s,w,board):-1;
   const leaf=stats.loose.includes(i)&&!loss.broken.length&&!loss.weakened.length;
   const affected=stats.main.filter(j=>j!==i&&(w.level[j]>v.level[j]||w.power[j]>v.power[j]||v.t[j]!==w.t[j]));
   const hazard=stats.risk.find(j=>j===i||around[i].includes(j)&&!crosses(v,j,g));
   let newLink=-1;
   if(hazard!=null){
     const alt=board.slice();alt[hazard]={t:'R15'};
     const path=build(alt,s.limit);
     if(path.loops>w.loops)newLink=hazard;
   }
   return {i,v,w,stats,cut,leaf,affected,newLink,loss};
 }
 // Stress-test a single missing tile, including downstream placements.
 // Actual mid-chain degradation may leave a Path instead of a gap.
 function remove(g,v,board,i,limit){
   const copy=board.slice();copy[i]=null;
   const after=build(copy,limit),broken=[],weakened=[];
   for(const j of v.wave)if(i!==j&&core(g,v,j)){
     if(!after.reached[j])broken.push(j);
     else if(after.level[j]<v.level[j]||after.power[j]<v.power[j]||after.t[j]!==v.t[j])weakened.push(j);
   }
   return {broken,weakened};
 }
 return {active,core,inspect,watch,scenario,pending,blockedBridge,spareScore,hydraSpare,safe,delta,approach,remove,resilience};
}
if(typeof module!=='undefined')module.exports=createChainGuard;
