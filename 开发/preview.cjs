const {chromium}=require('playwright'),url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../瓦尔神庙助手.html')).href;
(async()=>{
let b=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
try{
let p=await b.newPage({viewport:{width:1440,height:900}});
p.on('pageerror',e=>console.log(e));p.on('console',m=>console.log(m.type(),m.text().slice(0,180)));
await p.goto(url);
const snap=async(name)=>{await p.waitForTimeout(370);await p.screenshot({path:'核验/'+name+'.png',fullPage:true});console.log(name,await p.locator('.board').boundingBox(),await p.locator('body').boundingBox())};
await snap('start');
await p.locator('#trial').click({timeout:1500});await p.mouse.move(0,0);await snap('hands');
await p.setViewportSize({width:1280,height:720});await snap('compact');
await p.locator('#edit').click();await snap('edit');
await p.locator('#edit').click();await p.locator('#goals button[data-family="queen"]').click();
await p.setViewportSize({width:390,height:850});await snap('phone');
}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
