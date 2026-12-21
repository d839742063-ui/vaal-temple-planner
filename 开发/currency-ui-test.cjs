'use strict';
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(__dirname);
// Use a fixed detector result for rare full-ring and B8 layouts. All planning,
// screenshot selection, rendering, persistence and confirmation use the app.
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(9000);
  const wait=()=>p.waitForFunction(()=>!computing);
  const waitScan=()=>p.waitForFunction(()=>$('rApply')&&document.querySelector('#routeList .routeInfo')&&!$('rPlan').textContent.includes('试算中'));
  const click=async sel=>{await p.locator(sel).first().click();await wait();};
  const act=k=>click('[data-a="'+k+'"]');
  const state=()=>p.evaluate(()=>structuredClone([s,plan,view.loops]));
  await p.addInitScript(()=>{
   const NativeWorker=window.Worker;
   window.Worker=class extends NativeWorker{
    postMessage(data,...rest){
     if(!data.refs)return super.postMessage(data,...rest);
     const {layout,hand,review}=window.testScan;
     const g={x:680,y:360,dx:43,dy:35,n:hand.length};
     const board=T.ids.map(i=>({x:g.x+(T.x(i)-T.y(i))*g.dx,y:g.y+(T.x(i)+T.y(i)-8)*g.dy,
      dx:g.dx,dy:g.dy,k:layout[i]||'',review:i===review,lv:1}));
     const slots=hand.map((k,j)=>({k,x:140,y:194+j*87,dx:g.dx,dy:g.dy}));
     setTimeout(()=>this.dispatchEvent(new MessageEvent('message',{data:{g,board,hand:slots,boardOK:true,handOK:true}})),0);
    }
   };
  });
  await p.goto(require('node:url').pathToFileURL(path.resolve('../瓦尔神庙助手.html')).href);
  const file=await p.screenshot();
  const load=async(mode,hand,review)=>{
   await p.evaluate(({mode,hand,review})=>{
     const at=label=>T.ids.find(i=>T.label(i)===label);
     const layout={...T.routeGuide('snake').find(q=>q.time===478).cells};
     if(mode==='closed')layout[at('F1')]='mage';
     if(mode==='corner'){
      for(const i of Object.keys(layout))delete layout[i];
      for(const name of 'E9 F9 G9 H9 I9 D9 C9 B9 E8 E7 D7 C7 B7 B8'.split(' ')){
       const i=at(name);layout[i]=T.templates.snake[i]||'R15';
      }
     }
     window.testScan={layout,hand,review:at(review)};
   },{mode,hand,review});
   await p.setInputFiles('#shot',{name:'layout.png',mimeType:'image/png',buffer:file});
   await waitScan();
  };
  const chooseSnake=async()=>{await p.click('#rGoal [data-family="snake"]');await waitScan();};
  const before=await state();
  await load('open',['mage','action','alch']);await chooseSnake();
  assert.match(await p.innerText('#rPlan'),/F1/);
  assert.equal(await p.locator('#rPlan.rSword').count(),0,'cut only after the merge');
  await load('closed',['alch','action']);
  assert.equal(await p.innerText('#rRoutes'),'通货蛇庙','taking another picture must keep the current preview route');
  assert.match(await p.innerText('#rPlan.rSword'),/第 2 张.*红剑[\s\S]*拆 F9[\s\S]*升 I9/);
  assert.match(await p.innerText('#routeList'),/还剩 1 张普通牌/);
  assert.doesNotMatch(await p.innerText('#rPlan'),/无法|找不到|未读到普通/);
  assert.ok(await p.evaluate(()=>{
   const ctx=$('rView').getContext('2d'),{data}=ctx.getImageData(230,290,170,200);
   for(let n=0;n<data.length;n+=4)if(data[n]===255&&data[n+1]===147&&data[n+2]===129)return true;
   return false;
  }),'missing red line from original sword to the cut');
  await click('#reader [data-r="close"]');
  assert.deepEqual(await state(),before,'preview-only mode must not write to the save');

  await load('open',['mage','action','alch']);await chooseSnake();await click('#rApply');
  assert.deepEqual(await p.evaluate(()=>[s.goal,s.handNos,s.swordNos,plan.map(m=>m.i)]),['snake',[1,3],[2],[5]]);
  assert.equal(await p.locator('[data-a="sacrifice"]').count(),0);
  await act('confirm');await p.reload();await wait();
  const merged=await state();
  assert.deepEqual([merged[0].handNos,merged[0].swordNos,merged[1],merged[2]],[[3],[2],[],1]);
  assert.match(await p.innerText('#deployCue.redSword'),/第 2 张[\s\S]*拆 F9[\s\S]*升 I9/);
  assert.match(await p.innerText('.cutPanel'),/还剩 1 张普通牌/);
  assert.doesNotMatch(await p.innerText('#result'),/已放完|建议留空|暂无可用/);
  assert.equal(await p.locator('.cell.cutTarget.next').getAttribute('data-cell'),'77');
  assert.equal(await p.locator('.cell.raiseTarget').getAttribute('data-cell'),'80');
  assert.equal(await p.locator('[data-a="confirm"]').count(),0);
  for(const width of [1366,820,390]){
   await p.setViewportSize({width,height:768});
   for(let j=0;j<2;j++){
    await act('layout');
    assert.ok(await p.locator('#deployArrow').isVisible());
    assert.ok(await p.evaluate(()=>{
     const line=$('moveLine'),target=document.querySelector('.cutTarget').getBoundingClientRect();
     const end=line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM());
     return Math.hypot(end.x-target.x-target.width/2,end.y-target.y-target.height/2)<target.width*.8+4;
    }));
   }
  }
  await p.setViewportSize({width:1366,height:768});
  await click('.cell.cutTarget');assert.match(await p.innerText('#dialog'),/F9[\s\S]*I9/);await click('#dialog [data-a="close"]');
  assert.deepEqual(await state(),merged,'cancel must leave both the sword and the chamber intact');
  await act('sacrifice');await click('#apply');
  assert.deepEqual(await p.evaluate(()=>[s.board[77],s.board[80].lv,s.sacrifices,view.loops,s.handNos,plan[0].i]),[null,2,0,0,[3],69]);
  assert.match(await p.innerText('#deployCue'),/第 3 张[\s\S]*G8/);
  assert.equal(await p.locator('.cutTarget,.raiseTarget,.redSword').count(),0);
  await act('undo');assert.deepEqual(await state(),merged);await act('redo');
  await load('corner',['action']);assert.match(await p.innerText('#rPlan.rSword'),/拆 B8/);
  await click('#rApply');assert.match(await p.innerText('.cutPanel'),/先处理红剑/);
  assert.equal(await p.locator('.cell.cutTarget').getAttribute('data-cell'),'64');
  await load('corner',['action'],'B8');
  assert.equal(await p.locator('#rPlan.rSword').count(),0,'questionable scans must not suggest removal');
  await click('#rApply');assert.equal(await p.locator('.cutTarget,[data-a="sacrifice"]').count(),0);
  await load('open',['mage','mage','alch','alch','alch','alch','action']);
  assert.equal(await p.locator('.routeMove').count(),5);
  assert.match(await p.innerText('#rHelp'),/缓/);
  await click('#rApply');
  assert.ok(await p.locator('.cash-buffer .cashSign').count()>0);
  for(let n=0;n<5;n++)await act('confirm');
  assert.match(await p.innerText('#deployCue'),/第 7 张[\s\S]*拆 F9/);
  await act('sacrifice');await click('#apply');
  assert.match(await p.innerText('#deployCue'),/第 6 张[\s\S]*G8/);
  assert.ok(await p.locator('.cash-danger .cashSign').count()>0);
  await act('confirm');
  assert.deepEqual(await p.evaluate(()=>[s.hand.length,view.loops]),[0,0]);
  assert.deepEqual(errors,[]);console.log('PASS currency F9 route retention, F1 and B8 sword guidance, red pointer, cancel, reload, undo and resuming with remaining cards');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
