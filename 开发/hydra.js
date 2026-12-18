'use strict';
// Milkybk 06:00 and 09:50. The six roots are deliberate. Past the second
// smith the planner follows live room links, not the example end caps.
function createHydra({at,cells,mirror,flipped,around,road,mask,link,special,label,x,y,types}){
 const axis=cells('E9 E8 E7 E6 E5');
 const runs=['D9 C9 B9 A9 A8 A7','D8 C8 B8 B7 B6 A6','D7 C7 C6 C5','F9 G9 H9 I9','F7 G7 H7 H6','F8 G8 H8'].map(cells);
 const sequences=[
  ['smith','golem','smith','arm','guard','cmd'],
  ['smith','golem','smith','arm','alch','arm'],
  ['smith','golem','smith','arm'],
  ['smith','golem','smith','arm'],
  ['smith','golem','smith','arm'],
  ['power','sac','corrupt']
 ];
 function schema(flip){
  const lines=flip?runs.map(line=>line.map(mirror)):runs;
  const layout=Object.fromEntries(axis.map(i=>[i,'R15'])),core=new Set(),roots=new Set();
  for(const [b,line] of lines.entries()){
    roots.add(line[0]);
    for(const [n,i] of line.entries()){
      layout[i]=sequences[b][n];
      if(n<(b===5?1:3))core.add(i);
    }
  }
  return {lines,layout,core,roots};
 }
 const normal=schema(false),reverse=schema(true),cache=new WeakMap();
 const access=v=>flipped(v)?reverse:normal;
 function inspect(v){
  if(cache.has(v))return cache.get(v);
  const {lines,layout,core,roots}=access(v);
  // A buffer must be on the reachable, unbranched tail after the final
  // smith. Stop at road crossings, another chain, special rooms or loops.
  const tails=[],tips=new Map(),missing=new Map();
  let smiths=0,powered=0,tier4=0,sources=0;
  for(const [b,line] of lines.entries()){
    const power=b===5,root=line[0],length=power?1:3;
    let n=0;
    while(n<length){
      const i=line[n];
      if(!v.reached[i]||v.t[i]!==layout[i]||(n&&!v.adj[i].includes(line[n-1])))break;
      if(v.t[i]==='smith'){
        smiths++;if(n===0&&v.power[i])powered++;
        if(v.level[i]===4)tier4++;
      }else if(power)sources++;
      n++;
    }
    const next=line[n];
    const a={root,power,n,tail:[],next:n<length?next:null,tip:null,position:line[length-1],uncertain:false};
    tails.push(a);
    if(n<length){missing.set(next,a);continue;}
    let tip=a.position,prev=power?at('E8'):line[1];
    const seen=new Set([prev,tip]);
    while(true){
      const options=v.adj[tip].filter(i=>i!==prev);
      if(!options.length){a.tip=tip;tips.set(tip,a);break;}
      const i=options[0];
      if(options.length!==1||core.has(i)||seen.has(i)||road(v.t[i])||special.includes(v.t[i])){
        a.uncertain=true;break;
      }
      seen.add(i);a.tail.push(i);prev=tip;tip=i;
    }
  }
  const risk=tails.filter(a=>a.tip!=null).sort((a,b)=>a.tail.length-b.tail.length||Number(b.power)-Number(a.power));
  const result={tails,layout,roots,core,missing,tips,smiths,powered,tier4,sources,risk};
  cache.set(v,result);return result;
 }
 function score(v,k,i,bypass){
  const a=inspect(v),rs=road(k);
  if(axis.includes(i))return rs?(i===67?96+(mask(k)&10?28:0):i===58?82:27):-Infinity;
  if(bypass?.includes(i))return rs?80:-Infinity;
  if(a.core.has(i)){
    if(a.layout[i]!==k||!a.missing.has(i))return -Infinity;
    if(k==='power')return 165;
    return a.roots.has(i)?106:k==='golem'?119:126;
  }
  let points=-Infinity;
  if(!rs)for(const j of around[i]){
    const tip=a.tips.get(j);
    if(!tip||!link(v.t[j],k)||tip.tail.includes(i))continue;
    // A fresh tail outranks extending a deep one. Prefer varied exit cards
    // and a free neighbour for rebuilding on the following visit.
    const repeats=a.risk.filter(t=>t!==tip&&v.t[t.tip]===k).length;
    const exits=around[i].filter(m=>!v.t[m]&&!a.core.has(m)&&!axis.includes(m)).length;
    if(tip.power&&tip.tail.length===0&&!['sac','mage'].includes(k))continue;
    if(['smith','golem','power'].includes(k)&&a.smiths<10)continue;
    const p=72-Math.min(tip.tail.length,4)*17+(k===a.layout[i]?7:0)+Math.min(exits,2)*3
      -repeats*5+(tip.power&&!tip.tail.length?10:0);
    points=Math.max(points,p);
  }
  if(points>-Infinity)return points;
  // Preserve extra cards for heads until a separate fallback branch exists.
  if(y(i)<4&&i!==4){
    if(!rs&&['smith','golem','power','sac'].includes(k)&&a.smiths<10)return -Infinity;
    return rs?13:7;
  }
  return -Infinity;
 }
 function valid(v,w,i){
   if(w.loops>v.loops)return false;
   if(v.wave.some(j=>['power','smith','golem'].includes(v.t[j])&&(w.level[j]<v.level[j]||w.power[j]<v.power[j])))return false;
   if(w.adj[i].some(j=>special.includes(w.t[j])))return false;
   return true;
 }
 function bonus(v){
   const a=inspect(v);
   const usable=new Set();
   for(const t of a.risk)for(const k of types)if(link(v.t[t.tip],k))usable.add(k);
   return a.smiths*14+a.powered*20+a.tier4*15+usable.size*3+
     a.tails.reduce((n,t)=>n+(t.uncertain?-40:t.tail.length?18+Math.min(3,t.tail.length)*6:0),0);
 }
 function report(s,v){
   const a=inspect(v),lost=a.tails.find(t=>t.next!=null&&v.t[t.next]!==''&&v.t[t.next]!==a.layout[t.next]);
   const gen=a.tails[5],weak=a.risk[0],unreachable=a.tails.find(t=>t.next!=null&&s.blocked.includes(t.next));
   const progress='铁匠 '+a.smiths+'/10 · 供电 '+a.powered+'/5 · Ⅳ阶 '+a.tier4;
   const vulnerable=a.risk.filter(t=>t.tail.length<2).map(t=>t.root);
   const buffers=a.tails.map(t=>({name:t.power?'电源':label(t.root),root:t.root,n:t.tip!=null?t.tail.length:t.uncertain?'?':'–',weak:vulnerable.includes(t.root)}));
   let next;
   if(lost||unreachable)next=label((lost||unreachable).next)+' 有占位或禁放。按现有支链补缺，不拆旧盘。';
   else if(!v.reached[67])next='中路先接 E8，留侧向出口。五条铁匠链和一条供电链分开建。';
   else if(!a.sources)next='给 '+label(gen.root)+' 预留发电机。若 E8 无侧向出口，先核对通路朝向。';
   else if(a.smiths<10){
    const need=a.tails.find(t=>t.next!=null&&t.n>0)||a.tails.find(t=>t.next!=null);
    next='保住 '+label(gen.root)+' 发电机。'+(need?'在 '+label(need.next)+' 补'+(a.layout[need.next]==='golem'?'魔像':'铁匠')+'。':'')+'各支链分别接仓库。';
   }else if(a.tails.some(t=>t.uncertain))next='有支链分叉或接回通路，问号处暂不计缓冲。请核对连线。';
   else if(weak&&weak.tail.length<2)next=label(weak.root)+' 支链'+(weak.tail.length?'只剩 1 间缓冲':'还没有缓冲房')+'。优先从 '+label(weak.tip)+' 接杂房，各链末端尽量不同。';
   else if(weak)next='各链已有至少两间缓冲。使用腐化等装置前，核对变为通路后是否会串链。';
   else next='保住供电主路，千万别把几条链连成环。';
   if(a.smiths===10&&s.limit<4)next+=' 开通超凡进展后再切Ⅳ阶。';
   return {progress,buffers,next};
 }
 return {layout:normal.layout,access,inspect,score,valid,bonus,report};
}
if(typeof module!=='undefined')module.exports=createHydra;
