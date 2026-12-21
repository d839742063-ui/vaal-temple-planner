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
// Timed layouts from BV1fACeznELt. A reference is not a source of real cards.
const Q=typeof module==='undefined'?QueenRoute:require('./queen.js');
const guide=typeof module==='undefined'?makeRouteGuide:require('./guide-data.js');
const isQueen=g=>g==='queen'||g==='split';
const at=a=>pos(a.charCodeAt(0)-65,+a[1]-1);
const cells=list=>list.split(' ').map(at);
const coords=(keys,values)=>Object.fromEntries(cells(keys).map((i,n)=>[i,values[n]]));
const mirror=i=>pos(8-x(i),y(i));
const closeSmith=cells('D9 D8 D7 F9 F7');
const forgeAxis=cells('E9 E8 E7 E6 E5 E4 E3');
const left=cells('D9 C9 B9 A9 A8 A7 A6 A5 A4 A3 A2 A1 B1 C1 D1 E1');
const right=cells('F9 G9 H9 I9 I8 I7 I6 I5 I4 I3 I2 I1 H1 G1 F1');
const inner=cells('G8 G7 H7 H6 H5 H4 H3 H2 G2 F2 E2 D2 C2 B2');
const rim=[...left,...right.slice().reverse()];
const forge={
 ...Object.fromEntries(forgeAxis.map(i=>[i,'R15'])),
 ...coords('D9 C9 B9 A9 F9 G9 H9 I9',Array(2).fill(['smith','golem','smith','arm']).flat()),
 ...coords('D8 C8 B8 A8 F8 G8 H8 I8',['smith','golem','smith','guard','power','mage','alch','guard']),
 ...coords('D7 C7 B7 A7 F7 G7 H7',['smith','golem','arm','guard','smith','golem','smith']),
 ...coords('C6 B6 A6 H6 I6',['smith','arm','guard','arm','guard'])
};
const snake={
 [start]:'R15',
 ...Object.fromEntries(left.map((i,j)=>[i,j<12?(j%2?'smith':'golem'):['arm','alch','mage','corrupt'][j-12]])),
 ...Object.fromEntries(right.map((i,j)=>[i,j===0?'R15':j===3?'sac':j<3?['','mage','corrupt'][j]:j%2?'corrupt':'mage'])),
 ...Object.fromEntries(inner.map((i,j)=>[i,j<7?['alch','arm','guard','spy','guard','arm','guard'][j]:j%2?'cmd':'guard']))
};
const hydra=(typeof module==='undefined'?createHydra:require('./hydra.js'))({at,cells,mirror,flipped,around,road,mask,link,special,label,x,y,types});
const templates={forge,...Q.templates(),snake,hydra:hydra.layout};
const otherForge=Object.fromEntries(Object.entries(forge).map(([i,t])=>[mirror(+i),t]));
const routeGuide=goal=>guide(goal,templates);
const rightGen=at('F8'),leftGen=at('D8'),bridge=at('F9');
function flipped(v){
 if(v.t[rightGen]==='power')return false;
 if(v.t[leftGen]==='power')return true;
 const unavailable=i=>v.t[i]||road(v.t[67])&&!(mask(v.t[67])&(i===leftGen?8:2));
 return !!unavailable(rightGen)&&!unavailable(leftGen);
}
function template(g,v){
 if(g==='hydra'&&v)return hydra.access(v).layout;
 if(g==='forge'&&v&&flipped(v))return otherForge;
 if(g==='snake'&&v&&joined(v)&&!v.t[bridge]){
   const copy={...snake};delete copy[bridge];
   for(const i of inner)if(armDetour(i)&&!v.t[i]&&!legal(v,i,'cmd')&&legal(v,i,'arm'))copy[i]='arm';
   return copy;
 }
 return templates[g];
}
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
 // The video merges the two saturated ends at F1. Treat this exceptional
 // merge as conditional on the in-game highlight. The solver also simulates
 // an immediate cut and requires a real, usable sacrifice card.
 if(k==='mage'&&i===5&&canMerge(v))return true;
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
function match(g,i,k,v){const a=template(g,v)[i];return a&&(a===k||road(k)&&road(a));}
function gap(v,goal){if(goal<0)return 0;if(v.reached[goal])return 0;let d=dist(start,goal)+1;for(const a of v.wave)if(!special.includes(v.t[a]))d=Math.min(d,dist(a,goal));return d;}
function target(v){return v.key>=0?v.key:v.arch;}
// Route around an occupied middle lane. Reverse BFS returns only the nearest
// empty attachment sites. Direction and the actual card are checked separately.
function detour(v,s) {
 if(s.goal==='snake'||!v.t[start])return null;
 let r=8;
 while(r>=0&&v.reached[pos(4,r)]&&road(v.t[pos(4,r)]))r--;
 const low=s.goal==='forge'?2:s.goal==='hydra'?4:0;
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
function forgeScore(v,k,i){
 const j=flipped(v)?mirror(i):i,expected=forge[j],rs=road(k);
 if(forgeAxis.includes(j)){
   if(!rs)return -Infinity;
   if(j===67)return 85+(mask(k)&2?16:mask(k)&8?13:0);
   return y(j)>=4?62:39;
 }
 if(k==='power'&&j===rightGen)return 128;
 if(expected===k){
   if(closeSmith.includes(j))return 86;
   if(k==='golem'||k==='mage')return 84;
   if(k==='arm'&&y(j)===8)return 64;
   return 51;
 }
 // Reserve the main cluster. A generator on a different exit is a fallback
 // when the centre path has no suitable side outlet, or is not in hand yet.
 if(k==='power'&&!v.t.includes(k)&&Math.abs(x(i)-4)===1&&y(i)>=4){
   if(y(i)===5)return 45;
   if(closeSmith.includes(j)&&v.t[start]&&v.t[67])return -Infinity;
   return 25;
 }
 if(expected){
   if(v.t.includes('power')&&j===rightGen&&k==='smith')return 35;
   if(j===rightGen||closeSmith.includes(j)||expected==='golem'||expected==='smith')return -Infinity;
   return rs?-50:-8;
 }
 if(y(j)<=3&&j!==end){
   if(rs)return x(j)>0&&x(j)<8&&y(j)>0?28:11;
   return isEdge(j)?17:4;
 }
 if(j===end)return -Infinity;
 if(y(j)===4)return rs?9:4;
 return rs?-32:-12;
}
function joined(v){
 return rim.slice(0,-1).every((a,n)=>v.reached[a]&&v.adj[a].includes(n===0?start:rim[n-1]));
}
function canMerge(v){
 return !v.t[5]&&!v.loops&&road(v.t[bridge])&&rim.every(i=>i===5||i===bridge||v.reached[i]&&v.t[i]===snake[i]);
}
const armDetour=i=>i===at('F2')||i===at('B2');
const snakeMatch=(v,i)=>v.raw[i]===snake[i]||armDetour(i)&&v.t[i]==='arm'||snake[i]==='guard'&&['legion','asc'].includes(v.t[i])||i===bridge&&road(v.t[i]);
const pathCount=(v,line)=>{let n=0;while(n<line.length&&v.reached[line[n]]&&snakeMatch(v,line[n]))n++;return n;};
function readySword(s,v){
 const c=v.t.indexOf('sac');
 return !!s.sacrifices&&!s.sacReview&&!s.redraw&&c>=0&&v.reached[c]&&v.level[c]<s.limit;
}
// A loop is usable only if removing one specific temporary Path leaves the
// entire live chain and every existing upgrade intact. Never spend a lock.
function cutSite(s,v,board){
 if(s.goal!=='snake'||v.loops!==1||!readySword(s,v))return -1;
 const options=[];
 const closed=joined(v);
 if(closed)options.push(bridge);
 // At the top corners an earlier bridge can still meet the outer chain.
 // Allow only the corresponding temporary socket, with the same full
 // disconnect, upgrade, power and lock checks used by the lower bridges.
 else for(const [room,pad,prev] of [['C1','C2','B1'],['G1','G2','H1']]){
   const a=at(room),b=at(pad),j=at(prev);
   if(v.t[a]===snake[a]&&v.t[j]===snake[j]&&v.adj[a].includes(j)&&road(v.t[b]))options.push(b);
 }
 if(!closed)for(const a of rim){
   if(!['golem','mage','smith'].includes(v.t[a])||v.t[a]!==snake[a])continue;
   for(const b of v.adj[a]){
     if(b!==start&&b!==bridge&&(!isEdge(b)||b===at('A7'))&&road(v.t[b]))options.push(b);
   }
 }
 for(const i of new Set(options)){
   if(!road(v.t[i])||board[i].lock||board[i].plus||v.adj[i].length!==2)continue;
   const copy=board.slice();copy[i]=null;
   const after=build(copy,s.limit);
   if(after.loops||v.wave.some(j=>j!==i&&(!after.reached[j]||after.t[j]!==v.t[j]||after.level[j]<v.level[j]||after.power[j]<v.power[j])))continue;
   return i;
 }
 return -1;
}
const chains=(typeof module==='undefined'?createChainGuard:require('./chains.js'))({
 start,at,cells,around,special,link,road,build,snake,inner,rim,hydra,chainStage,isEdge,cutSite
});
const stageCache=new WeakMap();
function chainStage(v){
 if(stageCache.has(v))return stageCache.get(v);
 const l=pathCount(v,left),r=pathCount(v,right),linked=joined(v);
 // Roads approach the outside corner from inside the board. Do not build
 // through the outer strand merely because the next room cannot attach.
 const support=new Set();
 if(l<3)for(const i of chains.approach(v)||cells('E8 E7 D7 C7 B7 B8'))support.add(i);
 if(l>=3&&l<5)for(const i of cells('E8 E7 D7 C7 B7 A7'))support.add(i);
 if(r>=5&&r<11)for(const i of cells('E8 E7 E6 F6 G6 G5 G4 G3 G2 H'+(r<7?6:r<9?4:2)))support.add(i);
 if(l>=5&&l<11)for(const i of cells('E8 E7 D7 C7 C6 C5 C4 C3 C2 B'+(l<7?6:l<9?4:2)))support.add(i);
 const stage={l,r,linked,support};stageCache.set(v,stage);return stage;
}
function sideBroken(v,i){
 return (left.includes(i)?left:right).some(a=>v.reached[a]&&!snakeMatch(v,a)&&(!road(v.t[a])||a===left[0]));
}
function turnReady(s,v,hand){
 const base=at('G2'),corner=at('H1'),next=at('G1');
 if(!hand.includes('mage')||forbidden(s,'mage',corner)||!readySword(s,v)||!road(v.t[base])||
    !v.reached[base]||v.adj[base].length!==1||s.board[base]?.lock||s.board[base]?.plus)return false;
 const b=v.raw.map((k,j)=>s.board[j]||(k?{t:k}:null));
 b[next]={t:'corrupt'};
 const open=build(b,s.limit);
 if(open.loops||!legal(open,corner,'mage'))return false;
 b[corner]={t:'mage'};
 return cutSite(s,build(b,s.limit),b)===base;
}
function snakeScore(s,v,k,i,hand){
 const rs=road(k),{l,r,linked,support}=chainStage(v);
 if(i===bridge&&linked)return -Infinity;
 if(i===5&&k==='mage'&&canMerge(v))return 195;
 if(i===left[l]&&k===snake[i])return 128;
 if(i===right[r]&&(k===snake[i]||i===bridge&&rs))return i===bridge?104:123;
 if(linked&&i===inner[pathCount(v,inner)]){
   if(k===snake[i])return 119;
   if(armDetour(i)&&k==='arm'&&!legal(v,i,'cmd'))return 110;
 }
 if(r===12&&i===at('G1')&&k==='corrupt'&&turnReady(s,v,hand))return 124;
 if(rs&&l===2&&i===at('B8')&&hand.includes('golem')&&readySword(s,v)&&!forbidden(s,'golem',at('B9')))return 114;
 if(rs&&chains.pending(v,s.blocked).some(p=>p.path.includes(i)))return 64;
 if(support.has(i)&&rs)return 58;
 if(i===at('G4')&&!v.t.includes('arch'))return -Infinity;
 if(isEdge(i)){
   // Allow an existing off-template strand to continue, but never start one
   // by consuming the two empty gate positions with unrelated rooms.
   if(i===bridge||i===left[0])return -Infinity;
   if(snake[i]===k&&sideBroken(v,i))return 65;
   if(!rs&&sideBroken(v,i)&&['guard','cmd','arm','spy','alch','mage','corrupt','smith','golem'].includes(k))return 21;
   return -Infinity;
 }
 if(inner.includes(i)){
   if(linked&&snake[i]===k&&v.t[inner[pathCount(v,inner)]])return 47;
   if(!linked&&rs&&y(i)<=5&&x(i)===7&&r>=5)return 14;
   return -Infinity;
 }
 return chains.spareScore(v,i,k,hand);
}
function report(s,v){
 if(isQueen(s.goal))return Q.report(s,v);
 if(s.goal==='hydra')return hydra.report(s,v);
 if(s.goal==='forge'){
   const flippedBoard=flipped(v),gen=flippedBoard?leftGen:rightGen;
   const cluster=closeSmith.map(i=>flippedBoard?mirror(i):i);
   const count=cluster.filter(i=>v.reached[i]&&v.t[i]==='smith'&&v.power[i]).length;
   const missing=forgeAxis.find(i=>!v.reached[i]||!road(v.t[i]));
   const powered=v.wave.find(i=>v.t[i]==='power');
   const progress='中路 '+forgeAxis.filter(i=>v.reached[i]&&road(v.t[i])).length+'/7 · 核心供电 '+count+'/5';
   let next;
   const low=cluster.find(i=>!v.t[i]&&!s.blocked.includes(i));
   if(missing===start||missing===67)next='先把通路接到 E8，优先留侧向出口给发电机。';
   else if(powered==null)next=legal(v,gen,'power')&&!s.blocked.includes(gen)?'预留 '+label(gen)+' 给发电机，另一侧接铁匠、魔像、铁匠。':'E8 两侧出口受限，换可亮起的供电位，别堵中路。';
   else if(count<5&&low!=null)next='保住 '+label(powered)+' 发电机。优先补 '+label(low)+' 附近的铁匠和魔像。';
   else if(count<5)next='核对供电距离和已占位置。优先保发电机，补邻接奇术师。';
   else next='五个核心铁匠已供电。优先保护电源，多余通路铺在上方作缓冲。';
   return {progress,next};
 }
 const {l,r,linked}=chainStage(v),n=pathCount(v,inner);
 const projected=v.raw.map((k,i)=>s.board[i]||(k?{t:k}:null));
 const protection=chains.watch(s,v,projected);
 const exposed=protection.atRisk.map(label);
 const buffers=[
   {name:'缓冲末端',n:protection.loose.length,weak:!protection.loose.length},
   {name:'留意链尾',n:exposed.slice(0,3).join(' / ')||'无',weak:!!exposed.length},
   ...(protection.risk.length?[{name:'变路易串链',n:protection.risk.slice(0,2).map(label).join(' / '),weak:true}]:[])
 ];
 const progress=linked?'外圈已接 · 内链 '+n+'/'+inner.length:'左链 '+l+'/'+left.length+' · 右链 '+r+'/'+right.length;
 const gap=[left[l],right[r]].find(i=>i!=null&&(s.blocked.includes(i)||v.t[i]&&!snakeMatch(v,i)));
 const waiting=[left[l],right[r]].find(i=>i!=null&&!v.t[i]&&['golem','mage'].includes(snake[i])&&!legal(v,i,snake[i]));
 let next;
 if(v.loops)next='已有回路。按拆除预览检查是否可断开临时通路，先别加新环。';
 else if(linked){
   const nextId=inner[n],previous=n?inner[n-1]:at('G9');
   const obstruction=nextId==null?null:v.t[nextId]?nextId:around[nextId].find(j=>j!==previous&&v.reached[j]&&road(v.t[j]));
   if(obstruction!=null)next='内圈 '+label(nextId)+' 受 '+label(obstruction)+' '+(road(v.t[obstruction])?'临时通路':'现有房间')+' 影响。别填回 F9，等实际腾位或断开支路后重截。';
   else next=n<inner.length?'保持 F9 空位。从 G9 向内绕，核对 '+label(nextId)+' 的衔接，中央放缓冲房。':'外圈和内链已接。中央补缓冲，主链慎用会使房间瓦解的装置。';
 }
 else if(gap!=null)next=label(gap)+' 与示范不符或被禁放。保留原盘，沿可用链尾续接。';
 else if(canMerge(v)&&(s.board[bridge]?.lock||s.board[bridge]?.plus))next='F9 已标纹章，保留 F1 缺口。先核对 F9 是否可以拆除。';
 else if(canMerge(v)&&readySword(s,v))next='只在 F1 亮格、能单拆 F9 时用奇术师合环。成功后立即核对拆路。';
 else if(l+r>=30)next='先留合环缺口。需要红剑和可升阶的献祭室，确认能单拆 F9 再接。';
 else if(r===12&&!v.t[at('G1')])next='核对 G2 临时路。备好红剑、腐化和奇术后，从 G1 回接 H1，再单拆 G2。';
 else if(waiting!=null){
   const lane=chains.pending(v,s.blocked).find(o=>o.goal===waiting)?.path||(waiting===at('B9')?chains.approach(v,s.blocked):null);
   const empty=lane?.filter(i=>!v.t[i]);
   next=empty?.length?'为 '+label(waiting)+' 留路，通路从 '+empty.slice(0,4).map(label).join(' → ')+(empty.length>4?' …':'')+' 接入。合环前核对红剑。':
     label(waiting)+' 暂不能直连。先铺内侧临时通路，缺红剑时保持缺口。';
 }
 else if(l<2)next='从 D9 魔像、C9 铁匠起手。右路 F9 留通路，G9 接奇术师。';
 else next='左侧交替接魔像和铁匠，右侧交替接奇术师和腐化。中间留缓冲。';
 return {progress,next,buffers};
}
function quick(s,v,k,i,bypass,hand=s.hand){
 const g=s.goal,mid=x(i)===4,rs=road(k);
 if(i===start)return rs?90:-Infinity;
 if(canMerge(v)){
   if(i===5&&k==='mage'&&g!=='snake')return -Infinity;
   if(g==='snake'&&isEdge(i)&&(i!==5||k!=='mage'||!readySword(s,v)))return -Infinity;
 }
 const linked=around[i].filter(j=>v.reached[j]&&link(k,v.t[j])).length,loop=Math.max(0,linked-1);
 if(g==='snake')return snakeScore(s,v,k,i,hand);
 if(g==='hydra'){
   const main=hydra.score(v,k,i,bypass);
   return main===-Infinity?chains.hydraSpare(v,i,k):main;
 }
 if(g==='forge')return bypass?.includes(i)?rs?95:-Infinity:forgeScore(v,k,i)-loop*(y(i)<=3?2:16);
 let pts=Q.adjust(s,v,k,i,bypass);
 if(bypass?.includes(i))return pts;
 if(isQueen(g)){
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
 }
 return pts;
}
function bonus(v,g){
 if(g==='hydra')return hydra.bonus(v);
 let pts=0;
 if(isQueen(g)){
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
function snakeMove(s,v,w,board,i,k){
 if(w.wave.some(j=>w.t[j]==='alch'&&w.level[j]>=3&&v.level[j]<3&&(isEdge(j)||inner.includes(j))))return false;
 if(w.loops<=v.loops)return true;
 // The closing tile ends this plan. Never use the assumed post-sacrifice
 // topology for later moves until the player confirms or scans it.
 return !v.loops&&snake[i]===k&&isEdge(i)&&cutSite(s,w,board)>=0;
}
const forbidden=(s,k,i)=>s.blocked.includes(i)||s.ban.includes(k+'@'+i);
function allowed(s,v,k){
 return v.front.filter(i=>{
   if(forbidden(s,k,i)||!legal(v,i,k))return false;
   if(k!=='mage'||i!==5||!canMerge(v))return true;
   return s.goal==='snake'&&readySword(s,v)&&!s.board[bridge]?.lock&&!s.board[bridge]?.plus;
 });
}
// A single conditional move if the preferred route would leave every card unused.
// Relax the strategic score threshold only. Never bypass placement or exclusion rules.
function alternative(s){
 const v=build(s.board,s.limit),g=s.goal,bypass=detour(v,s);
 if(g==='snake'&&cutSite(s,v,s.board)>=0)return null;
 let choice=null,best=-Infinity;
 for(const k of new Set(s.hand))for(const i of allowed(s,v,k)){
   const board=s.board.slice();board[i]={t:k};
   const w=build(board,s.limit);
   if(!w.reached[i]||v.wave.some(j=>!w.reached[j])||!Q.final(s,v,w)||g==='hydra'&&!hydra.valid(v,w,i)||g==='snake'&&(w.loops>v.loops||!snakeMove(s,v,w,board,i,k)))continue;
   if(chains.active(g)&&!chains.safe(g,v,w,i,s.blocked))continue;
   const score=quick(s,v,k,i,bypass)+bonus(w,g);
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
 const g=s.goal,base=build(s.board,s.limit),strategic=v=>bonus(v,g)+(chains.active(g)?chains.resilience(s,v):0);
 const baseBonus=strategic(base),width=pool.length>7?26:42;
 if(g==='snake'&&cutSite(s,base,s.board)>=0)return {steps:[],checked:0};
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
     let p=quick(s,v,k,i,bypass,parent.hand)-(medalSlot==null?0:19);
     if(chains.active(g)&&medalSlot==null)p+=12;
     if(p>-85)cand.push({i,k,p,medalSlot});
    }
   }
   cand.sort((a,b)=>b.p-a.p||a.i-b.i);
   let byCard={};
   for(let c=0;c<cand.length;c++){
    const {i,k,p,medalSlot}=cand[c];
    if(n>0&&c>=14&&(byCard[k]||0)>=2)continue;
    if(g!=='snake')byCard[k]=(byCard[k]||0)+1;
    const steps=parent.steps.concat(medalSlot==null?{i,k}:{i,k,medalSlot});
    const hash=steps.map(q=>q.i+'='+q.k).sort().join(',');
    if(seen.has(hash))continue;
    const board=parent.board.slice();board[i]={t:k};
    const w=build(board,s.limit);checked++;
    if(!w.reached[i]||v.wave.some(j=>!w.reached[j]))continue;
    if(g==='snake'&&!snakeMove(s,v,w,board,i,k)||g==='hydra'&&!hydra.valid(v,w,i))continue;
    if(chains.active(g)&&!chains.safe(g,v,w,i,s.blocked))continue;
    if(g==='snake')byCard[k]=(byCard[k]||0)+1;
    seen.add(hash);
    const hand=parent.hand.slice();hand.splice(hand.indexOf(k),1);
    const adjustment=chains.active(g)?chains.delta(g,v,w,i,medalSlot!=null):0;
    const immediate=parent.immediate+p*(1-n*.012)+adjustment;
    const score=immediate+strategic(w)-baseBonus+(g==='snake'&&w.loops>v.loops?76:0);
    const child={score,immediate,steps,board,hand,v:w};
    if(score>best.score+0.01&&Q.final(s,base,w))best=child;
    if(g!=='snake'||w.loops<=v.loops)next.push(child);
   }
  }
  if(!next.length)break;
  next.sort((a,b)=>b.score-a.score);
  beam=next.slice(0,width);
 }
 return {steps:best.steps,checked};
}
return {hydra,chains,isQueen,report,routeGuide,template,cutSite,readySword,joined,canMerge,ids,start,end,label,x,y,pos,dirs,around,road,mask,types,special,extras,link,templates,build,legal,allowed,grants,solve,alternative,match,dist,isEdge,points};
})();
if(typeof module!=='undefined')module.exports=Temple;
if(typeof document==='undefined'&&typeof self!=='undefined')self.onmessage=e=>{try{self.postMessage(Temple.solve(e.data));}catch(err){self.postMessage({error:String(err)});}};
