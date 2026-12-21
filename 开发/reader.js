'use strict';
(()=>{
 const V=TempleVision,d=$('reader'),picker=$('shot'),features=JSON.parse($('templates').textContent);
 const medalRefs=JSON.parse($('medalTemplates').textContent);
 let medalTab=false;
 const source=URL.createObjectURL(new Blob([$('detector').textContent],{type:'text/javascript'}));
 const allowed=new Set(cards), number=i=>String(i+1),glyph=(k,sz=18)=>k&&names[k]?art(k,sz):icon(k==='action'?'sac':'plus',sz);
 let raw,scan,selected,thread,calc,session=0,anchors=[],mode='',useBoard=true,useHand=true,advance=false,previewSteps=[],previewStatus='',pending=false,job=0;
 let selection,editingScan=false,whichStep=0,excludedMoves=[];
 const title=k=>k==='action'?'献祭间（红剑）':!k?'空格':N(k);
 const mono=k=>T.road(k)?marks(k):'';
 const b=(cmd,html,cl='',hint='')=>'<button type="button" data-r="'+cmd+'" class="'+cl+'" title="'+hint+'">'+html+'</button>';
 function destroy(){
   ++session;++job;thread?.terminate();calc?.terminate();thread=null;calc=null;
  scan=null;raw=null;anchors=[];mode='';selected=null;previewSteps=[];pending=false;d.innerHTML='';
  selection=routeChoices(s.goal,s.picks);editingScan=false;medalTab=false;whichStep=0;excludedMoves=[];d.scrollTop=0;
 }
 d.addEventListener('close',()=>{if(!d.open)destroy();});
 function shell(html,large=false){
   $('tip').style.display='none';d.className=large?'review':'';
   d.innerHTML='<div class="head readerTitle"><h2>'+icon('focus',21)+(large?' 本轮放牌推荐':' 截图识别')+'</h2><div class="row">'+(large?b('file','换一张','link'):'')+b('close',icon('close',19),'','关闭')+'</div></div>'+html;
   if(!d.open)d.showModal();
 }
 function start(err=''){
   destroy();
   const tip=desktopCapture?'<div class="captureTip">'+desktopCapture.prompt('full')+'</div>':'';
   shell('<div class="readEntry">'+tip+'<div class="dropbox" data-r="file" role="button" tabindex="0">'+icon('focus',40)+'<h3>粘贴或拖入神庙截图</h3><p>按 <kbd>Ctrl + V</kbd> 粘贴剪贴板中的图片</p>'+b('file','选择截图文件','primary')+'<small>PNG · JPG · WEBP · BMP</small></div>'+
    (err?'<p class="warning">'+err+'</p>':'')+'<p>展开右侧纹章栏，保留左侧手牌、整个盘面和右上方女王。移开鼠标，避免提示框遮挡。</p><small>只在本机处理，截图不写入存档。'+(demo?' 当前是示例模式。':'')+'</small></div>');
   d.querySelector('.dropbox').onkeydown=e=>{if(e.target===e.currentTarget&&['Enter',' '].includes(e.key)){e.preventDefault();picker.click();}};
 }
 function busy(){shell('<div class="reading"><div class="spinner"></div><h3>正在识别盘面和手牌</h3><p>本地计算中…</p></div>');}
 async function accept(file){
   if(!file)return;
   if($('dialog').open)$('dialog').close();
   // Taking another picture while previewing a route keeps that route in
   // this dialog only. Closing without applying still leaves the save alone.
   const prior=d.open?selection:null;
   destroy();if(prior)selection=prior;
   const token=session;
   if(file.size>50*1024*1024||!/^image\/(png|jpeg|webp|bmp|x-ms-bmp)$/i.test(file.type))return start('请选择不超过 50 MB 的 PNG、JPG、WEBP 或 BMP 截图。');
   busy();
   try{
    const bitmap=await createImageBitmap(file);
    if(token!==session||!d.open){bitmap.close();return;}
    if(bitmap.height<360||bitmap.width<440||bitmap.width/bitmap.height>5||bitmap.width/bitmap.height<.65){
      bitmap.close();return start('截图太小或比例异常。请只截取游戏窗口，建议高度至少 720 像素。');
    }
    const zoom=Math.min(1,1080/bitmap.height,3600/bitmap.width);
    raw=document.createElement('canvas');raw.width=Math.round(bitmap.width*zoom);raw.height=Math.round(bitmap.height*zoom);
    const ctx=raw.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,raw.width,raw.height);bitmap.close();
    advance=false;analyse();
   }catch{if(token===session)start('图片未能打开，请重新截取或更换文件。');}
 }
 function analyse(g){
  busy();const id=++session;
  mode='';anchors=[];thread?.terminate();calc?.terminate();
  const w=raw.width,h=raw.height,pixels=raw.getContext('2d').getImageData(0,0,w,h).data;
  function done(res){
    if(!d.open||session!==id)return;
    thread?.terminate();thread=null;
    if(res.error)return start('无法解析图片，请重新截取完整的控制台。');
    scan=res;useBoard=!!scan.boardOK;useHand=!!scan.handOK;medalTab=false;
    scan.medals=scan.medals||[];
    scan.detected=scan.medals.slice();
    scan.priorMedals=!scan.medals.length&&!!s.medals.length;
    if(scan.priorMedals)scan.medals=s.medals.map(m=>({...m,review:true}));
    if(!useHand)advance=false;
    scan.board.forEach((a,i)=>{
      a.type='board';a.i=i;
      if(i===T.start){a.k='R15';a.review=false;}
      if(a.review&&!a.k&&s.board[i]){a.k=s.board[i].t;a.lv=s.board[i].lv||1;a.prior=true;}
    });
    scan.hand.forEach((a,i)=>{a.type='hand';a.i=i;});
     selected=questions()[0]||(useHand?scan.hand[0]:null)||(useBoard?scan.board.find(a=>a.k&&a.i!==T.start):null)||null;
    editingScan=false;excludedMoves=[];display();
  }
  try{
   thread=new Worker(source);thread.onmessage=e=>done(e.data);thread.onerror=()=>done({error:true});
   thread.postMessage({w,h,pixels,refs:features,medalRefs,g},[pixels.buffer]);
  }catch{
   try{const im=V.image(pixels,w,h);if(g?.manual&&!g.handManual)Object.assign(g,V.findHand(im,g));done(V.scan(im,features,g||V.locate(im,features),undefined,medalRefs));}
   catch{done({error:true});}
  }
 }
 function nodes(){return [...(useHand?scan.hand:[]),...(useBoard?scan.board:[])];}
 function questions(){return nodes().filter(c=>c.review);}
 function medalQuestions(){return scan.medals.filter(c=>c.review).length;}
 function caption(c){return c.type==='board'?T.label(c.i):'手牌 '+number(c.i);}
 function conflict(){
  if(!useBoard)return '';
  for(const k of ['arch','key','sac']){
    const cells=scan.board.filter(c=>c.k===k);
    if(cells.length>1)return N(k)+' 重复，检查 '+cells.map(c=>T.label(c.i)).join('、');
  }
  return '';
 }
 function draft(){
  const next=structuredClone(s);
  Object.assign(next,routeChoices(selection.goal,s.picks));
  if(advance){next.round++;next.redraw=false;next.rewardPhase=false;next.used=[];next.ban=[];next.sacrifices=0;for(const a of next.board)if(a)a.lock=false;}
  next.ban.push(...excludedMoves);
  if(useBoard){
    next.board=scan.board.map((c,i)=>{
      if(!c.k)return null;
      const prev=next.board[i];
      if(c.prior&&prev)return prev;
      const keep=prev?.t===c.k;
      const plus=keep&&!!prev.plus;
      const lv=c.fixed?c.lv:Math.max(1,(c.lv||1)-(plus?1:0),keep?prev.lv||1:1);
      return {t:c.k,lv,plus,lock:keep&&!!prev.lock};
    });
    next.blocked=next.blocked.filter(i=>!next.board[i]);
  }
  if(useHand){
    next.redraw=false;
    const ordinary=scan.hand.filter(c=>allowed.has(c.k));
    next.hand=ordinary.map(c=>c.k);
    next.handNos=ordinary.map(c=>c.i+1);
    const swords=scan.hand.filter(c=>c.k==='action'&&!c.review);
    next.sacrifices=swords.length;
    if(swords.length)next.swordNos=swords.map(c=>c.i+1);else delete next.swordNos;
    next.rewardPhase=!next.hand.length&&!next.sacrifices&&scan.hand.some(c=>c.k==='prize'||c.k==='key');
  }
  if(useBoard)next.sacReview=scan.board.some(c=>c.review);
  next.medals=M.clean(scan.medals);
  return next;
 }
 function apply(){
   if(!scan||mode||conflict()||!useBoard&&!useHand)return;
   const next=draft();editing=false;sel=-1;
   d.close();update(()=>{s=next;});
   toast((demo?'示例 · ':'')+'已同步'+(useBoard?'盘面':'')+(useBoard&&useHand?'和':'')+(useHand?'手牌':'')+'、纹章 '+next.medals.length+' 枚，可撤销');
 }
 let alternative=false;
 const origin=step=>step.medalSlot!=null?'纹章 '+number(step.medalSlot):'第 '+number(step.handIndex)+' 张';
 function report(){
   const state=draft();
   if(!useHand){state.sacrifices=0;state.hand=[];}
   if(!useBoard||conflict()||pending)return {rows:[],sac:null};
   const ops=M.advise(state,alternative?[]:previewSteps);
   const j=scan.hand.findIndex(c=>c.k==='action'&&!c.review);
   if(ops.sac&&j>=0)ops.sac.text='手牌 '+number(j)+' 红剑 · '+ops.sac.text;
   return ops;
 }
 function showMedals(){
   const pane=$('medalPane');if(!pane)return;
   const pos=pane.querySelector('.medalGrid')?.scrollTop||0;
   const note=scan.priorMedals?'没看到纹章栏。上次记录已暂停，请确认或清空。':!scan.detected.length?'未检测到纹章，可手动补录或展开右栏重截。':'按右栏每行从左到右核对，房间纹章请在开庙前用。';
   pane.innerHTML='<p class="routeIndex">'+note+'</p>'+M.editor(scan.medals,report(),true)+
    '<div class="routeActions">'+b('route','返回推荐','link')+(scan.medals.length?b('mClear','清空纹章','link'):'')+'</div>';
   const grid=pane.querySelector('.medalGrid');grid.scrollTop=pos;
   M.bind(pane,scan.medals,list=>{const y=grid.scrollTop;scan.medals=list;scan.priorMedals=false;display();$('medalPane').querySelector('.medalGrid').scrollTop=y;});
   for(const el of pane.querySelectorAll('[data-crop]')){
     const m=scan.detected.find(m=>m.slot===+el.dataset.crop);if(!m)continue;
     const w=m.size;el.getContext('2d').drawImage(raw,m.x-w*.5,m.y-w*.5,w,w,0,0,76,76);
   }
 }
 function locationHint(step,idx){
   const placed=new Map(previewSteps.slice(0,idx).map((q,n)=>[q.i,n]));
   const refs=T.around[step.i].filter(i=>scan.board[i].k||placed.has(i));
   const score=i=>placed.has(i)?(placed.get(i)===idx-1?7:2):T.road(scan.board[i].k)?1:4;
   refs.sort((a,b)=>score(b)-score(a));
   if(!refs.length)return '对照图中高亮的菱形格';
   const i=refs[0],side=['右上','右下','左下','左上'][T.dirs[i].indexOf(step.i)];
   const name=placed.has(i)?'第 '+number(placed.get(i))+' 步的落点':T.label(i)+' '+title(scan.board[i].k);
   return name+'的'+side+'方一格';
 }
 function showPlan(){
  if(!$('rPlan'))return;
  const plan=$('rPlan'),list=$('routeList'),step=previewSteps[whichStep],qs=questions().length;
  const ops=report(),cut=useHand&&selection.goal==='snake'?currencyCut(draft(),previewSteps,ops):null;
  $('routeCount').textContent=cut?'拆路':alternative?'备选':previewSteps.length||'';
  $('routeCount').hidden=!step&&!cut;
  if(!qs)$('rHelp').textContent=cut?'红线指向临时通路，绿色「升」标出献祭室。同步后再记录实机结果。':'点金色编号看落点，点「修正识别」可修改。';
  plan.classList.toggle('rSword',!!cut);
  const status=pending?'试算中…':previewStatus;
  if(cut){
   plan.innerHTML='<div class="rDirective"><b>先核对</b><strong>'+cut.src+' 红剑「献祭间」</strong>'+icon('arr',20)+
    '<em>拆 '+cut.from+'</em><em>升 '+cut.to+'</em></div><small class="rChain">'+cutInstruction(cut)+'</small>';
  }else if(step){
   const {handIndex,k,i}=step;
   const label=alternative?'若必须放':whichStep?'第 '+number(whichStep)+' 步':'先放';
   plan.innerHTML='<div class="rDirective"><b>'+label+'</b><strong>'+origin(step)+(step.medalSlot!=null?' 送房 · ':'　')+title(k)+'</strong>'+icon('arr',21)+'<em>'+T.label(i)+'</em></div><span>'+locationHint(step,whichStep)+'</span>';
  }else plan.innerHTML='<div class="rEmpty">'+icon(pending?'layers':'info',19)+'<b>'+status+'</b></div>';
  let lines=previewSteps.map(({k,i,medalSlot},j)=>{
    const name=title(k),source=origin(previewSteps[j]);
    return '<button class="routeMove'+(medalSlot!=null?' fromMedal':'')+'" data-r="step/'+j+'" aria-pressed="'+(whichStep===j)+'" title="定位'+source+' '+name+' '+mono(k)+' → '+T.label(i)+'">'+
     '<i>'+number(j)+'</i><span>'+source+'</span>'+glyph(k,21)+'<strong>'+name+'</strong>'+icon('arr',15)+'<b>'+T.label(i)+'</b></button>';
  }).join('');
  const unused=useHand?scan.hand.map((c,i)=>allowed.has(c.k)&&!previewSteps.some(q=>q.handIndex===i)?number(i):'').filter(Boolean):[];
  const prior=useBoard?scan.board.filter(c=>c.prior).map(c=>T.label(c.i)):[];
  const warn=qs?'<p class="routeWarn">有 '+qs+' 处待核对。'+(prior.length?prior.join('、')+' 暂用原记录。':'')+'请先点「修正识别」检查橙色问号。</p>':'';
  const reason=alternative?'<p class="routeWarn">建议先留空，避免占用关键位置。若本轮必须放牌，可试下面这一步。</p>':'';
  const why=!pending&&step&&!alternative?chainHint(draft(),previewSteps,whichStep):'';
  const rest=!pending&&useBoard&&useHand&&!conflict()&&!alternative?chainRemainder(draft(),previewSteps):'';
  const tip=!step?'':alternative?'仅作备选，请以游戏内亮格为准。':rest||(unused.length?'第 '+unused.join('、')+' 张暂不放，留出后续位置。':'点任一步，查看手牌到目标格的连线。');
  const savedScroll=list.querySelector('.routeSteps')?.scrollTop||0;
  list.innerHTML=warn+reason+(step?
    '<div class="routeIndex">手牌按左栏从上往下数，纹章看右栏绿号</div><div class="routeSteps">'+lines+'</div><p class="routeHint">'+tip+'</p>':
    '<p class="routeProblem">'+(cut?cutRemaining(draft()):rest||status)+'</p>')+
    '<div class="routeActions">'+(step&&whichStep===0?b('avoid','第一步放不了，换个方案','link'):'')+
    (excludedMoves.length?b('restore','恢复排除','link'):'')+'</div>';
  if(step)list.querySelector('.routeSteps').scrollTop=savedScroll;
  if(why)plan.insertAdjacentHTML('beforeend','<small class="rChain">'+why+'</small>');
  if(!pending&&(scan.medals.length||ops.sac)){
   const info=M.summary(cut?{...ops,sac:null}:ops);
   list.insertAdjacentHTML('beforeend','<div class="mSummary">'+b('medals','纹章与献祭安排 '+icon('chev',14),'link')+
     (medalQuestions()?'<span class="warning">待核对 '+medalQuestions()+'</span>':'')+
     info.map(t=>'<div>'+t+'</div>').join('')+'</div>');
  }
  if(!pending&&useBoard&&!conflict())list.insertAdjacentHTML('beforeend',routeInfo(draft(),alternative?[]:previewSteps));
  if(medalTab)showMedals();
  draw();
 }
 function predict(){
   const serial=++job;
   calc?.terminate();previewSteps=[];pending=false;previewStatus='';whichStep=0;alternative=false;
   const reason=conflict()||(!useBoard||!useHand?(!scan.boardOK&&!scan.handOK?'请重新截取完整神庙面板。':
     !scan.boardOK?'未读到盘面，点「定位盘面」后再排牌。':!scan.handOK?'未读到手牌，点「定位手牌」后再排牌。':'请同时勾选盘面和手牌查看推荐。'):'');
   if(reason){previewStatus=reason;showPlan();return;}
   const next=draft();
   if(!next.hand.length&&!T.grants(next).length){previewStatus=next.rewardPhase?'识别到秘藏等特殊卡，请选完秘藏后再截图。':next.sacrifices||next.medals.length?'暂无普通牌，请查看纹章与献祭安排。':'未读到普通房间或通路，请核对手牌。';showPlan();return;}
   pending=true;showPlan();
   const id=session;
   function got(result){
     if(id!==session||!d.open||serial!==job)return;
     calc?.terminate();calc=null;pending=false;
     if(result.error){
       try{result=T.solve(next);}catch{previewStatus='试算失败，请核对识别结果后再试。';showPlan();return;}
     }
     let moves=result.steps||[];
     if(!moves.length){
       const backup=T.alternative(next);
       if(backup){alternative=true;moves=[backup];}
     }
     previewSteps=handSteps(moves,scan.hand.map(c=>c.k));
     if(!previewSteps.length)previewStatus=excludedMoves.length?'已排除可用方案，点「恢复排除」重试。':
      selection.goal==='snake'?'暂时找不到不成环的落点。可换目标试算，或检查通路和禁放格。':'暂无可用落点。请核对通路方向、禁放格和已排除的组合。';
     showPlan();
   }
   try{calc=new Worker(engineUrl);calc.onmessage=e=>got(e.data);calc.onerror=()=>got({error:true});calc.postMessage(next);}
   catch{got({error:true});}
 }
 function switchSide(edit,medal=false){
   editingScan=edit;medalTab=medal;
   $('routePane').hidden=edit||medal;
   $('fixPane').hidden=!edit;
   $('medalPane').hidden=!medal;
   $('routeTab').setAttribute('aria-pressed',!edit&&!medal);
   $('fixTab').setAttribute('aria-pressed',edit);
   $('medalTab').setAttribute('aria-pressed',medal);
   if(medal)showMedals();
   if(edit)editPanel();
   draw();
 }
 function display(calculate=true){
  const qs=questions(),warn=conflict();
  const core=scan.board.filter(c=>c.k).length;
  const active=scan.hand.filter(c=>allowed.has(c.k)).length;
  const excluded=scan.hand.filter(c=>c.k&&c.k!=='action'&&!allowed.has(c.k)).length;
  const red=scan.hand.filter(c=>c.k==='action').length,mq=medalQuestions();
  const options='<div class="checkrow">'+
   (scan.boardOK?'<label><input id="rBoard" type="checkbox" '+(useBoard?'checked':'')+'> 盘面 '+core+' 格</label>':'<span class="warning">未定位完整盘面</span>')+
   (scan.handOK?'<label><input id="rHand" type="checkbox" '+(useHand?'checked':'')+'> 手牌 '+active+' 张</label>':'<span class="warning">未定位手牌</span>')+
   b('medals','纹章 '+scan.medals.length+' 枚'+(red?' · 献祭间 '+red+' 张':''),'link')+
   '<span class="reviewCount '+(qs.length+mq?'warning':'')+'">'+(qs.length+mq?'待核对 '+(qs.length+mq):!scan.boardOK&&!scan.handOK?'请重新截图':'已完成检测')+'</span></div>';
  const note=warn||(!scan.boardOK&&!scan.handOK?'未识别到神庙控制台。请换完整截图，或手动定位。':
   (!scan.boardOK?'盘面缺失或遮挡较多，保留原盘面。':!scan.handOK?'没有找到完整手牌，保留现有手牌。':
    !useBoard||!useHand?'未勾选的部分保留现状。':'')+(excluded?' 已排除 '+excluded+' 张秘藏或特殊牌。':'')+(mq?' 请到「纹章」核对，未确认的纹章暂不参与推荐。':''));
   const pendingHint=qs.length?'橙色问号需要核对，点「修正识别」可修改。':'点金色编号看落点，点「修正识别」可修改。';
  const allHand=scan.handOK?scan.hand.map((c,i)=>b('pick/hand/'+i,glyph(c.k,20)+'<small>'+(c.k==='action'?'操作':c.k?S(c.k):'待定')+'</small>','rcard '+(selected===c?'sel ':'')+(c.review?'check ':'')+(c.k&&!allowed.has(c.k)?'asideCard':''),title(c.k)+' '+mono(c.k))).join(''):'';
  shell('<div class="readerGrid"><div class="readMain">'+options+
   '<div id="rPlan" aria-live="polite"></div>'+
   '<div class="photoStage"><canvas id="rView" aria-label="本轮推荐，出牌顺序和目标格"></canvas></div>'+
   '<div class="readTools"><small id="rHelp">'+pendingHint+'</small>'+b('align','定位盘面','link')+b('alignHand','定位手牌','link')+'</div></div>'+
   '<div class="readSide"><div class="routeTabs"><button id="routeTab" data-r="route">推荐排法 <b id="routeCount"></b></button><button id="medalTab" data-r="medals">纹章 '+scan.medals.length+(mq?' ?':'')+'</button><button id="fixTab" data-r="fix">修正识别'+(qs.length?' ('+qs.length+')':'')+'</button></div>'+
   '<div id="medalPane" hidden></div>'+
   '<div id="routePane"><div class="rChoice"><div id="rGoal" class="goals"></div><div id="rRoutes" class="routeOptions"></div></div><div id="routeList"></div></div>'+
   '<div id="fixPane"><div class="rCards">'+(allHand||'<small>未读取到可用卡框</small>')+'</div>'+
   '<div id="rPick"></div>'+b('route','返回推荐排法','outline')+'</div></div></div>'+
   '<div class="readFooter"><div class="readNote">'+(demo?'<span class="warning">当前为示例，退出示例将丢弃改动。</span> ':'')+(note?'<span class="warning">'+note+'</span> ':'')+
   (qs.length?b('next','核对下一处 '+icon('chev',14),'link'):'')+
   (!note&&!demo&&!qs.length?'<small>预览不会改动存档。同步后可逐步确认，按剩余手牌重算。</small>':'')+'</div><div class="row"><label><input id="rAdvance" type="checkbox" '+(advance?'checked':'')+'> 进入下一轮</label><button id="rApply" data-r="apply" class="primary" '+(warn||!useBoard&&!useHand?'disabled':'')+'>'+(qs.length?'按当前结果同步':'同步到主界面')+icon('arr',16)+'</button></div></div>',true);
  switchSide(editingScan,medalTab);
  if(calculate)predict();else showPlan();
  $('rView').onclick=imageClick;
  function choose(goal){
   selection=routeChoices(goal,selection.picks);
   routePicker($('rGoal'),$('rRoutes'),selection,choose);
   predict();
  }
  routePicker($('rGoal'),$('rRoutes'),selection,choose);
  $('rAdvance').onchange=e=>{advance=e.target.checked;predict();};
  if($('rBoard'))$('rBoard').onchange=e=>{useBoard=e.target.checked;display();};
  if($('rHand'))$('rHand').onchange=e=>{useHand=e.target.checked;display();};
 }
 function draw(){
   const cvs=$('rView');if(!cvs)return;
  cvs.width=raw.width;cvs.height=raw.height;
  const ctx=cvs.getContext('2d');ctx.drawImage(raw,0,0);
  if(!mode&&$('rHelp')&&$('rHelp').textContent.startsWith('! 留意链尾'))$('rHelp').textContent='点金色编号看落点，点「修正识别」可修改。';
  if(mode){
   for(const [x,y] of anchors){ctx.strokeStyle='#8dffda';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,scan.g.dx*.28,0,Math.PI*2);ctx.stroke();}
   return;
  }
  for(const c of nodes()){
   const {x,y,dx,dy}=c;
   const picking=editingScan&&c===selected;
   const col=picking?'#86ffe2':c.review?'#ffaf59':'#64e8c9';
   const scale=c.type==='hand'?1.10:.94;
   ctx.beginPath();ctx.moveTo(x-dx*scale,y);ctx.lineTo(x,y-dy*scale);ctx.lineTo(x+dx*scale,y);ctx.lineTo(x,y+dy*scale);ctx.closePath();
   ctx.lineWidth=picking||c.review?Math.max(2,dx*.08):.9;
   ctx.strokeStyle=col;ctx.globalAlpha=picking||c.review?.99:c.k?.62:.16;ctx.stroke();ctx.globalAlpha=1;
   if(c.k||c.review){
    const txt=c.review?'?':T.road(c.k)?'路':c.k==='action'?'献祭间':S(c.k);
    ctx.font='bold '+Math.max(9,dx*.30)+'px Microsoft YaHei, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const w=ctx.measureText(txt).width+5;
    ctx.fillStyle=c.review?'#8d3f09':'#071513ee';ctx.fillRect(x-w/2,y+dy*.4,w,dy*.43);
    ctx.fillStyle=c.review?'#fff4cf':col;ctx.fillText(txt,x,y+dy*.625);
   }
  }
  // Show the step number on the actual destination and its matching card.
  // Allocate each duplicate exactly once, in visible order.
  const ops=report(),cut=useHand&&selection.goal==='snake'?currencyCut(draft(),previewSteps,ops):null;
  const pin=(x,y,txt,col,r)=>{
    ctx.fillStyle='#081615';ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=col;ctx.font='bold '+Math.max(11,r*1.23)+'px Microsoft YaHei';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,x,y);
  };
  for(const m of scan.detected){
    const active=scan.medals.find(v=>v.slot===m.slot);if(!active)continue;
    const color=active.review?'#ffae73':'#7ae9d2';
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(m.x-m.size/2,m.y-m.size/2,m.size,m.size);
    pin(m.x-m.size*.37,m.y+m.size*.31,active.review?'?':number(m.slot),color,m.size*.18);
  }
  if(!editingScan&&useBoard&&!medalTab&&!pending&&!cut&&selection.goal==='snake'&&!conflict()){
    const marks=currencyMarks(draft(),previewSteps);
    for(const [i,m] of marks){
      const c=scan.board[i];
      if(!c||c.review||ops.sac?.i===i||ops.sac?.chamber===i)continue;
      pin(c.x+c.dx*.59,c.y+c.dy*.44,m.text,m.kind==='buffer'?'#85f4d6':'#ff9f85',c.dx*.245);
    }
    if(marks.size&&$('rHelp')&&!questions().length)$('rHelp').textContent='! 留意链尾　缓 独立缓冲　点金色编号看落点';
  }
  if(!editingScan&&useBoard){
    if(ops.sac?.i!=null&&(selection.goal!=='snake'||cut)){
      const c=scan.board[ops.sac.i];pin(c.x,c.y,cut?'拆':'祭','#ff9079',c.dx*.46);
      const chamber=scan.board[ops.sac.chamber];pin(chamber.x,chamber.y,'升','#8de5ce',chamber.dx*.40);
    }
    if(medalTab)for(const r of ops.rows)if(r.i!=null){
      const c=scan.board[r.i];pin(c.x,c.y,number(r.slot),'#95ffe0',c.dx*.43);
    }
  }
  if(!useBoard||!useHand||editingScan||medalTab||!previewSteps.length&&!cut)return;
  const sourceOf=q=>q.medalSlot==null?scan.hand[q.handIndex]:scan.detected.find(m=>m.slot===q.medalSlot);
  const current=cut||previewSteps[whichStep],sourceCard=cut?scan.hand.find(c=>c.k==='action'&&!c.review):sourceOf(current),destination=scan.board[current.i];
  const scale=Math.min(1.75,Math.max(1,raw.width/Math.max(1,cvs.clientWidth)*.67));
  if(sourceCard&&destination){
    ctx.save();
    const dx=destination.dx,dy=destination.dy;
    const x0=sourceCard.x+(current.medalSlot==null?1.1:-1.1)*dx,y0=sourceCard.y,x1=destination.x,y1=destination.y;
    const rad=Math.atan2(y1-y0,x1-x0);
    const endX=x1-Math.cos(rad)*dx*.98,endY=y1-Math.sin(rad)*dx*.98;
    ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(endX,endY);
    ctx.strokeStyle='#211200e6';ctx.lineWidth=dx*.17;ctx.stroke();
    ctx.setLineDash([dx*.25,dx*.2]);ctx.strokeStyle=cut?'#ff9381':'#ffcf69';ctx.lineWidth=dx*.073;ctx.stroke();
    ctx.setLineDash([]);ctx.save();ctx.translate(endX,endY);ctx.rotate(rad);
    ctx.beginPath();ctx.moveTo(dx*.19,0);ctx.lineTo(-dx*.22,dy*.24);ctx.lineTo(-dx*.22,-dy*.24);ctx.closePath();
    ctx.fillStyle=cut?'#ff9381':'#ffda78';ctx.fill();ctx.restore();
    for(const pt of [sourceCard,destination]){
      const r=pt===sourceCard?1.12:1.01;
      ctx.beginPath();ctx.moveTo(pt.x-r*dx,pt.y);ctx.lineTo(pt.x,pt.y-r*dy);ctx.lineTo(pt.x+r*dx,pt.y);ctx.lineTo(pt.x,pt.y+r*dy);ctx.closePath();
      ctx.shadowColor=cut?'#e57066':'#ffbb35';ctx.shadowBlur=dx*.34;ctx.strokeStyle=cut?'#ffa494':'#ffdc84';ctx.lineWidth=dx*.092;ctx.stroke();
    }
    ctx.restore();
  }
  for(const [i,step] of previewSteps.entries()){
    const card=sourceOf(step),cell=scan.board[step.i];
    if(!cell)continue;
    for(const target of (card?[cell,card]:[cell])){
      const focus=i===whichStep;
      const r=Math.max(7,(target.dx||cell.dx)*(focus?.37:.30)*scale);
      const x=target.x+(target===card?(step.medalSlot==null?target.dx*1.1:-cell.dx*1.56):0),y=target.y;
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=focus?'#ffe396':'#493018';ctx.fill();ctx.strokeStyle=focus?'#493018':'#ffda91';ctx.lineWidth=Math.max(1,r*.11);ctx.stroke();
      ctx.fillStyle=focus?'#352514':'#ffda91';ctx.font='bold '+(r*1.34)+'px Segoe UI, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(number(i),x,y);
    }
  }
 }
 function editPanel(){
  const c=selected,el=$('rPick');
  if(!c){el.innerHTML='<p class="minor">点选图中的房间或手牌查看细节。图片太小或有遮挡时，建议重新截取。</p>';return;}
  const hand=c.type==='hand',list=hand?T.types.concat(['action']):T.types.concat(T.extras,T.special);
  const tile=k=>b('set/'+k,glyph(k,15)+(T.road(k)?'':k==='action'?'献祭间':S(k)),(k===c.k?'sel':'')+(T.road(k)?' road':''),title(k)+' '+mono(k));
  const fix=hand?'忽略此牌':'标为空格';
  const tier=!hand&&c.k&&!T.road(c.k)&&!T.special.includes(c.k)?'<select id="rLevel" aria-label="修正等阶">'+Array.from({length:4},(_,j)=>'<option value="'+(j+1)+'" '+(c.lv===j+1?'selected':'')+'>'+['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][j]+' 阶</option>').join('')+'</select>':'';
  el.innerHTML='<div class="zoomRow"><canvas id="rZoom" width="180" height="150"></canvas><div><small>'+caption(c)+(c.review?' · 请核对':'')+'</small><div class="zoomName">'+(c.k?glyph(c.k,19)+title(c.k):hand?'忽略此牌':'空格')+' '+tier+'</div>'+
   (c.prior?'<small>遮挡，暂沿用原记录</small>':mono(c.k)?'<small>'+mono(c.k)+'</small>':'')+'</div></div>'+
   (c.i===T.start&&!hand?'<p class="minor">入口固定为十字通路。</p>':'<div class="rChoices">'+list.map(tile).join('')+'</div><div class="rRoads">'+roadOrder.map(tile).join('')+'</div><div class="rFix">'+b('empty',fix,'link')+(c.review?b('keep','确认当前判断 '+icon('ok',14),'link'):'')+'</div>');
  const z=$('rZoom').getContext('2d');
  z.drawImage(raw,c.x-c.dx,c.y-c.dy,c.dx*2,c.dy*2,0,0,180,150);
  if(tier)$('rLevel').onchange=e=>{c.lv=+e.target.value;c.fixed=true;c.prior=false;c.review=false;display();};
 }
 function imageClick(e){
   const rect=e.target.getBoundingClientRect(),x=(e.clientX-rect.left)*raw.width/rect.width,y=(e.clientY-rect.top)*raw.height/rect.height;
   if(mode){
     anchors.push([x,y]);draw();
     const hand=mode==='hand',n=+$('howMany')?.value;
     if(anchors.length<2&&(!hand||n>1)){
       if($('howMany'))$('howMany').disabled=true;
       $('alignPrompt').textContent=hand?'再点最下方手牌的中心':'再点最下方 I9 格的中心';return;
     }
     const [[x0,y0]]=anchors;
     const g={...scan.g};
     if(hand){
       const pitch=n===1?g.gap:(y-y0)/(n-1);
       if(pitch<g.dy*.9||pitch>g.dy*3.5){align('hand','间距异常，请重新选取。');return;}
       Object.assign(g,{hx:(x0+x)/2,hy:(y0+y)/2,gap:pitch,n,handManual:true});
     }else{
       const dy=(y-y0)/16;
       if(dy<12||Math.abs(x0-x)>dy){align('board','请对准上下两端的格心。');return;}
       Object.assign(g,{x:(x+x0)/2,y:(y+y0)/2,dy,dx:dy*.04808/.0412,manual:true});
     }
     analyse(g);return;
   }
   if(scan.detected.some(m=>Math.abs(x-m.x)<m.size*.56&&Math.abs(y-m.y)<m.size*.56))return switchSide(false,true);
   let closest=null,dist=1.13;
   for(const c of nodes()){
    const r=Math.abs(x-c.x)/c.dx+Math.abs(y-c.y)/c.dy;
    if(r<dist){dist=r;closest=c;}
   }
   if(closest){
     if(!editingScan&&selection.goal==='snake'&&!previewSteps.length&&useHand){
       const cut=currencyCut(draft(),previewSteps,report());
       if(cut&&(closest.type==='board'?[cut.i,cut.chamber].includes(closest.i):closest.k==='action'&&!closest.review)){
         switchSide(false);showPlan();return;
       }
     }
     const j=previewSteps.findIndex(m=>closest.type==='board'?m.i===closest.i:m.handIndex===closest.i);
     if(!editingScan&&j>=0){whichStep=j;showPlan();return;}
     selected=closest;switchSide(true);
     d.querySelectorAll('.rcard').forEach((el,i)=>el.classList.toggle('sel',closest===scan.hand[i]));
   }
 }
 function align(which,msg=''){
   mode=which;anchors=[];switchSide(true);
   const ask=which==='hand'?'选手牌数量，再点最上方手牌的中心':'点最上方 A1 格的中心，不含石框';
   const count=which==='hand'?'<select id="howMany">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'" '+((scan.g.n||6)===i+1?'selected':'')+'>'+(i+1)+' 张</option>').join('')+'</select>':'';
   d.querySelector('.readTools').innerHTML='<b id="alignPrompt">'+msg+ask+'</b>'+count+b('cancel','取消定位','link');
   $('rPick').innerHTML='<p class="minor">依次点击截图中的指定位置。定位后将按照新坐标重新识别，先前的手动修正将重置。</p>';
   $('rApply').disabled=true;
 }
 d.addEventListener('click',e=>{
  const node=e.target.closest('[data-r]');if(!node)return;
  const [a,k,j]=node.dataset.r.split('/');
  if(a==='file')return picker.click();
  if(a==='close')return d.close();
  if(!scan)return;
  if(a==='cancel'){mode='';anchors=[];display(false);return;}
  if(mode)return;
  if(a==='fix'||a==='route'){switchSide(a==='fix');return;}
  if(a==='medals')return switchSide(false,true);
  if(a==='mClear'){scan.medals=[];scan.priorMedals=false;display();return;}
  if(a==='step'&&previewSteps[+k]){
    whichStep=+k;showPlan();
    d.querySelector('.routeMove[aria-pressed=true]')?.focus({preventScroll:true});return;
  }
  if(a==='avoid'&&previewSteps.length){
    if(draft().ban.length>=250)return;
    const m=previewSteps[0];excludedMoves.push(m.k+'@'+m.i);predict();return;
  }
  if(a==='restore'){excludedMoves=[];predict();return;}
  if(a==='align'||a==='alignHand')return align(a==='align'?'board':'hand');
  if(a==='pick'){selected=scan[k][+j];editingScan=true;display(false);return;}
  if(a==='apply')return apply();
  if(a==='next'){
    const list=questions();selected=list[(list.indexOf(selected)+1)%list.length];editingScan=true;display(false);return;
  }
  if(selected&&['set','empty','keep'].includes(a)){
   if(a!=='keep'){
     const key=a==='empty'?'':k;
     if(selected.k!==key)selected.lv=1;
     selected.k=key;selected.prior=false;selected.fixed=true;
   }
   const move=selected.review;selected.review=false;
   if(move)selected=questions()[0]||selected;
   display();
  }
 });
 $('capture').onclick=()=>start();
 desktopCapture?.connect(accept);
 picker.onchange=()=>{const f=picker.files?.[0];picker.value='';accept(f);};
 document.addEventListener('paste',e=>{
  const image=[...e.clipboardData?.files||[]].find(f=>f.type.startsWith('image/'))||
   [...e.clipboardData?.items||[]].find(item=>item.kind==='file'&&item.type.startsWith('image/'))?.getAsFile();
   if(image){e.preventDefault();accept(image);}
 });
 document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 document.addEventListener('drop',e=>{
  if(!e.dataTransfer?.files.length)return;
  e.preventDefault();accept(e.dataTransfer.files[0]);
 });
})();
