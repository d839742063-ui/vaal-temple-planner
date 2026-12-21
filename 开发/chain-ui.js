'use strict';
// Shared by the screenshot preview and the confirmation board. Always
// check the highlighted step and the dependencies of the completed plan.
function currencyMarks(state,steps){
 const out=new Map();
 if(state.goal!=='snake'||state.redraw||state.rewardPhase)return out;
 const board=simBoard(state,steps),v=T.build(board,state.limit);
 const a=T.chains.watch(state,v,board);
 for(const i of a.loose)out.set(i,{kind:'buffer',text:'缓',tip:'独立缓冲末端。单独掉这格，主链仍能接通。'});
 for(const i of a.atRisk){
   const risk=a.warnings.get(i);
   const text=risk.broken.length?'会断开 '+T.label(risk.broken[0]):risk.weakened.length?'会影响 '+T.label(risk.weakened[0])+' 等阶或供电':
      risk.next!=null?'下一处暴露的链尾是 '+T.label(risk.next):'主链会缩短';
   out.set(i,{kind:'danger',text:'!',tip:'未保护链尾。若掉这格，'+text+'。'});
 }
 return out;
}
function chainHint(state,steps,index){
 const g=state.goal,move=steps[index];
 if(!move||!T.chains.active(g))return '';
 const {i,w,stats,cut,leaf,affected,newLink,loss}=T.chains.scenario(state,steps,index);
 const where=T.label(i);
 if(cut>=0)return '临时合环。红剑只能拆 '+T.label(cut)+'，先看游戏预览，拆好再继续。';
 if(newLink>=0)return T.label(newLink)+' 若变成通路会串线。先别用装置，核对游戏预览。';
 if(g==='snake'&&i===80&&move.k==='sac')return '右侧接入献祭室。游戏若新发红剑，请重新截图，别按旧手牌拆路。';
 if(g==='snake'&&i===77)return '右路临时接点。外圈接好前别拆，留空 F8，避免多连一条线。';
 if(loss.broken.length)return '后续靠这里接到 '+T.label(loss.broken[0])+'。若 '+where+' 完全消失，主路有 '+loss.broken.length+' 格会断开。';
 if(loss.weakened.length)return '保留 '+where+'，它消失可能影响 '+loss.weakened.slice(0,2).map(T.label).join('、')+' 的房型、等阶或供电。';
 if(g==='hydra'){
   const h=T.hydra.inspect(w);
   const line=h.tails.find(a=>a.tip===i);
   if(line)return T.label(line.root)+' 支链 · '+(line.tail.length?'末端缓冲 '+line.tail.length+' 间。优先补缓冲少的支链。':'还没有缓冲。下一张尽量往外接，避免伤到'+(line.power?'电源。':'铁匠。'));
   if(h.core.has(i))return '接入铁匠支链。末端继续接仓库等杂房，别连到另一支。';
 }
 if(g==='snake'&&i===61&&T.road(move.k))return 'G7 临时绕路到 H6。转内圈前必须核对 G7 已腾空，不能直接叠放仓库。';
 if(affected.length)return '这步有助于 '+affected.slice(0,2).map(T.label).join('、')+'，失去 '+where+' 时要复核相邻等阶和供电。';
 if(stats.exposed.includes(i)&&g==='snake'){
   const flag=currencyMarks(state,steps).get(i);
   if(flag?.kind==='danger')return flag.tip+' 有保护纹章时优先核对。';
   return '主链延伸到 '+where+'，按计划继续往外接。';
 }
 if(stats.exposed.includes(i))return '主链延伸到 '+where+'，末端未保护。能续就续，有保护纹章时优先核对这里。';
 if(g==='snake'&&T.road(move.k)&&!T.joined(w)&&['B8','A7','B6','B4','B2','H6','H4','H2'].includes(where))
   return '临时接点。留出拆路空间，合环前先核实红剑和献祭室。';
 if(g==='snake'){
   const gate=T.chains.pending(w,state.blocked).find(p=>p.path.includes(i));
   if(gate)return '为 '+T.label(gate.goal)+' 接临时通路。保留 '+where+'，合环前核对能否单拆 '+T.label(gate.pad)+'。';
   if(T.chains.approach(w,state.blocked)?.includes(i))return '给 B9 留通路。若 '+where+' 瓦解，先补齐接到 B8 的路线。';
   const mark=currencyMarks(state,steps).get(i);
   if(mark)return mark.tip;
 }
 if(leaf&&g!=='snake')return '补缓冲支线。单独掉 '+where+' 不会断主路，其他房间仍可能瓦解。';
 if(T.road(move.k))return '接通路，给后续房间留出口。瓦解后要按实际连线重算。';
 return '保持主链连通。使用房间装置前，确认变为通路后不会绕回主链。';
}
function chainRemainder(state,steps){
 if(!T.chains.active(state.goal)||state.redraw||state.rewardPhase)return '';
 const used=new Set(handSteps(steps,state.hand).map(q=>q.handIndex));
 const left=state.hand.flatMap((k,i)=>used.has(i)?[]:[{k,n:state.handNos?.[i]??i+1}]);
 if(!left.length)return '';
 const board=simBoard(state,steps),v=T.build(board,state.limit),cut=T.cutSite(state,v,board);
 const prefix='第 '+left.map(o=>o.n).join('、')+' 张';
 if(cut>=0)return prefix+'先别放。确认单拆 '+T.label(cut)+' 后重新计算。';
 const options=left.flatMap(({k})=>T.allowed(state,v,k).map(i=>({i,k})));
 if(T.canMerge(v)&&!T.readySword(state,v)&&state.goal==='snake'&&left.some(q=>q.k==='mage'))
   return prefix+'先不放。接 F1 前需有可用红剑并能拆 F9。';
 if(!options.length)return prefix+'暂无合规落点，核对朝向、禁放和排除项。';
 const loops=options.every(({k,i})=>{
  const next=board.slice();next[i]={t:k};return T.build(next,state.limit).loops>v.loops;
 });
 if(loops)return prefix+'会增加回路，先不放。';
 if(state.goal==='snake'&&(T.canMerge(v)||T.joined(v))&&left.every(q=>q.k==='alch')&&!v.t[69])
   return prefix+'暂不填中间。内圈起点 G8 需要炼金实验室，接通后重算。';
 if(state.goal==='snake'&&!T.joined(v)&&!T.canMerge(v)){
   if(!v.t[67]||!v.t[58])return prefix+'先不放。给 '+(!v.t[67]?'E8':'E7')+' 留通路，避免堵住后续接点。';
   const pending=T.chains.pending(v,state.blocked),gate=pending.find(p=>p.detour)||pending.find(p=>p.path.length>1);
   if(gate){
     const path=gate.path.filter(i=>!v.t[i]);
     if(path.length)return prefix+'暂留，给 '+T.label(gate.goal)+' 留通路 '+path.slice(0,4).map(T.label).join(' → ')+(path.length>4?' …':'')+'。';
   }
   if(v.t[75]==='golem'&&v.t[74]==='smith'&&!v.t[73])return prefix+'先不放。预留 B8 接 B9，避免串回主链。';
 }
 return prefix+'暂未找到兼顾主路和缓冲的排法，可换牌后再算。';
}
