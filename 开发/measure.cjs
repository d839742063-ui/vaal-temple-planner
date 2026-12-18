const V=require('./vision.js'),fs=require('node:fs'),sharp=require('sharp'),refs=require('./features.json');
const fileList=['github','strategy'].flatMap(dir=>fs.readdirSync('样本/'+dir).filter(f=>/\.(webp|jpg|png)$/.test(f)&&!f.startsWith('temple-')).map(f=>dir+'/'+f));
const count={cheio:4,reforcadas:2,workshop:3,sacrificio:4,en8:2,en9:1,en10:5};
const fmt=({k,review,icon,mask,m,sd,edges,frame,tails})=>(k||'-')+(review?'?':'')+' '+icon.kind+' '+icon.best.toFixed(2)+' Δ'+icon.margin.toFixed(2)+' mask='+mask+' m='+m.toFixed()+' sd='+sd.toFixed()+' edges='+edges.map(Math.round)+' frame='+frame.map(Math.round)+' tails='+tails.map(Math.round);
async function load(f){
 const raw=sharp('样本/'+f);
 const {data,info}=await raw.resize({height:1080,withoutEnlargement:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 return V.image(data,info.width,info.height);
}
const coord=i=>'ABCDEFGHI'[i%9]+(1+Math.floor(i/9));
module.exports={fileList,count,load,coord,fmt,refs};
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),flag=s=>args.includes(s);
 for(const f of fileList){
  const id=f.split('/')[1].split('.')[0];
  if(args.some(a=>!a.startsWith('-'))&&!args.includes(id))continue;
  const im=await load(f);const g=V.typical(im),n=count[id]||6;
  if(V.locate&&!flag('-raw'))Object.assign(g,V.locate(im,refs,g));
  const {board,hand}=V.scan(im,refs,g,g.n??n);
  console.log(id,flag('-g')?JSON.stringify(g,(k,v)=>typeof v==='number'?Math.round(v*10)/10:v):'',hand.map(h=>(h.k||'-')+(h.review?'?':'')).join(' '),' |',board.filter(c=>c.k).length,'filled',board.filter(c=>c.review).length,'?');
  if(flag('-h'))hand.forEach(a=>console.log(fmt(a)));
  if(flag('-b'))console.log(board.map((c,i)=>c.k||c.review?coord(i)+' '+(c.k||'-')+(c.review?'?':''):'').filter(Boolean).join(' '));
  if(flag('-v'))board.forEach((c,i)=>{if(c.k||c.review||flag('-all'))console.log(coord(i),fmt(c))});
 }
})();
