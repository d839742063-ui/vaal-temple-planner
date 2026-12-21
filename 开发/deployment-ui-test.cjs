'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(__dirname);
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);
  const click=sel=>p.locator(sel).first().click(),a=k=>click('[data-a="'+k+'"]');
  const ready=()=>p.waitForFunction(()=>!computing);
  const capture=async file=>{
   await p.mouse.move(1,1);await p.waitForSelector('#toast.show',{state:'hidden'});
   await p.screenshot({path:'核验/deploy-'+file+'.png',fullPage:true});
  };
  const check=async n=>{
   await ready();
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const info=await p.evaluate(n=>{
    const active=document.querySelector('.cell.next'),cue=$('deployCue'),arrow=$('deployArrow');
    const placed=handSteps(plan,s.hand)[n],idx=placed.handIndex;
    const source=placed.medalSlot==null?'第 '+(s.handNos?.[idx]??(idx+1))+' 张':'纹章 '+(placed.medalSlot+1);
    const target=T.label(placed.i),path=$('moveLine');
    const point=dist=>path.getPointAtLength(dist).matrixTransform(path.getScreenCTM());
    const bounds=active.getBoundingClientRect(),box=cue.getBoundingClientRect();
    const first=point(0),last=point(path.getTotalLength());
    const x=Math.abs(last.x-bounds.x-bounds.width/2),y=Math.abs(last.y-bounds.y-bounds.height/2);
    const endpoint=(square?Math.max(x,y):x+y)-bounds.width/2;
    return {
     visible:!!arrow.getClientRects().length&&!!cue.getClientRects().length,
     noOverflow:document.documentElement.scrollWidth<=innerWidth+1,
     indexed:activeStep===n&&document.querySelectorAll('.step')[n].getAttribute('aria-pressed')==='true',
     target:active.dataset.cell===String(placed.i)&&active.innerText.includes(target),
     summary:cue.innerText.includes(source)&&cue.innerText.includes(N(placed.k))&&cue.innerText.includes(target),
     origin:placed.medalSlot==null?document.querySelector('.slot.suggested button')?.dataset.a==='sel/'+idx:
        !!document.querySelector('.mBar.giftFocus')&&!document.querySelector('.slot.suggested'),
     connects:Math.min(Math.abs(first.x-box.right),Math.abs(first.y-box.bottom))<1&&endpoint>1&&endpoint<6,
     canConfirm:!!document.querySelector('[data-a="confirm"]')===(n===0)
    };
   },n);
   for(const [key,value] of Object.entries(info))assert(value,'step '+n+' · '+key);
  };
  await p.goto(require('node:url').pathToFileURL(path.resolve('../瓦尔神庙助手.html')).href);
  await a('demo');await check(0);
  const steps=await p.evaluate(()=>plan.map(m=>m.i));
  for(const [n,i] of steps.entries()){await a('focus/'+i);await check(n);}
  await a('first');await check(0);
  await click('[data-cell="'+steps[2]+'"]');await check(2);
  for(const [width,height] of [[1920,1080],[1280,720],[1024,720],[820,800],[390,830]]){
   await p.setViewportSize({width,height});await check(2);
   await a('layout');await check(2);await a('layout');
  }
  await p.setViewportSize({width:1366,height:768});
  await a('sel/0');assert(!await p.isVisible('#deployArrow'));await a('cancel');await check(0);
  await a('edit');assert(!await p.isVisible('#deployCue'));await a('edit');await check(0);await a('demo');
  // Keep the IDs of duplicated cards distinct when the player manually picks the latter copy.
  await p.evaluate(()=>update(()=>{s=empty();s.hand=['smith','smith'];s.handNos=[2,5];}));
  await check(0);await a('sel/1');await click('.cell.lit');await click('#apply');await ready();
  assert.deepEqual(await p.evaluate(()=>s.handNos),[2]);await a('undo');await ready();
  await a('drop/0');await ready();assert.deepEqual(await p.evaluate(()=>s.handNos),[5]);
  await a('pick/golem');await ready();assert.equal(await p.evaluate(()=>s.handNos),undefined);
  // A special card in the first slot cannot shift the other screenshot numbers.
  const load=async file=>{
   await p.setInputFiles('#shot','样本/github/'+file+'.png');
   await p.waitForFunction(()=>$('rApply')&&!$('rPlan').textContent.includes('试算中'));
  };
  await load('novo-1.0');
  await click('#fixTab');await click('[data-r="pick/hand/0"]');await click('[data-r="set/action"]');
  await click('#rApply');await check(0);
  assert.deepEqual(await p.evaluate(()=>s.handNos),[2,3,4,5,6]);
  await p.reload();await check(0);
  await load('medalhoes');await click('#rApply');await check(0);
  const gift=await p.evaluate(()=>plan.findIndex(m=>m.medalSlot!=null));
  assert(gift>0);await p.locator('.step').nth(gift).click();await check(gift);await capture('gift');
  await a('first');await check(0);
  const nos=await p.evaluate(()=>s.handNos.filter((_,i)=>i!==handSteps(plan,s.hand)[0].handIndex));
  await a('confirm');await check(0);assert.deepEqual(await p.evaluate(()=>s.handNos),nos);
  await click('#goals [data-family="snake"]');await a('demo');await check(0);await capture('snake');
  await p.locator('.step').nth(1).click();await check(1);await capture('preview');
  assert.deepEqual(errors,[]);console.log('PASS deployment arrow, grid/diamond, viewport changes, source slots, preview, manual and automatic placement, screenshot numbering, medals');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
