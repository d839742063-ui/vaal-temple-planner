'use strict';
// The test set is local only. Source links for the console captures are in
// 使用说明.md. No original game assets or screenshots are bundled.
const assert=require('node:assert/strict'),sharp=require('sharp'),V=require('./vision.js');
const {load,refs}=require('./measure.cjs'),medalRefs=require('./medal-features.json');
process.chdir(__dirname);
const fixtures={
 'github/cheio.png':'0:cmd 1:estazunti 3:estazunti 5:corrupt',
 'github/energia.png':'',
 'github/medalhoes.png':'0:smith 1:estazunti 2:guard 3:estazunti 5:puhuarte',
 'github/novo-1.0.png':'',
 'github/reforcadas.png':'1:estazunti 3:quipolatl',
 'github/restritas.png':'0:power 1:juatalotli 2:golem 3:estazunti 4:juatalotli 5:quipolatl',
 'github/sacrificio.png':'1:estazunti 3:estazunti 5:quipolatl',
 'github/workshop.png':'0:golem 1:juatalotli 2:juatalotli 3:estazunti 5:quipolatl',
 'strategy/baha3.jpg':'0:puhuarte 1:juatalotli 3:juatalotli 5:smith',
 'strategy/baha7.jpg':'0:quipolatl 1:alch 2:doc 3:smith 4:puhuarte 5:estazunti',
 'strategy/bug1.jpg':'',
 'strategy/cn-sacrifice.webp':'0:arm 1:zantipi 2:guard 3:zantipi 5:mage',
 'strategy/en1.png':'1:puhuarte 3:juatalotli 5:puhuarte',
 'strategy/en2.jpg':'0:corrupt 1:quipolatl 2:zantipi 3:zantipi 4:puhuarte 5:zantipi',
 'strategy/en7.png':'','strategy/en8.jpg':'','strategy/en9.jpg':'','strategy/en10.jpg':'',
 'strategy/iv1.jpg':'','strategy/other3.jpg':'',
 'strategy/other9.jpg':'1:juatalotli 3:juatalotli','strategy/tw1.jpg':''
};
function verify(im,f){
 const g=V.locate(im,refs),ms=V.scan(im,refs,g,undefined,medalRefs).medals;
 assert.equal(ms.map(m=>m.slot+':'+(m.room||m.id)).join(' '),fixtures[f],f);
 for(const m of ms){
  assert.equal(m.id==='uromoti',!!m.room);
  assert(!m.review&&m.conf>=.68&&m.conf<=1,f+' '+m.slot);
  assert(m.x>im.w*.80&&m.y>im.h*.43&&m.y<im.h*.84&&m.size>0);
 }
 return ms.length;
}
(async()=>{
 let checked=0,visible=0,scaled=0;
 for(const f of Object.keys(fixtures)){
  const im=await load(f);
  checked+=verify(im,f);
  if(fixtures[f])visible++;
 }
 console.log('PASS',checked,'medallions in',visible,'screenshots;',Object.keys(fixtures).length-visible,'empty/hidden/cropped trays');
 for(const f of ['github/medalhoes.png','github/restritas.png','strategy/cn-sacrifice.webp']){
  for(const height of [900,720,540]){
   const jpg=await sharp('样本/'+f).resize({height}).jpeg({quality:72}).toBuffer();
   const {data,info}=await sharp(jpg).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   verify(V.image(data,info.width,info.height),f);scaled++;
  }
 }
 // Hiding a bonus room symbol must not turn it into a lock or arrow.
 const im=await load('github/medalhoes.png');
 for(let y=529;y<=565;y++)for(let x=2373;x<=2409;x++){
  const p=(y*im.w+x)*4;im.data.fill(16,p,p+3);
 }
 const covered=V.medals(V.image(im.data,im.w,im.h),medalRefs,V.typical(im),refs);
 assert.equal(covered.length,5);assert.equal(covered[0].slot,0);
 assert(covered[0].review&&!covered[0].room&&!covered[0].id);
 // A single medallion is centred vertically, in the right column.
 const pixels=Buffer.alloc(im.data.length);
 for(let y=614;y<=712;y++){
  const i=(im.w*y+2448)*4;im.data.copy(pixels,i,i,i+104*4);
 }
 const single=V.medals(V.image(pixels,im.w,im.h),medalRefs,V.typical(im),refs);
 assert.deepEqual(single.map(m=>m.id),['estazunti']);
 assert.deepEqual(V.medals(im,[],V.typical(im),refs),[]);
 console.log('PASS',scaled,'scaled JPEG captures, covered room inset, single slot and absent templates');
})().catch(e=>{console.error(e);process.exitCode=1;});
