const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),url=require('node:url').pathToFileURL(path.resolve(__dirname,'../瓦尔神庙助手.html')).href;
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
try{
const p=await b.newPage({viewport:{width:1366,height:768}}),errs=[],requests=[];
p.on('pageerror',err=>errs.push(err.message));p.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())});
p.setDefaultTimeout(4000);await p.goto(url);
const a=k=>p.locator('[data-a="'+k+'"]').first().click(),cell=n=>p.locator('[data-cell="'+n+'"]').click(),wait=()=>p.waitForFunction(()=>!computing),read=async()=>{await wait();return p.evaluate(()=>structuredClone({s,plan,editing,sel,checked}));},apply=()=>p.locator('#apply').click();
const family=k=>p.locator('#goals button[data-family="'+k+'"]').click();
const route=k=>p.locator('#buildGuide button[data-route="'+k+'"]').click();
const checkRoute=async goal=>{
 const group=({hydra:'forge',split:'queen'})[goal]||goal;
 assert.equal((await read()).s.goal,goal);
 assert.equal(await p.locator('#goals button[aria-pressed=true]').getAttribute('data-family'),group);
 const options=p.locator('#buildGuide button[data-route]');
 assert.deepEqual(await options.evaluateAll(nodes=>nodes.map(b=>b.dataset.route)),{forge:['forge','hydra'],queen:['queen','split'],snake:[]}[group]);
 if(group==='snake')assert.match(await p.innerText('#buildGuide'),/通货蛇庙/);
 else assert.equal(await p.locator('#buildGuide button[data-route][aria-pressed=true]').getAttribute('data-route'),goal);
};
assert.equal(await p.locator('.cell').count(),81);
assert.deepEqual((await p.locator('#goals button').allInnerTexts()).map(n=>n.trim()),['铁匠','女王','通货']);
await checkRoute('forge');
await a('text');await p.fill('#bulk','十字,发电机 铁匠×2 魔像 装备库');await apply();
let orig=await read();assert.equal(orig.plan.length,6);assert.equal(orig.s.hand.length,6);
await a('ban');let changed=await read();assert.equal(changed.s.ban.length,1);assert.notDeepEqual(orig.plan[0],changed.plan[0]);await a('unban');assert.deepEqual((await read()).plan,orig.plan);
await a('confirm');assert.equal((await read()).s.used.length,1);
await p.keyboard.press('Control+z');assert.deepEqual((await read()).plan,orig.plan);
await p.keyboard.press('Control+y');assert.equal((await read()).s.used.length,1);
await p.reload();assert.equal((await read()).s.used.length,1);
await a('file');const d=p.waitForEvent('download');await a('export');const download=await d;const f=await download.path();assert.equal(JSON.parse(fs.readFileSync(f)).hand.length,5);
for(let n=0;n<5;n++){await wait();await a('confirm');}
assert.equal((await read()).s.hand.length,0);
await a('round');await apply();assert.equal((await read()).s.round,2);
await cell(57);await a('pick/arch');await cell(8);await cell(6);assert.equal((await read()).s.board[8],null);
await a('pick/level');await cell(75);await p.check('#protected');await apply();assert.ok((await read()).s.board[75].lock);
await a('pick/stop');await cell(2);await a('edit');assert.ok((await read()).s.blocked.includes(2));
await a('file');await p.setInputFiles('#import',{name:'test.json',mimeType:'application/json',buffer:fs.readFileSync(f)});await apply();
assert.equal((await read()).s.hand.length,5);await a('demo');await a('confirm');await a('demo');assert.equal((await read()).s.used.length,1);
await a('wipe');await a('pick/smith');await a('pick/smith');await a('pick/arm');await a('drop/0');assert.deepEqual((await read()).s.hand,['smith','arm']);
await a('sel/0');await p.locator('.lit').first().click();await apply();assert.deepEqual((await read()).s.hand,['arm']);
await a('level');assert.equal((await read()).s.limit,4);
await a('layout');assert.ok(await p.locator('.square').count());await a('layout');
const beforeSwitch=await p.evaluate(()=>validate(s));
for(const [g,choose] of [['queen',family],['split',route],['snake',family],['forge',family],['hydra',route]]){
 await choose(g);await checkRoute(g);await a('demo');let ex=await read();assert.equal(ex.s.goal,g);
 assert.ok(ex.plan.length>0);console.log(g,ex.plan.map(o=>o.k+'@'+o.i));await p.mouse.move(0,0);await p.waitForTimeout(150);
 await p.screenshot({path:'核验/'+g+'.png',fullPage:true});
 await a('demo');await checkRoute(g);
}
await family('queen');await checkRoute('split');
await a('undo');await checkRoute('hydra');await a('redo');await checkRoute('split');
await p.reload();await checkRoute('split');
await family('forge');await checkRoute('hydra');
await family('snake');await checkRoute('snake');await family('queen');await checkRoute('split');
const afterSwitch=await p.evaluate(()=>validate(s));
for(const k of ['board','round','hand','ban','blocked','medals','used','limit','sacrifices'])assert.deepEqual(afterSwitch[k],beforeSwitch[k],k);
await a('edit');const editLabels=await p.locator('.special').innerText();assert.match(editLabels,/调阶/);assert.doesNotMatch(editLabels,/合成/);await a('edit');
await a('help');assert.ok(await p.locator('#dialog').isVisible());await a('close');
await a('file');await p.setInputFiles('#import',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"v":1,"hand":["xxx"]}')});await p.waitForTimeout(90);assert.deepEqual((await read()).s.hand,['arm']);await a('close');
for(const width of [390,820,1024,1280,1600,1920]){
 await p.setViewportSize({width,height:width>1500?960:760});
 const dim=await p.locator('#board').boundingBox();assert.ok(dim.width>270&&dim.height>270);
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);assert.ok(overflow<2,'layout '+width+' overflow '+overflow);
}
// Saved games before the category selector contained a goal, with no preference map.
const {board,hand,used,limit,round,ban,blocked}=JSON.parse(fs.readFileSync(f));
for(const goal of ['forge','queen','snake','hydra','split']){
 const legacy={v:1,goal,round,limit,board,hand,ban,blocked,used};
 await p.evaluate(o=>localStorage.setItem('vaal-planner.v1',JSON.stringify(o)),legacy);
 await p.reload();await checkRoute(goal);
 const restored=(await read()).s;
 assert.deepEqual(restored.hand,hand);assert.deepEqual(restored.board.map(c=>c?.t),board.map(c=>c?.t));
}
assert.deepEqual(errs,[]);assert.deepEqual(requests,[]);console.log('PASS: play, exclude, undo, redo, reload, export, import, edit, manual, limits, example, three categories, remembered routes, legacy saves, layouts, no external requests.');
}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
