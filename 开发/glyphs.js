const names={
 smith:['青铜工坊','铁匠铺','#ffb679','铁匠'],golem:['魔像工坊','工坊 · 石像','#ebc98b','魔像'],power:['发电机','动力核心','#73e1dc','供电'],arm:['仓库','装备库 · 护甲','#aab8fc','仓库'],
 guard:['护卫间','驻军地 · 卫队','#8ec7ff','护卫'],cmd:['指挥官','指挥官密室','#d9b2ff','指挥'],spy:['密探','密探书房','#82dfab','密探'],alch:['炼金实验室','灵魂熔炉','#e5c174','炼金'],
 mage:['奇术师','奇术实验室','#af9cff','奇术'],corrupt:['腐化之室','猩红大厅','#ff8c87','腐化'],sac:['献祭室','牺牲祭坛','#e68eb3','献祭'],vault:['藏宝库','封印宝库','#efd681','宝库'],
 flesh:['合成血肉实验室','义体研究所','#88d9c6','合成'],doc:['血肉医师','外科病房','#f9a7a1','医师'],
 arch:['筑师殿堂','建筑师 · 位置唯一','#f29067','筑师'],key:['皇家谒见厅','钥匙房 · 位置唯一','#f2cb72','钥匙'],prize:['秘藏奖励房','按实际出现的位置标记','#e8cf97','奖励'],
 legion:['军团兵营','毒蛇亲卫','#81e5ac','军团'],asc:['升华守卫兵营','钢肤营区','#b7c2fd','升华'],
 clear:['擦除','移除已消失的房间','#ffae9a','擦除'],stop:['禁放','留空，不参与自动推荐','#efb39d','禁放'],level:['调阶 / 保护','点房间查看详情','#eece92','调阶']
};
const glyphs={
 smith:'M3 4l6-2 7 7-5 5-7-7z M14 12l8 8-2 2-8-8M16 4l4-2 2 4-4 2m-8 5-7 7 1 2 3-1 6-6',
 golem:'M7 4l5-2 5 2 4 6-2 9-7 3-7-3-2-9z M7 4l5 5 5-5M3 10l6 1 3 6 3-6 6-1M7 14l1 3m9-3-1 3M12 17v5',
 power:'M12 2a10 10 0 0 1 8 16M12 22a10 10 0 0 1-8-16M14 2L5.5 14h6L10 22 19 10h-7z',
 arm:'M4 3l4-1q4 5 8 0l4 1 2 6-4 1-1 9-5 3-5-3-1-9-4-1z M7 8l5 4 5-4m-5 4v9M8 14l4 3 4-3',
 guard:'M3 6l9-4 9 4-2 10-7 6-7-6z M12 3v18M5 8l7 3 7-3',
 cmd:'M3 4l5 5 4-7 4 7 5-5-2 12H5z M6 20h12 M9 13h6',
 spy:'M2 12q10-14 20 0-10 14-20 0z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2M12 20v2',
 alch:'M8 2h8m-6 0v7L3 19l1 2h16l1-2-7-10V2M7 14q3-2 5 0t5 0M10 18h.1m4-2h.1',
 mage:'M12 1l3 8 7 3-7 3-3 8-3-8-7-3 7-3zM5 5l2 2m12-2-2 2M5 19l2-2m12 2-2-2',
 corrupt:'M12 2C11 6 4 10 4 15a8 7 0 0 0 16 0C20 10 14 6 12 2zM12 11l-3 5 3 3 3-3z',
 sac:'M3 11h18l-4 5H7zM9 16l-2 5h10l-2-5M12 2l-2 4 2 2 2-2zM4 5l2 2m14-2-2 2',
 vault:'M2 10l3-5h14l3 5v10H2zM2 11h8m4 0h8M7 5l-1 6v9m11-15 1 6v9M10 10h4v5h-4z',
 flesh:'M6 2c0 9 12 10 12 20M18 2c0 9-12 10-12 20M7 5h10M8 8h8M8 16h8M7 19h10',
 doc:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
 arch:'M12 2L2 9h20zM4 21h16M2 18h20M6 9v9m4-9v9m4-9v9m4-9v9',
 key:'M13 11a5.7 5.7 0 1 0-2-2L2 18v4h4v-3h3v-3h2l4-4m2-5h.1',
 prize:'M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8Q2 6 6 3q4-2 6 5t0 0Q15 0 18 3q3 4-6 5',
 clear:'M2 14L14 2l8 8-11 11H9zM7 9l8 8M9 21h13',stop:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M5 5l14 14',
 level:'M4 15l8-9 8 9M4 21l8-9 8 9',snake:'M3 20h14a4 4 0 0 0 0-8H7a4 4 0 0 1 0-8h12M16 1l4 3-4 3',
 undo:'M9 4l-6 6 6 6M4 10h11q6 0 6 6v3',redo:'M15 4l6 6-6 6M20 10H9q-6 0-6 6v3',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',edit:'M4 14L16 2l6 6-12 12-8 2zM13 5l6 6M4 14l6 6',
 close:'M5 5l14 14M19 5L5 19',ok:'M3 13l6 6L21 5',plus:'M5 12h14M12 5v14',chev:'M9 5l7 7-7 7',arr:'M3 12h18m-7-7 7 7-7 7',
 info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3h.1',
 save:'M2 5h8l3 3h9v12H2zM2 11h20',entry:'M2 20h20M5 20V8l7-5 7 5v12m-10 0v-8h6v8',
 focus:'M12 1v6m0 10v6M1 12h6m10 0h6M20 12a8 8 0 1 0-16 0 8 8 0 1 0 16 0',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',lock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
};
glyphs.asc=glyphs.guard;glyphs.legion=glyphs.guard;
const roadOrder=[15,5,10,3,6,12,9,7,14,13,11].map(m=>'R'+m);
const marks=k=>['↗','↘','↙','↖'].filter((a,j)=>Temple.mask(k)&(1<<j)).join('');
// Use the unfiltered visible list so skipped cards never shift the game card numbers.
function handSteps(steps,hand){
 const taken=new Set();
 return steps.map(step=>{
   if(step.medalSlot!=null)return {...step,handIndex:-1};
   const handIndex=hand.findIndex((k,i)=>k===step.k&&!taken.has(i));
   if(handIndex>=0)taken.add(handIndex);
   return {...step,handIndex};
 });
}
for(const k of roadOrder){const m=Temple.mask(k);names[k]=[m===15?'十字通路':(m===5||m===10)?'直通路':marks(k).length===3?'三岔通路':'转角通路',marks(k),'#78d6c5','通路'];}
function icon(k,sz=18,square=false){
 const p=Temple.road(k)?['M12 12V1','M12 12H23','M12 12V23','M12 12H1'].filter((a,j)=>Temple.mask(k)&(1<<j)).join(' '):glyphs[k];
 return '<svg aria-hidden="true" width="'+sz+'" height="'+sz+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="'+(Temple.road(k)?3:1.75)+'"><path d="'+p+'" '+(Temple.road(k)&&!square?'transform="rotate(45 12 12)"':'')+'/></svg>';
}
