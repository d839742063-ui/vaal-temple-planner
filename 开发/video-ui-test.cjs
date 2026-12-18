'use strict';
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(__dirname);
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
  const click=sel=>p.locator(sel).first().click(),a=cmd=>click('[data-a="'+cmd+'"]');
  const wait=()=>p.waitForFunction(()=>!computing);
  const url=require('node:url').pathToFileURL(path.resolve('../瓦尔神庙助手.html')).href;
  await p.goto(url);await wait();
  await p.evaluate(()=>update(()=>{s.hand=['R15','smith','golem'];s.board[14]={t:'arch'};}));await wait();
  const start=await p.evaluate(()=>structuredClone(s));
  await a('guide');
  let n=0;
  for(const g of ['forge','hydra','queen','split','snake']){
   await click('[data-guide-goal="'+g+'"]');
   const count=await p.locator('#rgSteps button').count();
   for(let j=0;j<count;j++){
     await click('[data-guide-step="'+j+'"]');n++;
     const q=await p.evaluate(()=>({cells:document.querySelectorAll('.rgTile').length,voice:document.querySelector('.rgVoice span').textContent,
      refs:[...document.querySelectorAll('#rgDetail a')].map(a=>a.href)}));
     assert.equal(q.cells,81);assert(q.voice.length>8);assert.equal(q.refs.length,2);
     const second=g==='hydra'||g==='queen'&&j>=5;
     for(const ref of q.refs)assert.match(ref,second?/BV1cgJW6pENL\/.+t=\d+$/:/BV1fACeznELt\/.+t=\d+$/);
     if(g==='hydra'&&j===6){await p.mouse.move(0,0);await p.screenshot({path:'核验/九头蛇-图解.png'});}
   }
  }
  assert.equal(n,33);
  await click('[data-guide-step="5"]');
  assert.match(await p.innerText('#rgDetail'),/F9/);
  await p.mouse.move(1,1);
  for(const [width,height] of [[1440,900],[1280,720],[390,830]]){
   await p.setViewportSize({width,height});
   await p.evaluate(()=>$('dialog').scrollTop=0);
   const dims=await p.evaluate(()=>{const d=$('dialog');return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight];});
   console.log(width,dims);assert(dims[0]<2);
   await p.screenshot({path:'核验/视频图解-'+width+'.png'});
  }
  await p.setViewportSize({width:1366,height:768});
  await click('[data-guide-goal="split"]');await click('#rgUse');await wait();
  const split=await p.evaluate(()=>structuredClone(s));assert.equal(split.goal,'split');
  assert.deepEqual(split.board,start.board);assert.deepEqual(split.hand,start.hand);
  await p.reload();await wait();assert.equal(await p.evaluate(()=>s.goal),'split');
  await a('goal/hydra');await a('demo');await wait();
  assert.equal(await p.locator('#buildGuide .hydraBuffers em').count(),6);
  assert.match(await p.innerText('#buildGuide'),/10\/10/);
  const exposed=await p.locator('#buildGuide .hydraBuffers em.low').allTextContents();
  assert(!exposed.some(t=>t.endsWith(' 0')));
  const targets=await p.evaluate(()=>M.advise(s,plan).rows.map(r=>r.i));
  assert.equal(targets[1],68);assert([75,66,57,77,59].includes(targets[0]));
  await p.mouse.move(0,0);await p.screenshot({path:'核验/九头蛇-落牌.png',fullPage:true});await a('demo');await wait();
  const fixture=async time=>{
   await p.evaluate(t=>update(()=>{
    s=empty('snake');const c=T.routeGuide('snake').find(o=>o.time===t).cells;
    for(const [i,k] of Object.entries(c))s.board[i]={t:k};
    s.sacrifices=1;s.hand=['mage','alch'];
   }),time);await wait();
  };
  await fixture(478);assert.deepEqual(await p.evaluate(()=>plan.map(o=>o.i)),[5]);
  await p.screenshot({path:'核验/视频搭法-合环.png'});await a('confirm');await wait();
  assert.equal(await p.evaluate(()=>M.advise(s).sac.i),77);assert.equal(await p.locator('.step').count(),0);
  await a('sacrifice');await click('#apply');await wait();
  assert.deepEqual(await p.evaluate(()=>[s.sacrifices,s.board[77],s.board[80].lv,view.loops,plan[0].i]),[0,null,2,0,69]);
  await a('undo');await wait();assert.equal(await p.evaluate(()=>s.board[77].t),'R15');
  await p.setInputFiles('#shot','样本/github/medalhoes.png');
  await p.waitForFunction(()=>document.querySelector('#rApply')&&!document.querySelector('#rPlan').textContent.includes('试算中'));
  for(const g of ['forge','hydra','queen','split','snake']){
    await p.selectOption('#rGoal',g);
    await p.waitForFunction(()=>document.querySelector('#routeList .routeInfo'));
    assert.match(await p.innerText('#routeList .routeInfo'),g==='forge'?/核心供电/:g==='hydra'?/铁匠/:g==='snake'?/左链|外圈/:/秘藏/);
  }
  await p.selectOption('#rGoal','split');await click('#rApply');await wait();
  assert.equal(await p.evaluate(()=>s.goal),'split');assert.deepEqual(errors,[]);
  console.log('PASS 33 illustrated and narrated stages, goal switching and persistence, red sword and inner chain, screenshot preview and sync');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
