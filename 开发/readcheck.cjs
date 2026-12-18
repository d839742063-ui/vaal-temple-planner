const {chromium}=require('playwright'),path=require('node:path'),fs=require('fs'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../瓦尔神庙助手.html')).href;
const given=process.argv.slice(2);
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[],urls=[];
 p.on('pageerror',err=>{errors.push(err.message);console.log(err)});p.on('request',r=>{if(r.url().startsWith('http'))urls.push(r.url())});p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 p.setDefaultTimeout(5000);await p.goto(url);
 const wait=async()=>{await p.waitForFunction(()=>!!document.querySelector('#rApply')&&!document.querySelector('#rPlan').innerText.includes('试算中'));};
 const snap=async id=>{await p.mouse.move(0,0);await p.screenshot({path:'核验/read-'+id+'.png',fullPage:true});};
 const load=async(file,way='file')=>{
    const f=path.join(__dirname,'样本',file);
    if(way==='file')await p.setInputFiles('#shot',f);
    else {
     const image=fs.readFileSync(f).toString('base64');
     await p.evaluate(({image,way})=>{
       const dt=new DataTransfer(),bytes=Uint8Array.from(atob(image),ch=>ch.charCodeAt(0));
       dt.items.add(new File([bytes],'temple.png',{type:'image/png'}));
       document.dispatchEvent(way==='drop'?new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}):new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
     },{image,way});
    }
    await wait();
    console.log(file, (await p.locator('.checkrow').innerText()).replaceAll('\n',' '), (await p.locator('#rPlan').innerText()).replaceAll('\n',' '));
 };
 const act=cmd=>p.locator('[data-r="'+cmd+'"]').first().click();
 const close=async()=>{await act('close');await p.waitForTimeout(50)};
 const read=async()=>{await p.waitForFunction(()=>!computing);return p.evaluate(()=>structuredClone({s,plan}));};
 if(given[0]==='all'){
   const {examples,boards}=require('./vision-test.cjs'),{fileList,coord}=require('./measure.cjs');
   let wrong=0;
   for(const f of fileList){
     const id=path.parse(f).name;await load(f);
     if(id in examples){
       const found=await p.locator('.rcard').evaluateAll(els=>els.map(b=>b.title.trim()));
       const exp=await p.evaluate(list=>list.map(k=>k==='action'?'献祭操作':(N(k)+' '+(T.road(k)?marks(k):'')).trim()),examples[id].split(' '));
       if(JSON.stringify(found)!==JSON.stringify(exp)){wrong++;console.log('DIFF',found,exp);}
     }else assert.equal(await p.locator('#rHand').count(),0);
     if(boards[id]){
       const expected=Object.fromEntries(boards[id].split(' ').map(s=>s.split(':')));
       await act('apply');const a=await read();
       a.s.board.forEach((c,i)=>assert.equal(c?.t||'',expected[coord(i)]||'',id+' '+coord(i)));
       await p.keyboard.press('Control+z');await p.waitForTimeout(60);
     }else await close();
   }
   assert.equal(wrong,0);assert.deepEqual(errors,[]);assert.deepEqual(urls,[]);console.log('All browser recognition tests passed.');return;
 }
 if(given.length){for(const f of given){await load(f);await snap(path.basename(f));await close();}return;}
 await snap('main');await p.click('#capture');await snap('entry');
 const before=await read();await load('github/novo-1.0.png','paste');await snap('wide');assert.deepEqual(await read(),before);
 await act('apply');let after=await read();
 console.log(after.s.hand);
 assert.deepEqual(after.s.hand,['R15','vault','power','power','golem','guard']);assert.equal(after.s.board.filter(Boolean).length,10);
 assert.equal(after.s.board[73].t,'guard');assert.ok(after.plan.length);
 await p.keyboard.press('Control+z');assert.deepEqual(await read(),before);
 await p.setViewportSize({width:1280,height:720});await load('strategy/baha7.jpg','file');await snap('cn');
 await act('fix');await act('pick/hand/0');await act('set/smith');await act('apply');
 after=await read();assert.deepEqual(after.s.hand,['smith','vault','R9','mage','sac','R15']);assert.equal(after.s.board.filter(Boolean).length,37);
 await p.reload();assert.deepEqual((await read()).s.hand,after.s.hand);
 await load('github/workshop.png','drop');await snap('action');await p.check('#rAdvance');await act('apply');
 after=await read();assert.equal(after.s.round,2);assert.deepEqual(after.s.hand,['golem','R14']);
 await load('strategy/cn-sacrifice.webp');assert.equal(await p.locator('#rBoard').count(),0);await act('apply');
 const partial=await read();assert.deepEqual(after.s.board,partial.s.board);assert.deepEqual(partial.s.hand,['R12','power','cmd','mage','mage']);
 await load('strategy/iv1.jpg');assert.equal(await p.locator('#rHand').count(),0);await act('apply');assert.deepEqual((await read()).s.hand,partial.s.hand);
 await load('strategy/en10.jpg');await snap('check');await act('fix');await act('empty');await close();
 await load('strategy/other3.jpg');await act('align');await act('cancel');await act('alignHand');await act('cancel');
 const mark=async(x,y)=>{let box=await p.locator('#rView').boundingBox();await p.mouse.click(box.x+x*box.width/1920,box.y+y*box.height/1080);};
 await act('align');await mark(960,164);await mark(960,876);await wait();assert.equal(await p.locator('#rBoard').count(),1);
 await act('alignHand');await mark(283,253);await mark(283,793);await wait();assert.equal(await p.locator('.rcard').count(),6);
 await p.setViewportSize({width:390,height:850});await snap('mobile');await close();
 await load('../核验/start.png');assert.ok(await p.locator('#rApply').isDisabled());await close();
 assert.deepEqual(errors,[]);assert.deepEqual(urls,[]);console.log('PASS local image import, projection, restore, paste, drop, review, partial, undo, rejection, no HTTP');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
