function modal(title,html){
 $('tip').style.display='none';const d=$('dialog');
 d.innerHTML='<div class="head"><h2>'+title+'</h2>'+btn('close',icon('close'),'','关闭')+'</div><div class="body">'+html+'</div>';
 if(!d.open)d.showModal();
}
const close=()=>$('dialog').close();
function confirmAction(title,body,text,action){
 modal(title,'<p>'+body+'</p><div class="modalBtns">'+btn('close','取消')+'<button id="apply" class="primary">'+text+'</button></div>');
 $('apply').onclick=()=>{close();action();};
}
function dropHand(index){
 s.hand.splice(index,1);s.handNos?.splice(index,1);
}
function put(i,k,medalSlot,handIndex=s.hand.indexOf(k)){
 const ok=medalSlot==null?s.hand[handIndex]===k:T.grants(s).some(m=>m.slot===medalSlot&&m.room===k);
 if(!ok||!T.allowed(s,view,k).includes(i))return toast('当前落点不可用，检查方向或盘面。');
 update(()=>{
  s.board[i]={t:k};
  if(medalSlot==null)dropHand(handIndex);
  else s.medals=s.medals.filter(m=>m.slot!==medalSlot);
  s.used.push(k);
 });
 toast(k==='sac'?'已记录献祭室。如出现红剑「献祭间」，请重新截图。':'已记入 '+T.label(i)+' · '+N(k));
}
function editMedals(){
 let list=structuredClone(s.medals),count=s.sacrifices,dirty=false;
 function render(){
   const state={...s,medals:list,sacrifices:count};
   const report=dirty?{rows:[]}:M.advise(state,plan);
   modal('纹章与献祭安排','<p>右侧纹章栏从上到下、每排从左到右编号。仅记录实机可见的纹章。'+
    (dirty?'保存后重新计算。':'房间类纹章要在开庙前使用。')+'</p>'+
    '<label class="sacCount">红剑「献祭间」操作卡<select id="sacCount">'+Array.from({length:Math.max(3,count)+1},(_,i)=>'<option '+(count===i?'selected':'')+' value="'+i+'">'+i+' 张</option>').join('')+'</select></label>'+
    '<div id="mManage">'+M.editor(list,report,false)+'</div>'+
    '<p class="minor">用完的纹章可改为空位。重掷后请重新截图，避免沿用旧牌。</p>'+
    '<div class="modalBtns">'+btn('close','取消')+'<button id="mSave" class="primary">保存并推荐</button></div>');
   $('sacCount').onchange=e=>{count=+e.target.value;dirty=true;render();};
   M.bind($('mManage'),list,next=>{list=next;dirty=true;render();});
   $('mSave').onclick=()=>{close();update(()=>{s.medals=M.clean(list);if(s.sacrifices!==count)delete s.swordNos;s.sacrifices=count;if(count)s.rewardPhase=false;});};
 }
 render();
}
function confirmSpecial(slot){
 if(computing||plan.length||editing)return;
 const report=M.advise(s);
 if(slot==null){
   const op=report.sac;
   if(op?.i==null||!s.sacrifices)return;
   return confirmAction('记录献祭结果','仅在游戏中已移除 '+T.label(op.i)+' '+N(view.t[op.i])+' 且 '+T.label(op.chamber)+' 献祭室已升阶时确认。其他结果请重新截图。','已完成献祭',()=>{
    const current=M.advise(s).sac;
    if(computing||plan.length||editing||!s.sacrifices||current?.i!==op.i||current.chamber!==op.chamber)return toast('盘面有变化，请重新核对红剑。');
    update(()=>{
     s.board[op.i]=null;s.sacrifices--;s.swordNos?.shift();
     if(!s.sacrifices)delete s.swordNos;
     const c=s.board[op.chamber];c.lv=(c.lv||1)+1;
    });toast(s.goal==='snake'?'已记录拆路。若实机有其他变化请重新截图。':'已记录献祭，请按实机变化重新截图。');
   });
 }
 const op=report.rows.find(r=>r.slot===slot);
 if(!op||!['target','reroll'].includes(op.kind))return;
 const rolling=op.kind==='reroll';
 confirmAction('记录纹章 '+(slot+1)+' · '+M.name(op),rolling?'确认游戏里已经重掷？助手将清空旧手牌，请重新截图。':'确认游戏中的 '+T.label(op.i)+' '+N(view.t[op.i])+' 已'+M.name(op)+'？将扣除这枚纹章。','确认已用',()=>{
  update(()=>{
    s.medals=s.medals.filter(m=>m.slot!==slot);
    if(rolling){s.hand=[];delete s.handNos;delete s.swordNos;s.sacrifices=0;s.redraw=true;}
    else s.board[op.i][op.id==='quipolatl'?'plus':'lock']=true;
  });
  if(rolling)toast('已清除旧牌，请重新截图。');
 });
}
function adjust(i,k){
 if(i===T.start)return toast('E9 是预设入口通路，请从相邻格开始。');
 if(k==='level')return inspect(i);
 if(k==='stop'&&s.board[i])return toast('禁放只用于空格。');
 if(k==='sac'&&view.sac&&view.t[i]!=='sac')return toast('献祭室只能有一间，请先移走原房间。');
 update(()=>{
  if(k==='stop'){
   if(s.blocked.includes(i))s.blocked=s.blocked.filter(a=>a!==i);else s.blocked.push(i);
  }else{
   if(['arch','key'].includes(k)){let p=view.t.indexOf(k);if(p>=0)s.board[p]=null;}
   s.blocked=s.blocked.filter(j=>j!==i);
   s.board[i]=k==='clear'?null:{t:k};
  }
  s.ban=s.ban.filter(z=>!z.endsWith('@'+i));
 });
}
function inspect(i){
 const c=s.board[i];
 if(!c)return toast('请点已建房间。');
 if(i===T.start)return toast('E9 是入口固定通路。');
 const a=view.t[i],allow=!T.road(a)&&!T.special.includes(a);
 const lvl=allow?'<label>已知基础等阶（不含纹章）<select id="lv">'+Array.from({length:s.limit},(_,n)=>'<option '+((c.lv||1)===n+1?'selected':'')+' value="'+(n+1)+'">'+(n+1)+' 阶</option>').join('')+'</select></label><label><input type="checkbox" id="plus" '+(c.plus?'checked':'')+'> 已用一次升阶纹章</label>':'';
 modal(T.label(i)+'　'+N(a),'<p>'+names[a][1]+'　'+(view.reached[i]?'门厅可达':'尚未接通')+(allow?'　预计 '+view.level[i]+' 阶':'')+(T.points[a]?'　供能 '+view.power[i]:'')+'</p>'+lvl+
 '<label><input type="checkbox" id="protected" '+(c.lock?'checked':'')+'> 标记本轮已保护</label><p class="minor">标记只用于记录。房间等阶取已知值和自动估算中较高的值。通路方向、房间变化请在校准模式重录。</p><div class="modalBtns"><button id="remove">擦除此格</button><button class="primary" id="apply">保存</button></div>');
 $('apply').onclick=()=>{update(()=>{if(allow){c.lv=+$('lv').value;c.plus=$('plus').checked;}c.lock=$('protected').checked;});close();};
 $('remove').onclick=()=>{close();adjust(i,'clear');};
}
function cell(i){
 if(editing)return adjust(i,brush);
 if(sel>=0){
  const k=s.hand[sel];
  if(!T.allowed(s,view,k).includes(i))return toast('请选亮格，或取消手动放置。');
  return confirmAction('手动落牌','确认已在游戏的 '+T.label(i)+' 放置 '+sourceText(sel)+' '+desc(k)+'？','记录落牌',()=>put(i,k,null,sel));
 }
 const cut=!computing&&!failed?currencyCut(s,plan):null;
 if(cut&&(cut.i===i||cut.chamber===i))return confirmSpecial();
 if(s.board[i])return inspect(i);
 const p=plan.findIndex(a=>a.i===i);
 if(p===0)return confirmAction('记录第一步','确认已在游戏的 '+T.label(i)+' 放置 '+desc(plan[0].k)+'？','确认',()=>put(i,plan[0].k,plan[0].medalSlot));
 if(p>0)return focusMove(i);
 modal('标记 '+T.label(i),'<p>按实际位置录入特殊房间，或将空位从自动推荐中排除。</p><div class="quick">'+['arch','key','prize','stop'].map(k=>btn('mark/'+k+'/'+i,art(k)+(k==='stop'&&s.blocked.includes(i)?'取消禁放':N(k)))).join('')+'</div>'+btn('edit','校准其他房间','outline'));
}
function deal(){
 if(demo){({s,undo,redo,editing,brush,guides,square}=demo);demo=null;}
 else{
  demo={s,undo,redo,editing,brush,guides,square};
  undo=[];redo=[];editing=false;s=empty(s.goal,s.picks);
  s.board[23]={t:'arch'};
  if(s.goal==='forge')s.hand=['R15','power','smith','golem','smith','arm'];
  if(s.goal==='hydra'){
    s.board.fill(null);s.limit=4;
    for(const [i,k] of Object.entries(T.templates.hydra))s.board[i]={t:k};
    for(const i of [72,52,80])s.board[i]=null;
    s.hand=['arm','guard','alch','arm','spy','arm'];
    s.medals=[{slot:0,id:'quipolatl',room:'',review:false},{slot:1,id:'juatalotli',room:'',review:false}];
  }
  if(s.goal==='snake')s.hand=['golem','smith','R15','mage','corrupt','sac'];
  if(s.goal==='split'){
    for(let j=0;j<8;j++)s.board[4+j*9]={t:'R15'};
    s.board[12]={t:'key'};s.board[79]={t:'prize'};s.board[47]={t:'prize'};s.hand=['R15','R10','R10','guard'];
  }
  if(s.goal==='queen'){for(let j=3;j<8;j++)s.board[4+j*9]={t:'R5'};s.board[12]={t:'key'};s.hand=['R5','R15','R5','R10','guard','arm'];}
 }
 sel=-1;refresh();
}
function paste(){
 modal('批量录入手牌','<p>用空格、逗号或换行分隔，支持房间类别、一级名称、简称和重复数量。通路可填十字或按菱形视图填写方向。</p><textarea id="bulk" rows="4" placeholder="十字 发电机 铁匠×2 魔像 装备库"></textarea><p class="minor">例如　↗↙　↖↘　↗↘↙　十字　护卫间　密探</p><p id="problem" class="warning"></p><div class="modalBtns">'+btn('close','取消')+'<button id="apply" class="primary">替换本轮手牌</button></div>');
 $('apply').onclick=()=>{
  const alias=new Map([['十字','R15'],['十字路','R15'],['十字通路','R15'],['四通','R15'],['+', 'R15'],['石像','golem'],['仓库','arm'],['密探室','spy'],['合成血肉','flesh'],['卫兵','guard'],['电机','power']]);
  alias.set('献祭间','action');alias.set('红剑','action');alias.set('驻军','guard');alias.set('装备','arm');
  for(const k of T.types)for(const a of [N(k),S(k),...names[k][1].split(' · ')])alias.set(a,k);
  let h=[];
  for(const text of $('bulk').value.trim().split(/[、，,\s；;]+/).filter(Boolean)){
    const pieces=text.match(/^(.+?)(?:[xX*×]([1-9]|1[0-6]))?$/),a=pieces[1];
    const k=alias.get(a)||roadOrder.find(z=>[...marks(z)].sort().join('')===[...a].sort().join(''));
    if(!k){$('problem').textContent='无法识别「'+a+'」，请使用左侧名称或通路方向。';return;}
    for(let j=0;j<+(pieces[2]||1);j++)h.push(k);
  }
  if(!h.length||h.length>16){$('problem').textContent='请一次录入 1 到 16 张。';return;}
  close();update(()=>{s.redraw=false;delete s.handNos;delete s.swordNos;s.hand=h.filter(k=>k!=='action');s.sacrifices=h.length-s.hand.length;s.rewardPhase=false;});
 };
 $('bulk').focus();
}
function help(){
 const how=desktopCapture?'选好目标，打开游戏的神庙控制台并移开鼠标。'+desktopCapture.prompt('full')+' 点顶部「截图键」可改键或关闭。也可以在助手按 Ctrl + V 粘贴截图，或直接拖入文件。':'选好目标后，完整截取神庙控制台，移开鼠标和提示框。在助手按 Ctrl + V 粘贴，或直接拖入文件。';
 modal('瓦尔神庙助手 · 使用说明',`<h3>每次进庙怎么用</h3>
 <p><b>截图识别</b>　${how}截图后直接看「推荐排法」。第几张按这张截图从上到下数，金色圆圈是出牌顺序。点每一步，跟着连线找落点。可以切换目标试算或点「修正识别」校对。点「同步到主界面」才会保存。识别只在本机执行，关闭预览后不保存截图。</p>
 <p>新手牌要重新截图。同一张图可以切换搭法试算，不需要读档。看见「暂用原记录」时，先按游戏核对问号格。换轮时勾选「进入下一轮」，清掉上一轮的临时排除和保护标记。</p>
 <h3>手动录入和调整</h3>
 <p>1　顶部选铁匠、女王或通货。在盘面上方选择搭法，切回某一类会恢复上次选的搭法。已有盘面就点「校准盘面」，按实际位置放入筑师、钥匙、通路和房间。E9 是默认入口十字通路，E1 通往女王。</p>
 <p>2　按游戏手牌逐张点选，重复牌可重复点。通路图标始终按菱形游戏视角录入。亮金编号为本轮建议，暗色图标为参考位，参考位上的十字表示任意可行通路。</p>
 <p>3　跟着金线，从提示卡看向盘面高亮坐标。点右边的步骤或盘面后续编号可预览，回到首步后逐张确认。截图同步的手牌保留原编号，手动加牌或批量替换后改按当前手牌编号。点手牌可手选位置。若游戏不亮，选「这格放不了」排除这一卡和格子的组合，本轮可随时恢复。</p>
 <p>4　关庙后点「结束本轮」，擦掉瓦解的格子，补录新通路和特殊房，再点完成。禁放跨轮保留，保护标记和临时排除只保留当轮。Ctrl + Z 撤销，Ctrl + Y 重做。</p>
 <h3>三类玩法 · 点「搭法图解」看分步示范</h3>`+Object.values(families).map(f=>'<h3>'+f.name+'</h3>'+f.routes.map(k=>{const [n,,d,,time]=modes[k];return '<p><b>'+n+'　'+time+'</b>　'+d+'</p>';}).join('')).join('')+`
 <h3>落牌时要留意什么</h3>
 <p>九头蛇取自 Milkybk 0.5 的思路。五路铁匠搭配一路发电机。缓冲数字为末端铁匠或发电机以外的连续普通房间数。横线表示支链未成形，问号表示有分叉要核对。数字只描述盘面，不预测实际瓦解数量和收益。</p>
 <p>铁匠的中轴供电搭法可先保发电机及供电主路。通货蛇庙通常不新增回路。只有识别到可用红剑、献祭室可升阶且模拟能安全拆开临时路时，才建议临时合环。核对亮格和拆除预览后手动操作。拆房、重抽、秘藏、献祭及升阶后，按实际结果校准。女王的连排和分组模式会按实际秘藏的位置试算支路，仍需完成皇家谒见厅。</p>
 <h3>计算范围</h3><p>按四向相邻、路卡朝向、房间组合、供能和目标位置筛选，保留一批较优顺序继续试算。仅规划已输入的牌，可建议少放。无法保证未来随机来牌下的最少轮数，也不预测实际瓦解或收益。</p>
 <p>默认最高 Ⅲ 阶，点左下角切换「超凡进展」Ⅳ 阶。供电按通路距离 3 / 4 / 5 步估算，Ⅳ 阶暂按 5 步。相邻转化、重复连接及高阶边界请核对游戏预览。特殊奖励仅作位置标记。</p>
 <p>${desktopCapture?'截图和计算都在本机完成。助手只给出建议，放牌请在游戏中手动完成。':'工具离线计算，手动录入，不读取游戏。'}建议定期在「存档」导出 JSON。桌面版与单独打开的 HTML 版可用此文件互转。</p>
 <h3>蛇链和瓦解</h3><p>通货蛇庙会先给下一段主路留接点，再用余牌补中央。图上红色「!」是需留意的链尾，绿色「缓」表示单独掉这格不会断主链。需要拆路时按红线核对「拆」和「升」，只在游戏中成功后确认，会接着排剩余手牌。九头蛇优先补短支链。点步骤可看这格丢失会影响哪一段。支线末端多也不能保证主链不掉房，开庙前先核对未保护的末端和保护纹章。若提示临时合环，先在游戏确认能否单拆指定格。瓦解或拆路后重新截图。</p>
 <h3>纹章和献祭</h3><p>展开右侧纹章栏再截图。在「纹章」页核对编号、类型和送房房型。送房会参与落点计算，升阶和保护在放牌后、开庙前处理。重掷后重新截图。红剑「献祭间」会移除房间来升级献祭室，请核对实际亮格和拆除预览，未确认前不会更改盘面。</p>
 <p>「牺牲祭坛」是Ⅰ阶献祭室，全庙只放一座。首次放下后留意红剑操作卡，后续能否继续献祭以发牌为准。献祭室能帮助相邻的发电机、奇术师和腐化之室升阶。若要升级献祭室本身，优先献祭不影响连通、供电和升阶的闲置末端格。</p>
 <h3>版本更新</h3><p>安装版启动时会在后台检查 GitHub 更新，新版下载并校验后在下次打开时安装。从 Windows 开始菜单打开「瓦尔神庙助手 → 检查更新」，可以立即检查或关闭自动更新。<a target="_blank" rel="noopener noreferrer" href="https://github.com/d839742063-ui/vaal-temple-planner/releases/latest">查看新版 ↗</a></p>
 <h3>依据与版本</h3><p><a target="_blank" rel="noopener noreferrer" href="https://www.bilibili.com/video/BV1fACeznELt/">一般民众甲 · 三种神庙示范 ↗</a>　<a target="_blank" rel="noopener noreferrer" href="https://www.bilibili.com/video/BV1cgJW6pENL/">Milkybk · 九头蛇与速刷女王 ↗</a>　<a target="_blank" rel="noopener noreferrer" href="https://poe2.qq.com/webplat/info/news_version3/61550/61917/61920/m22869/202612/994237.shtml">国服 1.0 蓝贴 ↗</a></p>
 <p><a target="_blank" rel="noopener noreferrer" href="https://poe2db.tw/cn/Atziris_Temple">国服房间资料 ↗</a>　<a target="_blank" rel="noopener noreferrer" href="https://www.poe2wiki.net/wiki/Temple_of_Atziri">社区规则 ↗</a>　<a target="_blank" rel="noopener noreferrer" href="https://exiledb.com/tools/temple">ExileDB ↗</a></p>`);
}
function action(a){
 let [what,k,z]=a.split('/');
 switch(what){
 case 'close':close();break;
 case 'goal':if(Object.hasOwn(modes,k)&&s.goal!==k)update(()=>Object.assign(s,routeChoices(k,s.picks)));break;
 case 'demo':deal();break;
 case 'help':help();break;
 case 'guide':showRouteGuide();break;
 case 'text':paste();break;
 case 'medals':editMedals();break;
 case 'useMedal':confirmSpecial(+k);break;
 case 'sacrifice':confirmSpecial();break;
 case 'file':modal('本机存档','<p>'+(demo?'当前是示例。先退出示例再导入或新建。':'本机自动保存一份当前进度。可用 JSON 文件备份多座神庙或转移进度。')+'</p><div class="stack">'+btn('export','导出当前进度','primary')+(demo?'':btn('import','导入 JSON 存档','outline')+btn('reset','新建空白神庙','outline'))+'</div>');break;
 case 'reset':confirmAction('新建空白神庙','当前盘面和手牌会重置。建议先导出备份。','新建',()=>{editing=false;storageWarn=false;update(()=>{s=empty(s.goal,s.picks);});});break;
 case 'export':{
  const b=new Blob([JSON.stringify(s,null,2)],{type:'application/json'}),url=URL.createObjectURL(b),a=document.createElement('a');
  a.href=url;a.download='神庙-'+routeTitle(s.goal)+'-第'+s.round+'轮-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);close();break;}
 case 'import':$('import').click();break;
 case 'undo':stepBack();break;
 case 'redo':stepBack(false);break;
 case 'layout':square=!square;paint();break;
 case 'ghost':guides=!guides;board();break;
 case 'edit':close();editing=!editing;brush=view.arch<0?'arch':'clear';sel=-1;refresh();break;
 case 'pick':
  if(editing){brush=k;paint();break;}
  if(s.hand.length>=16)return toast('本轮最多同时录入 16 张。');
  update(()=>{s.redraw=false;s.rewardPhase=false;delete s.handNos;delete s.swordNos;s.hand.push(k);});break;
 case 'mark':close();adjust(+z,k);break;
 case 'sel':sel=sel===+k?-1:+k;activeStep=0;paint();break;
 case 'cancel':sel=-1;paint();break;
 case 'drop':update(()=>dropHand(+k));break;
 case 'wipe':update(()=>{s.hand=[];delete s.handNos;delete s.swordNos;s.sacrifices=0;});break;
 case 'level':update(()=>s.limit=s.limit===3?4:3);toast('等阶上限 '+s.limit+' 阶，按异界天赋「超凡进展」设置');break;
 case 'focus':focusMove(+k);break;
 case 'first':if(plan.length)focusMove(plan[0].i);break;
 case 'confirm':if(plan.length)put(plan[0].i,plan[0].k,plan[0].medalSlot);break;
 case 'ban':if(plan.length){const m=plan[0];update(()=>s.ban.push(m.k+'@'+m.i));toast('本轮已排除 '+N(m.k)+' 放在 '+T.label(m.i));}break;
 case 'unban':update(()=>s.ban=[]);break;
 case 'round':confirmAction('进入下一轮','保留已确认房间、未用纹章和禁放格。清空手牌、保护标记及临时排除，随后按游戏结果校准。','进入校准',()=>{editing=true;brush='clear';update(()=>{s.round++;s.redraw=false;s.hand=[];delete s.handNos;delete s.swordNos;s.sacrifices=0;s.rewardPhase=false;s.sacReview=false;s.ban=[];s.used=[];for(const c of s.board)if(c)c.lock=false;});});break;
 }
}
$('import').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>150000)throw Error();const load=validate(JSON.parse(await file.text()));
 confirmAction('导入 '+routeTitle(load.goal)+' · 第 '+load.round+' 轮','将替换当前盘面与手牌，可撤销。','确认导入',()=>{storageWarn=false;editing=false;update(()=>s=load);});}
 catch{toast('格式不正确，原存档未修改。');}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 $('tip').style.display='none';
 if(b.dataset.a)action(b.dataset.a);else if(b.dataset.cell!=null)cell(+b.dataset.cell);
});
$('board').addEventListener('contextmenu',e=>{
 const el=e.target.closest('[data-cell]');if(!el)return;e.preventDefault();
 if(editing)adjust(+el.dataset.cell,'clear');else cell(+el.dataset.cell);
});
document.addEventListener('keydown',e=>{
 if($('dialog').open||$('reader').open)return;
 if(e.key==='Escape'){if(sel>=0){sel=-1;paint();}else if(editing)action('edit');}
 if(e.ctrlKey&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();stepBack(e.key.toLowerCase()==='z'&&!e.shiftKey);}
});
document.addEventListener('pointermove',e=>{
 const t=$('tip'),b=e.target.closest('[data-tip]');
 if(!b||$('dialog').open||e.pointerType==='touch'){t.style.display='none';return;}
 t.textContent=b.dataset.tip;t.style.display='block';
 t.style.left=Math.max(6,Math.min(innerWidth-t.offsetWidth-10,e.clientX+14))+'px';t.style.top=(e.clientY+t.offsetHeight+27>innerHeight?e.clientY-t.offsetHeight-12:e.clientY+17)+'px';
});
document.documentElement.addEventListener('mouseleave',()=>$('tip').style.display='none');
const deployResize=new ResizeObserver(drawDeployArrow);
for(const el of [$('board'),$('deployCue'),$('deployArrow').parentNode])deployResize.observe(el);
geometry();refresh();
if(storageWarn)toast('无法读取本地记录，请检查或导入存档。');
