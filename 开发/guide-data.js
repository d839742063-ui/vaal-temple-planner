'use strict';
// Diagram snapshots use the same tile IDs as the planner. Temporary roads,
// reservations and cuts are illustrations only, never moves or inventory.
function makeRouteGuide(goal,templates){
 const model=templates[goal],stages=[];
 const index=p=>p.charCodeAt(0)-65+9*(Number(p[1])-1);
 const ids=list=>list.split(' ').map(index);
 const paint=(cells,indices,k)=>Object.fromEntries(indices.map(i=>[i,k||cells[i]]));
 const at=(list,k)=>paint(model,ids(list),k);
 const select=fn=>paint(model,Object.keys(model).map(Number).filter(i=>fn(i%9,1+Math.floor(i/9),model[i])));
 const add=(time,title,body,cells,focus,otherVideo)=>{
  const [voiceTime,voice]=otherVideo||spoken[time];
  stages.push({time,title,body,cells,focus:typeof focus==='string'?ids(focus):Object.keys(focus).map(Number),
   bvid:otherVideo?'BV1cgJW6pENL':'BV1fACeznELt',voiceTime,voice});
 };
 // Audio notes are paraphrases, separate from simulated moves.
 const spoken={
  115:[32,'先打筑师，拿到皇家谒见厅后放进庙里。下次进庙，作者打完约半数房间再开谒见厅，最后挑战女王。以实际解锁提示为准。'],
  120:[119,'两边先存筑师给的秘藏。作者会把升阶机会留给想拿的通货奖励。'],
  129:[128,'奖励不用一次全接。遇到想拿的通货或传奇房，再单独开路去拿。'],
  139:[138,'留出上方空间，方便筑师和钥匙房刷新。'],
  149:[148,'向两边拉出的支路用来分担瓦解，不能保证主路一定保住。'],
  158:[159,'作者把相邻的奖励拆成小组，希望拿掉边上的奖励时，其他组还能留下。'],
  182:[32,'女王门前通了也要先完成皇家谒见厅。作者会先打一部分房间再过去。'],
  188:[186,'分组摆法同样要给筑师留出刷新位置。'],
  198:[189,'上方支路作缓冲，两侧其余空位继续存放秘藏。'],
  204:[46,'作者选择铁匠，因为拿完铁匠奖励后房间还能保留。用其他奖励房的装置前，要先看是否会瓦解。'],
  214:[214,'发电机可摆在主路任一侧，关键是保住和它相连的供电通路。'],
  219:[219,'从铁匠接魔像，再补一间铁匠。外侧再接仓库和护卫间。'],
  253:[257,'多余通路也能分担瓦解。作者在画面里把口误更正为四五间，实际每轮数量会变。'],
  309:[317,'作者重视四阶铁匠的额外首领奖励。保护纹章优先保发电机和供电线，他习惯留一枚备用。'],
  335:[342,'两头同时建，比单头一路绕更快。两端接上后要拆开一处，恢复单链。'],
  374:[373,'左侧从石像起步。石像指魔像工坊，别把它认成铁匠。'],
  378:[386,'临时支路用来接上重复房间。等能献祭时再拆，未确认可拆就不要强行合环。'],
  478:[479,'另一头用一张通路接奇术师。视频借内侧炼金和奇术过渡，重复房不亮时不能硬接。'],
  518:[518,'两端要先接上，才能考虑断开入口旁的临时路。'],
  527:[527,'作者拆的是入口右边的接点，不要先拆再赌下一张牌。'],
  543:[543,'从原来右边的起点往内走，沿一条线续接，别跟外圈接成第二个环。'],
  556:[578,'缓冲区可混搭能接上的房间。有富余的升阶纹章，再考虑缓冲区的腐化或奇术奖励。'],
  610:[605,'最后检查支路没有绕回主链。作者指的筑师位置是图示 G4，实际刷新位置要看本轮盘面。']
 };
 const spine=select(x=>x===4);
 if(goal==='queen'||goal==='split'){
  const rewards=select((x,r,k)=>k==='prize');
  const reserve=at('D1 D2 D3 F1 F2 F3','reserve');
  const elbows=at('D1 F1','R15');
  const gate='D1 到 F3 的 3×3 区域只铺 E 列，两侧留给筑师和钥匙房。等本轮能同时接通钥匙房与 E1 再接钥匙，进庙先完成皇家谒见厅。';
  const extend='女王和钥匙房都接通后，若 D1、F1 仍空着，可从 E1 向两侧延伸短支路，分担主路的瓦解风险。';
  const prizes='奖励格只标示推荐位置，按实际出现的秘藏选择。';
  if(goal==='queen'){
   const branch=at('D6','R15');
   add(115,'先铺女王主路','从 E9 入口沿 E 列向 E1 铺通路。遇到筑师先接通，击败后再看秘藏牌和钥匙房的位置。',spine,spine);
   add(120,'两侧集中放奖励','先看 A、I 两整列，再看 C5～C7、G5～G7。'+prizes,{...spine,...rewards},rewards);
   add(129,'用短支路取奖励','例如 C6 有想拿的奖励，就从 E6 补 D6 接过去。按实际位置和通路朝向选择，没目标时先留空。',{...model,...branch},'E6 D6 C6');
   add(139,'留出门前九宫格',gate,{...model,...branch,...reserve},reserve);
   add(149,'接通后再延伸',extend,{...model,...branch,...reserve,...elbows},elbows);
   // Milkybk's second example is a separate run. G3 is illustrative.
   const outer=select((x,r,k)=>(x===0||x===8)&&k==='prize');
   const access={...spine,...outer,...at('C6','prize'),...at('D6 F3','R15'),...at('G3','arch')};
   add(614,'外侧存低优先秘藏','外围 A、I 列共 18 格。按候选位置存次要秘藏，缩小剩余空间，让筑师和谒见厅有机会靠近中路。',{...spine,...outer},outer,
    [614,'Milkybk 把外侧留给低优先级奖励，方便把想拿的秘藏放得离中路更近。']);
   add(645,'内侧用一格接入','高价值秘藏放在 C、G 列，从 E 列只补一格。示例用 D6 取 C6 的奖励，用 F3 接 G3 的筑师。',access,'C6 D6 E6 E3 F3 G3',
    [645,'G3 是演示中的筑师位置。实战先看筑师在哪一格，再决定从主路哪一侧接。']);
   add(670,'从筑师到女王','先打筑师，按实际候选位置放皇家谒见厅。接通后先完成谒见厅，再从 E1 进女王房。图中 D2 仅作钥匙房示例。',
    {...access,...at('D2','key')},'G3 F3 E3 E2 D2 E1',
    [670,'作者按隔轮挑战安排节奏。先确认神庙区域达到 75 级，再看游戏解锁提示和实际来牌。']);
  }else{
   add(158,'把奖励分组隔开','A、I 两列隔行放奖励。第 5、7、9 行还能向内补 B、H 列，分成小组，减少一次瓦解波及多组的风险。'+prizes,{...at('E9'),...rewards},rewards);
   add(182,'沿中轴向女王推进','从 E9 向 E1 铺路。要拿某组奖励时，从中轴给这一组单独接路，尽量保留组与组之间的空位。',{...model},spine);
   add(188,'等筑师和钥匙房',gate,{...model,...reserve},reserve);
   add(198,'两侧补缓冲',extend,{...model,...reserve,...elbows},elbows);
  }
 }else if(goal==='forge'){
  const generator=at('F8 G8 H8');
  const wings=select((x,r)=>x!==4&&!Object.hasOwn(generator,(r-1)*9+x));
  const roads=at('B2 C2 D2 F2 G2 H2 B3 C3 D3 F3 G3 H3 B4 C4 D4 F4 G4 H4','R15');
  const buffers=at('A2 A3 A4 I2 I3 I4','buffer');
  const upper={...roads,...buffers};
  const full={...upper,...model};
  add(204,'先铺供电主路','从 E9 沿中轴向 E3 铺通路。经过 E8 时留意侧面出口，发电机要接在能供电的通路上。',spine,spine);
  add(214,'安放发电机','示例在 F8 放发电机，外侧 G8 接奇术师，H8 接炼金实验室。若另一侧更适合供电，整套左右对调。',{...spine,...generator},generator);
  add(219,'两翼排铁匠和魔像','从路边向外排铁匠、魔像、铁匠，末端接仓库。用护卫间等补侧翼，别挤占供电和主路位置。',{...model},wings);
  add(253,'上方铺路挡刀','多余的通路向 B2～H4 的两翼展开，再在外侧接能放的杂房，分担瓦解风险。朝向不合就留空。',full,upper);
  add(309,'保护五个供电铁匠','先保发电机和供电主路，再看金框里的五间铁匠。确认已供电并升到 Ⅲ 阶后，解锁 Ⅳ 阶且有升阶纹章时再升级。',{...full},'D7 D8 D9 F7 F9');
 }else if(goal==='hydra'){
  const power=at('F8 G8 H8');
  const near=at('D9 D8 D7 F9 F7');
  const ends=at('A9 B7 C5 I9 H6');
  const core=select((x,r,k)=>!ids('A8 A7 B6 A6').includes((r-1)*9+x));
  const choices=at('C4 I6','buffer');
  const long=at('C4 C3 C2','buffer');
  add(350,'五条铁匠链和一条电源链','E9 到 E5 铺中路。五条支线各按铁匠、魔像、铁匠、仓库向外接。预留 F8 发电机，后面接 G8 献祭、H8 腐化。',core,{...near,...power},
   [350,'九头蛇把铁匠分在五条支线上，另留一条供电。金框标出五个起点和电源链。']);
  add(370,'五间铁匠优先冲四阶','十间铁匠中，先检查靠中路的五间是否有魔像和供电。只有已到 Ⅲ 阶、解锁 Ⅳ 阶并有升阶纹章，才考虑继续升。',core,near,
   [374,'作者看重高阶首领的额外注能。这里参考的是 0.5 版布局，实际奖励请看当前房间说明。']);
  add(480,'分开五条链的末端','保留每条链自己的末端。从五个仓库向外接缓冲房，避免把相邻支路连成环。图中前两条链各多接两格。',{...model},ends,
   [483,'作者依靠各条支线分担瓦解，尽量少用保护纹章。哪一条会受损仍有随机性。']);
  add(515,'按已有房间续接','金框是两处可尝试延伸的空位。仓库后可以试接炼金或护卫。实际落点要看游戏亮格，别把两条线接到一起。',{...model,...choices},choices,
   [515,'如果末端已是炼金实验室，可以试仓库或奇术师。末端是护卫间时，可试密探，先核对转化后的连线。']);
  add(543,'使用装置前看邻格','H8 腐化紧邻 H7、H9 的铁匠。动用装置前检查瓦解预览，若原位置变成通路会把支线串起来，就先留着。',{...model},'G8 H8 H7 H9',
   [543,'装置用过后，原房间可能变成通路。核心房旁出现新连接容易成环，使用后要重新核对盘面。']);
  add(561,'长支线多接杂房','把有伸展空间的长支线当缓冲。图示从 C5 往上留出三格，按手里能接的牌逐格放，避免转向其他支线。',{...model,...long},long,
   [561,'长支线的末端不必固定房型。能接上、不会形成回路的闲牌，都可以考虑。']);
  add(590,'比较各支线的缓冲','从每条支线的外侧铁匠往末端数。示例中 B9 后有 A9、A8、A7 三格，H9 后只有 I9 一格，有合适的牌时先补右边。',{...model},'A9 A8 A7 I9',
   [590,'同样遭遇瓦解，只有一间缓冲的支线更容易伤到铁匠。每轮按还在盘上的房间重新数。']);
 }else if(goal==='snake'){
  const start=at('E9 D9 F9');
  const corner={...start,...at('C9 B9 A9')};
  const bridge=at('E8 E7 D7 C7 B7 B8','R15');
  const outer=select((x,r)=>x===0||x===8||r===1||r===9);
  const open={...outer};
  delete open[index('F1')];
  const inner=select((x,r)=>x>0&&x<8&&r>1&&r<9);
  const chain={...model};
  delete chain[index('F9')];
  const buffers=at('E8 E7 E6 E5 E4 C4 D4 F4 C5 D5 F5 C6 D6 F6','buffer');
  add(335,'从入口分两路','左边 D9 起魔像，右边 F9 起通路。两边按来牌并行推进，先留出中间的缓冲区，不急着合环。',start,'D9 F9');
  add(374,'左侧交替接铁匠和魔像','从 D9 往左，依次接 C9 铁匠、B9 魔像、A9 铁匠，再沿 A 列交替向上。B9 不亮时先停，下一段是有条件的接法。',corner,'D9 C9 B9 A9');
  add(378,'临时接路后拆 B8','只有已有红剑、献祭室还能升阶且游戏允许时，才从 E8 经 E7、D7、C7、B7 铺到 B8 接 B9。预览确认只拆 B8、其余仍连通才献祭。没有拆牌就别合环。',
   {...corner,...bridge,...at('B8','cut')},bridge);
  add(478,'右侧交替接奇术和腐化','F9 外接 G9 奇术、H9 腐化、I9 献祭，沿 I 列向上交替接奇术、腐化。左侧从 A1 经仓库、炼金、奇术接到 E1 腐化。先留空 F1。图中省略临时支路。',open,'B1 C1 D1 E1 G1 H1 I1 I2 I3 I4 I5 I6 I7 I8 I9 H9 G9 F9');
  add(518,'核对拆牌再补 F1','图示省略临时接点。先备好红剑，确认献祭室可升阶、F1 奇术师亮格、能单拆 F9，再接通外圈。任一条件不满足就保留缺口，继续分两路搭。',outer,'E1 F1 G1');
  add(527,'合环后拆 F9','红剑选 F9 通路。预览必须只移除这一格，确保其余房间仍能从 E9 到达。若有断路或保护冲突就停止。实际拆除后重新截图。',{...outer,...at('F9','cut')},'F9');
  add(543,'从 G9 折进内圈','确认 F9 已拆，再由 G9 往里接 G8 炼金、G7 仓库、H7 护卫和 H6 密探，沿内圈继续单链。F2、B2 若指挥官不亮，助手会尝试仓库。',chain,inner);
  add(556,'中间用杂房挡刀','中部用能接上的闲牌作缓冲，标记的是候选区域。每放一间都检查连线，别填回 F9，也别让支路把长链接成环。',{...chain,...buffers},buffers);
  add(610,'核对筑师和回路','G4 为视频示范的筑师位。不要把它当作固定刷新格。补房前查看连线，避免从内圈重新接到主链。',{...chain,...at('G4','arch')},'G4 H4');
 }
 return stages;
}
if(typeof module!=='undefined')module.exports=makeRouteGuide;
