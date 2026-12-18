'use strict';
// All previews are local to this dialog. Only the final goal selection is saved.
function showRouteGuide(){
 let goal=s.goal,stages;
 const time=t=>[Math.floor(t/60),Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':');
 const labels={
  buffer:['缓冲','缓冲位，可放能接上的杂房','layers','#aebfca'],
  reserve:['预留','预留位置，暂时留空','focus','#92b5ed'],
  cut:['待拆','候选拆除位，先核对游戏预览','close','#ffa599']
 };
 const source=stage=>stage.bvid==='BV1cgJW6pENL'?'Milkybk · 0.5 版':'一般民众甲';
 const tabs=['forge','hydra','queen','split','snake'].map(id=>
  '<button data-guide-goal="'+id+'">'+icon(modes[id][1],17)+modes[id][0]+'</button>').join('');
 modal('视频搭法 · 分步图解',
  '<section id="routeGuide"><div class="rgTabs" role="group" aria-label="预览搭法">'+tabs+'</div>'+
  '<div class="rgLayout">'+
   '<div class="rgDirections"><div id="rgSteps" role="group" aria-label="切换阶段"></div>'+
   '<div id="rgDetail" aria-live="polite"><h3></h3><small class="rgSource"></small><p></p><div class="rgVoice"><strong>讲解要点</strong><span></span><a target="_blank" rel="noopener noreferrer"></a></div><a target="_blank" rel="noopener noreferrer"></a></div></div>'+
   '<div class="rgDiagram"><div class="rgCaption"><span>方格示意 · E9 入口向上</span><b>金框为当前重点</b></div>'+
   '<div id="rgGrid" role="group" aria-label="参考盘面，方向键查看相邻格"></div><div id="rgReadout" aria-live="polite"></div></div>'+
   '<div class="rgApply"><button class="primary" id="rgUse"></button><small>切换目标会保留现有盘面和手牌</small></div>'+
  '</div></section>');
 const root=$('routeGuide'),grid=$('rgGrid');
 function tile(stage,i){
  const k=stage.cells[i],focus=stage.focus.includes(i),id=T.label(i);
  const [short,full,glyph,ink]=labels[k]||(
   !k?['','空位','','#82979e']:T.road(k)?['通路','通路，按实机朝向选牌',k,C(k)]:[S(k),N(k),k,C(k)]);
  const note=id+' · '+full+(i===T.start?' · 门厅入口':i===T.end?' · 女王门前':'');
  return '<button data-guide-i="'+i+'" tabindex="'+(i===T.start?0:-1)+'" aria-label="'+note+'" '+
   'class="rgTile'+(k?' filled':'')+(focus?' highlight':'')+'" style="--ink:'+ink+'">'+
   (glyph?icon(glyph,18,true):'')+'<span>'+(short||(focus?id:''))+'</span></button>';
 }
 function draw(n){
  const stage=stages[n];
  for(const b of $('rgSteps').children)b.setAttribute('aria-pressed',Number(b.dataset.guideStep)===n);
  const detail=$('rgDetail');
  const video='https://www.bilibili.com/video/'+(stage.bvid||'BV1fACeznELt')+'/?t=';
  detail.querySelector('h3').textContent=stage.title;
  detail.querySelector('.rgSource').textContent=source(stage);
  detail.querySelector('p').textContent=stage.body;
  const voice=detail.querySelector('.rgVoice');
  voice.querySelector('span').textContent=stage.voice;
  const listen=voice.querySelector('a');
  listen.href=video+stage.voiceTime;
  listen.textContent=time(stage.voiceTime)+' 听原讲解 ↗';
  const a=detail.querySelector(':scope > a');
  a.href=video+Math.floor(stage.time);
  a.textContent=time(stage.time)+' 看搭建演示 ↗';
  let html='<i></i>'+Array.from('ABCDEFGHI',c=>'<i>'+c+'</i>').join('');
  for(const i of T.ids){
   if(i%9===0)html+='<i>'+(1+Math.floor(i/9))+'</i>';
   html+=tile(stage,i);
  }
  grid.innerHTML=html;
  $('rgReadout').textContent='点格子查看坐标和房间全名';
 }
 function select(id){
  goal=id;stages=T.routeGuide(id);
  for(const b of root.querySelectorAll('[data-guide-goal]'))b.setAttribute('aria-pressed',b.dataset.guideGoal===id);
  $('rgSteps').classList.toggle('rgLong',stages.length>5);
  $('rgSteps').innerHTML=stages.map((stage,n)=>
   '<button data-guide-step="'+n+'" title="'+source(stage)+' · '+time(stage.time)+'"><i>'+(n+1)+'</i><strong></strong><small>'+time(stage.time)+'</small></button>').join('');
  stages.forEach((stage,n)=>$('rgSteps').children[n].querySelector('strong').textContent=stage.title);
  $('rgUse').textContent=goal===s.goal?'返回当前盘面':'切换到「'+modes[goal][0]+'」';
  draw(0);
 }
 function describe(b){
  $('rgReadout').textContent=b.getAttribute('aria-label');
 }
 root.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.guideGoal)select(b.dataset.guideGoal);
  else if(b.dataset.guideStep!=null)draw(+b.dataset.guideStep);
  else if(b.id==='rgUse'){close();if(goal!==s.goal)action('goal/'+goal);}
  else if(b.dataset.guideI!=null)describe(b);
 };
 grid.onpointerover=e=>{const b=e.target.closest('button');if(b)describe(b);};
 grid.addEventListener('focusin',e=>{
  const b=e.target;
  grid.querySelector('[tabindex="0"]').tabIndex=-1;
  b.tabIndex=0;describe(b);
 });
 grid.onkeydown=e=>{
  const dir=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key);
  if(dir<0)return;
  e.preventDefault();
  const target=T.dirs[+e.target.dataset.guideI][dir];
  grid.querySelector('[data-guide-i="'+target+'"]')?.focus();
 };
 select(goal);
}
