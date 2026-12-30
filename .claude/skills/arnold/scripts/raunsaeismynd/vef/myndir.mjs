// Áferðir og himinn fyrir vafrann: Poly Haven (CC0) → WebP. Himinninn er RGBE (.hdr) sem er lesinn hér og þjappað í 8 bita.
import sharp from "sharp"; import fs from "node:fs";
const P="../../polyhaven/", U="../../vef/myndir/";
// Áferðin er jöfnuð: meðalbirtan verður 0,75 og munstrið deyft, svo litur efnisins ráði og flísaskilin sjáist síður
async function d(n,f,px,q=66,styrk=1){const {data,info}=await sharp(P+f).resize(px,px).removeAlpha().raw().toBuffer({resolveWithObject:true});if(styrk<1){const m=[0,0,0];for(let i=0;i<data.length;i++)m[i%3]+=data[i];const g=(m[0]+m[1]+m[2])/data.length;for(let i=0;i<data.length;i++){const v=data[i]*.35*(g/(m[i%3]*3/data.length))+data[i]*.65;data[i]=Math.max(0,Math.min(255,205*(1+(v/g-1)*styrk)))}}await sharp(data,{raw:info}).webp({quality:q}).toFile(U+n+".webp")}
await Promise.all([d("malbik","clean_asphalt/textures/clean_asphalt_diff_1k.jpg",1024,58,.6),d("malbik_n","clean_asphalt/textures/clean_asphalt_nor_gl_1k.jpg",512),d("golf","concrete_floor_worn_001/textures/concrete_floor_worn_001_diff_1k.jpg",1024,60,.5),d("parket","laminate_floor_02/textures/"+fs.readdirSync(P+"laminate_floor_02/textures").find(f=>/diff/.test(f)),512,70,.8)]);
function hdr(f){const b=fs.readFileSync(f);let p=0,l="";const lina=()=>{let s="";while(b[p]!==10)s+=String.fromCharCode(b[p++]);p++;return s};while((l=lina())!=="");const [,h,,w]=lina().split(" "),W=+w,H=+h,o=new Float32Array(W*H*3),r=new Uint8Array(W*4);
 for(let y=0;y<H;y++){p+=4;for(let c=0;c<4;c++)for(let x=0;x<W;){let n=b[p++];if(n>128){n-=128;const v=b[p++];while(n--)r[c*W+x++]=v}else while(n--)r[c*W+x++]=b[p++]}
  for(let x=0;x<W;x++){const e=r[3*W+x]?2**(r[3*W+x]-136):0;for(let c=0;c<3;c++)o[(y*W+x)*3+c]=r[c*W+x]*e}}return{W,H,o}}
for(const [n,f,ly] of [["himinn","kloofendal_48d_partly_cloudy_puresky",.62]]){const{W,H,o}=hdr(P+f+"/"+f+".hdr");let mx=0,mi=0;for(let i=0;i<W*H;i++){const v=o[i*3]+o[i*3+1]+o[i*3+2];if(v>mx){mx=v;mi=i}}
 const u=Buffer.alloc(W*H*3);for(let i=0;i<o.length;i++){const v=o[i]*ly;const t=v/(1+v*.28);u[i]=Math.max(0,Math.min(255,255*Math.min(1,t)**(1/2.2)))}
 console.log(n,W,H,"sól við",(mi%W)/W,((mi/W)|0)/H,"hámark",mx.toFixed(0));await sharp(u,{raw:{width:W,height:H,channels:3}}).resize(2048,1024).webp({quality:74}).toFile(U+n+".webp")}
console.log(fs.readdirSync(U).map(f=>f+" "+(fs.statSync(U+f).size>>10)+"kB").join(" · "));
