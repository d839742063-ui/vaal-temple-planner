const {chromium}=require('playwright'), path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process'),{createInterface}=require('node:readline'),{once}=require('node:events');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
process.chdir(__dirname);
const tmp=fs.mkdtempSync(path.resolve('核验','probe-')),exe=path.join(tmp,'probe.exe'),config=path.join(tmp,'ScreenshotKey.txt');
const csc=path.join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe');
const clean=s=>String(s).replace(/[a-f0-9]{32}/g,'[redacted]');
let proc,browser,lines,exit;
const errs=[];
const {fileURLToPath}=require('node:url'), stable=path.join(tmp,'瓦尔神庙助手.html');
async function open(initial,viaSystem=false){
  proc=spawn(exe,[path.resolve('../瓦尔神庙助手.html'),path.resolve('样本/github/novo-1.0.png'),tmp,viaSystem?'system':'direct'],{windowsHide:true});
  exit=once(proc,'exit');proc.stderr.on('data',s=>console.error(clean(s)));
  lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
  const url=(await lines.next()).value;
  assert.ok(url?.startsWith('file:'));
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  p.setDefaultTimeout(7000);
  p.on('pageerror',e=>errs.push(clean(e.message)));
  p.on('console',msg=>{if(msg.type()==='error')console.log(clean(msg.text()));});
  p.on('request',req=>{if(!/^(file:|data:|blob:|http:\/\/127\.0\.0\.1:)/.test(req.url()))errs.push('external request');});
  const connection=p.waitForResponse(r=>r.url().endsWith('/events')&&r.status()===200);
  await p.goto(url,{waitUntil:'commit'});
  await connection;
  try{await p.waitForFunction(k=>document.querySelector('#captureKeyCap')?.textContent===k,initial);}
  catch(e){
    console.error('Expected shortcut',initial,'received',await p.locator('#captureKeyCap').textContent(),errs);
    throw e;
  }
  assert.equal(fileURLToPath(p.url()),stable);
  assert.match(new URL(p.url()).hash,/^#vt=\d+\.[0-9a-f]{32}$/);
  assert(!fs.readFileSync(stable,'utf8').includes(new URL(p.url()).hash.slice(-32)));
  if(viaSystem){
    assert(!new URL(url).hash);
    const file=fileURLToPath(url);
    assert.equal(path.dirname(file),tmp);
    assert.match(path.basename(file),/^open-[a-f0-9]{32}\.html$/);
    fs.unlinkSync(file);
    console.log('System HTML launch redirect, stable desktop URL and session connection OK');
  }
  assert.equal(await p.title(),'瓦尔神庙助手 1.7.0 · 流放之路 2 ['+new URL(p.url()).hash.slice(4).split('.')[0]+']');
  return p;
}
async function close(p){
  await p.close();
  let timer;
  try{
    const [code]=await Promise.race([exit,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('did not release host')),8400))]);
    assert.equal(code,0);proc=null;
  }finally{clearTimeout(timer);}
}
const send=s=>proc.stdin.write(s+'\n');
async function change(p,k,conflict=false){
  if(!await p.locator('#keySelect').isVisible())await p.click('#captureKey');
  await p.selectOption('#keySelect',k);
  await p.click('#keySave');
  if(conflict){
    await p.waitForFunction(()=>document.querySelector('#keyNotice')?.textContent.includes('占用'));
    return;
  }
  await p.waitForFunction(k=>!document.querySelector('dialog[open]')&&document.querySelector('#captureKeyCap').textContent===k,k==='Off'?'关闭':k);
  assert.equal(fs.readFileSync(config,'ascii'),k);
}
(async()=>{
 try{
  execFileSync(csc,['/nologo','/codepage:65001','/target:exe','/main:BridgeProbe','/reference:System.Drawing.dll','/reference:System.Windows.Forms.dll','/out:'+exe,
    ...['Launcher','Startup','BrowserLocator','LocalBridge','GameHotkey','UpdateClient','UpdateKey','UpdateWindow','BridgeProbe'].map(f=>path.resolve('桌面端',f+'.cs'))],{windowsHide:true,stdio:'inherit'});
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
  const p=await open('F9',true);
  await p.waitForTimeout(350);
  await p.screenshot({path:'核验/hotkey-main.png'});
  await p.click('#captureKey');
  const details=async (el,word)=>p.waitForFunction(([selector,w])=>document.querySelector(selector)?.textContent.includes(w),[el,word]);
  const waitImage=()=>p.waitForFunction(()=>!!document.querySelector('#rApply')&&!document.querySelector('#rPlan').innerText.includes('试算中'));
  const dismiss=async()=>{await p.locator('#reader [data-r="close"]').click();await p.waitForSelector('#rApply',{state:'detached'});};
  await details('#keyState','等待游戏');
  send('game');await details('#keyState','F9 已就绪');send('away');
  await details('#keyState','等待游戏');await details('#keyLast','注册 F9');
  await p.screenshot({path:'核验/hotkey-dialog.png'});
  const url=new URL(p.url()), [port,token]=url.hash.slice(4).split('.');
  const delay='http://127.0.0.1:'+port+'/'+token+'/delay';
  assert.equal((await fetch(delay,{method:'POST',headers:{Origin:'null'}})).status,403);
  assert.equal((await fetch(delay,{method:'POST',headers:{Origin:'https://example.invalid','X-Temple-Action':'delay'}})).status,403);
  await p.click('#delayShot');await details('#keyState','请切回游戏');
  assert.equal(await p.locator('#delayShot').isDisabled(),true);
  await details('#keyLast','没有识别到前台游戏窗口');
  assert.equal(await p.locator('#rApply').count(),0);
  send('image9');await waitImage();assert.equal(await p.locator('.routeMove').count(),3);await dismiss();
  await p.click('#captureKey');await details('#keyLast','F9 · 已发送');
  console.log('F9, national client checks, game departure, timeout and unknown origin checks OK');
  await change(p,'F7');
  send('hold');await lines.next();
  await change(p,'F6',true);
  assert.equal(fs.readFileSync(config,'ascii'),'F7');
  send('release');await p.keyboard.press('Escape');
  console.log('Edge bridge / F9 / F7 / occupied key checked');
  await p.reload();
  await p.waitForFunction(()=>document.querySelector('#captureKeyCap')?.textContent==='F7');
  send('black');await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('全黑'));
  send('image');
  await p.waitForFunction(()=>!!document.querySelector('#rApply')&&!document.querySelector('#rPlan').innerText.includes('试算中'));
  await p.click('#rApply');await p.waitForFunction(()=>!computing);
  const result=await p.evaluate(()=>[s.board.filter(Boolean).length,s.hand,plan.length]);
  assert.equal(result[0],10);assert.deepEqual(result[1],['R15','vault','power','power','golem','guard']);assert.ok(result[2]>0);
  send('free');assert.equal((await lines.next()).value,'free');
  console.log('Native key registration, simulated hotkey, PNG delivery, recommendation and key release checked',result);
  await close(p);
  const next=await open('F7');
  await change(next,'Off');await close(next);
  const last=await open('关闭');
  await last.click('#captureKey');
  await last.click('#delayShot');
  await last.waitForFunction(()=>document.querySelector('#keyState').textContent.includes('请切回游戏'));
  send('game');
  await last.waitForSelector('#rApply');assert.equal(await last.locator('#reader[open]').count(),1);
  await last.locator('#reader [data-r="close"]').click();
  await last.click('#captureKey');
  await last.waitForFunction(()=>document.querySelector('#keyLast').textContent.includes('延时截图 · 已发送'));
  await change(last,'F9');
  send('suspend');const home=last.url();await last.goto('about:blank');await wait(5400);
  assert.equal(proc.exitCode,null);
  await last.goto(home);await last.waitForFunction(()=>document.querySelector('#captureKeyCap')?.textContent==='F9');
  send('resume');await close(last);
  console.log('One-shot countdown while shortcut off, suspension and reconnect OK');
  assert.deepEqual(errs,[]);console.log('Restart, disable, re-enable, host shutdown OK');
 }finally{
  if(browser)await browser.close();
  if(proc&&proc.exitCode==null){proc.kill();await exit;}
  for(const file of [exe,config,stable,...fs.readdirSync(tmp).filter(f=>/^open-[a-f0-9]{32}\.html$/.test(f)).map(f=>path.join(tmp,f))])if(fs.existsSync(file))fs.unlinkSync(file);
  fs.rmdirSync(tmp);
 }
})().catch(err=>{console.error(clean(err.stack),errs);process.exitCode=1;});
