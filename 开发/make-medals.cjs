'use strict';
// Build-time only. Source icons: https://poe2db.tw/cn/Atziris_Temple
// Keep only normalized descriptors. No screenshots or icon files are written.
const sharp=require('sharp'),fs=require('node:fs'),path=require('node:path'),V=require('./vision.js');
const icons={
 juatalotli:'PreventDeletionOfRoom',hayoxi:'RerollRewardRoom',quipolatl:'LevelUpRoom',
 uromoti:'BonusRoom',estazunti:'ExtraRewardRoom',puhuarte:'RerollRemainingRewardRoom',
 zantipi:'RandomWaystoneModifier'
};
const base='https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Incursion2/Medallion';
async function reference(name){
 let error;
 for(let i=0;i<4;i++){
  try{
   const reply=await fetch(base+name+'.webp',{signal:AbortSignal.timeout(12000)});
   if(!reply.ok)throw new Error('HTTP '+reply.status);
   const {data,info}=await sharp(Buffer.from(await reply.arrayBuffer()))
     .flatten({background:'#090808'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   if(info.width!==info.height||info.width<64)throw new Error('Unexpected icon size');
   const im=V.image(data,info.width,info.height);
   const norm=vec=>Array.from(vec,v=>Math.round(v*10000)/10000);
   const x=(im.w-1)/2,y=(im.h-1)/2;
   const vec=[norm(V.medalPatch(im,x,y,im.w))];
   if(name==='PreventDeletionOfRoom'||name==='LevelUpRoom')
     vec.push(norm(im.patch(x,y-im.w*.104,im.w*.426).arr));
   return vec;
  }catch(e){error=e;}
 }
 throw error;
}
(async()=>{
 const features=[];
 for(const [id,name] of Object.entries(icons))features.push([id,...await reference(name)]);
 fs.writeFileSync(path.join(__dirname,'medal-features.json'),JSON.stringify(features));
 console.log('Medallion templates',features.map(([id])=>id).join(', '));
})().catch(e=>{console.error(e);process.exitCode=1;});
