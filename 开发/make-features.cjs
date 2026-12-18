const sharp=require('sharp'),fs=require('node:fs'),V=require('./vision.js');
process.chdir(__dirname);
(async()=>{
 const root='样本/refs/', mapping=JSON.parse(fs.readFileSync(root+'sources.json','utf8'));
 const batch=[];
 for(const [f,obj] of Object.entries(mapping)){
   if(f==='atziri.webp')obj.id='queen';if(!obj.id||obj.id==='action'||f==='sacrificeAction.webp')continue;
   const {data,info}=await sharp(root+f).flatten({background:'#1e1915'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   const im=V.image(data,info.width,info.height);
   const {arr}=im.patch((im.w-1)/2,(im.h-1)/2,im.w);
   batch.push([obj.id,Array.from(arr,n=>Math.round(n*1000)/1000)]);
 }
 fs.writeFileSync('features.json',JSON.stringify(batch));
 console.log(batch.length,batch.map(([k])=>k).join(' '),V.pts.length);
})()
