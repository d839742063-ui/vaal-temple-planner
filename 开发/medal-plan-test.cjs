'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(__dirname);
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);
  const click=sel=>p.locator(sel).first().click(),a=cmd=>click('[data-a="'+cmd+'"]');
  const wait=()=>p.waitForFunction(()=>!computing);
  const read=()=>p.evaluate(()=>structuredClone({s,plan,ops:M.advise(s,plan)}));
  const load=async f=>{await p.setInputFiles('#shot','样本/github/'+f+'.png');await p.waitForFunction(()=>document.querySelector('#rApply')&&!document.querySelector('#rPlan').textContent.includes('试算中'));};
  await p.goto(require('node:url').pathToFileURL(path.resolve('../瓦尔神庙助手.html')).href);
  assert.deepEqual(await p.evaluate(()=>{
    const s=empty('snake');s.medals=[{slot:0,id:'juatalotli'}];
    for(const [i,t] of Object.entries({75:'golem',74:'smith',67:'R15',58:'R15',49:'guard',40:'spy'}))s.board[i]={t};
    const first=M.advise(s).rows[0].i;
    s.board[75]=s.board[74]=null;s.board[77]={t:'R15'};
    return [first,M.advise(s).rows[0].i??null];
  }),[74,null],'Protect the exposed C9, not the disposable centre or the future F9 cut');
  const checks=await p.evaluate(()=>{
    const base=empty(),old=structuredClone(base);delete old.medals;delete old.sacrifices;
    const medal=(slot,id,room='')=>({id,room,slot,review:false});
    const q=empty();q.board[75]={t:'power'};q.board[77]={t:'smith'};q.board[67]={t:'R15'};
    q.medals=[medal(0,'quipolatl'),medal(1,'juatalotli'),medal(2,'juatalotli'),medal(3,'quipolatl')];
    const items=M.advise(q).rows.filter(r=>r.i!=null);
    const used=new Set(items.map(r=>r.i));q.board[77].plus=true;q.board[75].lock=true;
    const closed=M.advise(q).rows.every(r=>r.i!==75&&r.i!==77);
    q.medals=[medal(0,'uromoti','smith'),medal(1,'uromoti','smith')];q.hand=['smith','R15'];
    const result=T.solve(q).steps,idx=handSteps(result,q.hand).filter(m=>m.k==='smith');
    const pending=structuredClone(q);pending.medals.forEach(m=>m.review=true);
    const hidden=T.solve(pending).steps.every(m=>m.medalSlot==null);
    const x=empty();x.sacrifices=1;x.board[75]={t:'sac'};x.board[77]={t:'spy'};
    const i=M.advise(x).sac.i;
    x.board[77].lock=true;const safe=M.advise(x).sac.i==null;
    x.board[77].lock=false;x.board[78]={t:'guard'};const linked=M.advise(x).sac.i!==77;
    x.board[75].lv=3;const cap=M.advise(x).sac.i==null;
    const dup=!T.legal(T.build(x.board),67,'sac');
    const risk=empty();risk.board[75]={t:'sac'};risk.board[77]={t:'spy'};risk.sacrifices=1;risk.sacReview=true;
    const gift=empty();gift.medals=[medal(0,'uromoti','power')];
    const grant=T.solve(gift).steps[0];
    return [validate(old).medals.length===0,items.length>=2&&used.size===items.length,closed,hidden,
      idx[0]?.handIndex===0&&new Set(idx.slice(1).map(m=>m.medalSlot)).size===idx.length-1,
      i===77,safe,linked,cap,dup,M.advise(risk).sac.i==null,grant?.medalSlot===0];
  });
  assert(checks.every(Boolean),checks.map((r,i)=>r?'':i).join(' '));
  await load('medalhoes');
  assert.match(await p.innerText('#medalTab'),/5/);
  assert.match(await p.innerText('#routeList'),/纹章 1.*送房/);
  await click('.fromMedal');assert.match(await p.innerText('#rPlan'),/送房/);
  await click('#medalTab');assert.equal(await p.locator('[data-crop]').count(),5);
  await click('#rApply');await wait();
  const expected=(await read()).s.medals;assert.equal(expected.length,5);
  let q=await read();
  assert.equal(q.plan[0].k,'smith');assert.equal(q.plan[0].medalSlot,undefined);
  for(let n=0;n<6&&q.plan[0]?.medalSlot==null;n++){
   await a('confirm');await wait();q=await read();assert.deepEqual(q.s.medals,expected);
  }
  assert.equal(q.plan[0].medalSlot,0);await a('confirm');await wait();
  const r=await read();assert.deepEqual(r.s.hand,q.s.hand);assert.equal(r.s.medals.length,4);
  await a('undo');await wait();assert.deepEqual((await read()).s.medals,expected);
  await p.reload();await wait();assert.deepEqual((await read()).s.medals,expected);
  await load('novo-1.0');await click('#medalTab');assert.match(await p.innerText('#medalPane'),/上次记录/);
  await click('[data-r="mClear"]');await click('#rApply');await wait();assert.equal((await read()).s.medals.length,0);
  await load('restritas');assert.equal(await p.locator('.routeMove').count(),0);
  await click('[data-r="close"]');await load('sacrificio');assert.match(await p.innerText('#routePane'),/献祭间/);
  await click('#rApply');await wait();assert.equal((await read()).s.sacrifices,1);
  await p.evaluate(()=>update(()=>{s=empty();s.board[75]={t:'sac'};s.board[77]={t:'spy'};s.sacrifices=1;}));
  await a('sacrifice');await click('#apply');
  const after=await read();assert.equal(after.s.board[75].lv,2);assert.equal(after.s.board[77],null);assert(!after.s.sacrifices);
  await a('undo');assert.equal((await read()).s.sacrifices,1);
  await p.evaluate(()=>update(()=>{s=empty();s.board[77]={t:'smith'};s.board[75]={t:'power'};}));
  await a('medals');await p.selectOption('[data-medal="0"]','quipolatl');await p.selectOption('[data-medal="1"]','juatalotli');await click('#mSave');
  await a('useMedal/0');await click('#apply');assert((await read()).s.board[77].plus);
  await a('useMedal/1');await click('#apply');assert((await read()).s.board[75].lock);
  await a('medals');await p.selectOption('[data-medal="3"]','uromoti');await p.selectOption('[data-room="3"]','power');await click('#mSave');await wait();
  assert.equal((await read()).s.medals[0].room,'power');
  assert.deepEqual(errors,[]);console.log('PASS medallion routes, manual correction, duplicate handling, reload, hidden tray, sacrifice safety, confirmation and undo');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
