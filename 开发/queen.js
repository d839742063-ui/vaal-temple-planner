'use strict';
// E9 is the entrance. Prize tiles in the reference are reservations only.
const QueenRoute=(()=>{
 const ids=Array.from({length:81},(_,i)=>i);
 const col=i=>i%9,row=i=>1+Math.floor(i/9),label=i=>'ABCDEFGHI'[col(i)]+row(i);
 const near=ids.map(i=>[i-9,i+9,col(i)?i-1:-1,col(i)<8?i+1:-1].filter(j=>j>=0&&j<81));
 const road=t=>t?.[0]==='R',top=i=>row(i)<=3&&Math.abs(col(i)-4)===1;
 const outer=i=>col(i)===0||col(i)===8;
 const inner=i=>col(i)===2||col(i)===6;
 const spine=ids.filter(i=>col(i)===4).reverse();
 function templates(){
   const queen={},split={};
   for(const i of ids){
     const side=Math.abs(col(i)-4),r=row(i);
     if(!side)queen[i]=split[i]='R15';
     if(side===4||side===2&&r>=5&&r<=7)queen[i]='prize';
     if(r%2&&(side===4||side===3&&r>=5))split[i]='prize';
   }
   return {queen,split};
 }
 const layouts=templates();
 // Search backwards from a visible room. Intermediate steps need a path
 // attachment. A legal non-path card may close the very last gap.
 function entries(s,v,target,prize){
   const dist=new Uint8Array(81),queue=[target],found=[];
   const layout=layouts[s.goal];
   let best=82;
   for(let p=0;p<queue.length;p++){
     const a=queue[p],n=dist[a]+1;
     if(n>best)break;
     for(const i of near[a]){
       // The column layout can cross an empty guide tile to reach an actual
       // room. Keep the separate group reservations in the staggered layout.
       if(dist[i]||v.t[i]||s.blocked?.includes(i)||s.goal==='split'&&layout[i]==='prize')continue;
       if(prize&&top(i)&&row(i)!==1&&!(s.goal==='queen'&&v.queen&&inner(target)&&n===1))continue;
       dist[i]=n;
       if(near[i].some(j=>v.reached[j]&&road(v.t[j]))){
         best=n;found.push({i,n,target});
       }else{
         if(n===1&&v.front.includes(i))found.push({i,n,target});
         queue.push(i);
       }
     }
   }
   return found;
 }
 // Cache a route only for a single simulated board, not across screenshots.
 const cache=new WeakMap();
 function routes(s,v){
   const last=cache.get(v);
   if(last&&last.goal===s.goal&&last.blocked===s.blocked)return last;
   const z=v.key>=0?v.key:v.arch;
   const missing=z>=0&&!v.reached[z];
   const prizes=v.occupied.filter(i=>v.t[i]==='prize');
   const columns=s.goal==='queen';
   const out={goal:s.goal,blocked:s.blocked,z,missing,prizes,exits:new Map(),first:null};
   // BV1cgJW6pENL, 10:14–10:58. The outer 18 spaces are for spare
   // rewards. A scanned prize is untyped, so use position as a preference.
   const targets=missing?[z]:prizes.filter(i=>!v.reached[i]&&
     (columns?!outer(i)&&(v.queen||inner(i)):v.queen));
   for(const target of targets){
     const preferred=layouts[s.goal][target]==='prize';
     for(const entry of entries(s,v,target,!missing)){
       const {i,n}=entry;
       const axis=i-col(i)+4;
       const direct=columns&&inner(target)&&n===1&&row(i)===row(target)&&
         Math.abs(col(i)-4)===1&&v.reached[axis]&&road(v.t[axis]);
       if(!missing&&!v.queen&&!direct)continue;
       // The full columns favour a central attachment to C5–C7 or G5–G7.
       // Staggered pairs have separate, direct branches on rows 5/7/9.
       const aligned=s.goal==='split'?row(i)===row(target)&&row(i)%2:row(i)===6;
       const score=missing?36:direct?56+(aligned?5:0):
         Math.max(12,35-Math.min(n,7)*3)+(preferred?(columns?12:24):0)+(aligned?5:0);
       if((out.exits.get(i)?.score??-1)>=score)continue;
       const item={...entry,score};
       out.exits.set(i,item);
       if(!out.first||out.first.score<score)out.first=item;
     }
   }
   cache.set(v,out);return out;
 }
 function adjust(s,v,k,i,bypass){
   const path=road(k);
   if(s.goal==='split'&&layouts.split[i]==='prize')return -Infinity;
   if(bypass?.includes(i))return path?45:-Infinity;
   if(col(i)===4)return path?25:i===4?0:-Infinity;
   const r=routes(s,v),e=r.exits.get(i);
   if(e&&(path||e.n===1))return e.score;
   if(s.goal==='queen'&&layouts.queen[i]==='prize')return -Infinity;
   if(top(i)){
     if(v.queen&&row(i)===1&&!r.missing&&(s.goal==='split'||v.key>=0&&!r.prizes.some(outer)))return path?19:30;
     return -Infinity;
   }
   if(s.goal==='queen'&&Math.abs(col(i)-4)===1)return -Infinity;
   return -30;
 }
 // A temporary key connection may still become a complete route in this hand.
 // Existing connections are never a reason to block a recovery recommendation.
 function final(s,base,w){
   return !layouts[s.goal]||w.key<0||!w.reached[w.key]||!!base.reached[w.key]||w.queen;
 }
 function report(s,v){
   const r=routes(s,v),done=r.prizes.filter(i=>v.reached[i]).length;
   const ready=v.key>=0&&v.reached[v.key];
   const columns=s.goal==='queen',outside=r.prizes.filter(outer).length;
   const progress=(v.queen?'女王已通':'中路 '+spine.filter(i=>v.reached[i]).length+'/9')+
     ' · 钥匙'+(ready?'已通':v.key<0?'未标':'未通')+' · 秘藏'+(r.prizes.length?' '+done+'/'+r.prizes.length:'未标')+
     (columns?' · 外侧 '+outside+'/18':'');
   if(columns&&s.rewardPhase&&!s.hand?.length){
     const next='按游戏亮格选。高价值秘藏优先 C、G 列，留 D、F 接中路。次要秘藏放 A、I 列。';
     return {progress,next};
   }
   let next;
   if(!v.queen){
     const gap=spine.find(i=>!v.reached[i]);
     const route=v.t[gap]||s.blocked?.includes(gap)?'绕过 '+label(gap)+'，向 E1 延伸':gap===4?'接通 E1':'沿 '+label(gap)+' 向 E1 铺路';
     if(ready)next='钥匙房已通，优先接到 E1，避免关庙后丢失钥匙房。';
     else if(v.key>=0&&near[gap].includes(v.key)&&gap!==4)next='暂留 '+label(gap)+'，能同轮接通 E1 和 '+label(v.key)+' 钥匙房时再放。';
     else if(v.key>=0)next=route+'，能同轮到 E1 时再接 '+label(v.key)+' 钥匙房。';
     else if(r.missing)next=route+'，分支接 '+label(v.arch)+' 筑师。';
     else if(columns)next=route+'。'+(v.arch<0?'神庙达到 75 级后，先打筑师，再过皇家谒见厅进女王房。':'击败筑师后核对皇家谒见厅位置。');
     else next=route+'，女王门前的两侧留空。'+(v.arch<0?'请标记筑师。':'击败筑师后核对钥匙房位置。');
   }else if(r.missing){
     next=(r.first?'从 '+label(r.first.i)+' 接向 ':'先核对路线，再接 ')+label(r.z)+
       (v.key>=0?' 皇家谒见厅，完成后才能进女王房。':' 筑师，击败后核对钥匙房位置。');
   }else{
     const action=ready?'先完成皇家谒见厅再进女王房。':v.arch<0?'请标记筑师或钥匙房。':'击败筑师后核对钥匙房位置。';
     const phase=s.goal==='split'?'分组接秘藏':'沿列接秘藏';
     const guard=[3,5].filter(i=>!v.t[i]&&!s.blocked?.includes(i));
     next=action+(r.first?phase+'，从 '+label(r.first.i)+' 接向 '+label(r.first.target)+'。':
       columns&&r.prizes.every(i=>v.reached[i]||outer(i))?
         (ready?'隔轮再刷取决于来牌，别为外排占支线。':'外排只作占位，留 D、F 接内侧秘藏。'):
       done<r.prizes.length?'有秘藏未通，请检查禁放格和可用路线。':
       guard.length?'可从 '+guard.map(label).join('、')+' 向两侧补挡刀房。':phase+'，只按实际出现的位置安排。');
   }
   return {progress,next};
 }
 return {templates,adjust,final,report};
})();
if(typeof module!=='undefined')module.exports=QueenRoute;
