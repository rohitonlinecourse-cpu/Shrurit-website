import {PDFDocument,StandardFonts,degrees,rgb} from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
pdfjs.GlobalWorkerOptions.workerSrc=worker;

export type Opts=Record<string,string>;
export type Out={blob:Blob;name:string;note?:string};
type P=(n:number)=>void;
export type Field=[key:string,label:string,def:string,choices?:string];
export type Tool={id:string;name:string;cat:'pdf'|'image';desc:string;accept:string;multi?:boolean;fields?:Field[];run:(f:File[],o:Opts,p:P)=>Promise<Out|null>};

const PDF='application/pdf';
const base=(f:File)=>f.name.replace(/\.[^.]+$/,'');
const pdfOut = async (
  d: PDFDocument,
  name: string
): Promise<Out> => {
  const pdfBytes = await d.save();

  const safeBytes = new Uint8Array(pdfBytes.length);
  safeBytes.set(pdfBytes);

  return {
    blob: new Blob([safeBytes.buffer], { type: PDF }),
    name
  };
};
const load=async(f:File)=>PDFDocument.load(await f.arrayBuffer());
const toBlob=(c:HTMLCanvasElement,type:string,q=0.9)=>new Promise<Blob>((ok,no)=>c.toBlob(b=>b&&b.type===type?ok(b):no(new Error('Your browser cannot export '+type)),type,q));
const canvas=(w:number,h:number)=>{if(w<1||h<1||w*h>40e6)throw new Error('Choose an output size between 1 pixel and 40 megapixels.');const c=document.createElement('canvas');c.width=w;c.height=h;return c};

/** 1-based list such as "1,3-5" to 0-based indexes */
function pages(s:string,n:number){const r:number[]=[];for(const part of s.split(',')){const m=part.trim().match(/^(\d+)(?:-(\d+))?$/);const a=Number(m?.[1]),b=Number(m?.[2]??a);if(!m||a<1||b>n||a>b)throw new Error(`Enter pages from 1 to ${n}, for example 1,3-5.`);for(let i=a;i<=b;i++)r.push(i-1)}return r}
async function pick(src:PDFDocument,idx:number[]){const d=await PDFDocument.create();(await d.copyPages(src,idx)).forEach(p=>d.addPage(p));return d}

export async function render(f:File,scale:number,each:(c:HTMLCanvasElement,i:number,n:number)=>Promise<void>,max=Infinity){
 const task=pdfjs.getDocument({data:await f.arrayBuffer()});
 try{const d=await task.promise;const n=Math.min(d.numPages,max);
 for(let i=1;i<=n;i++){const page=await d.getPage(i);const v=page.getViewport({scale});const c=canvas(Math.ceil(v.width),Math.ceil(v.height));await page.render({canvasContext:c.getContext('2d')!,viewport:v}).promise;await each(c,i,n)}}
 finally{await task.destroy()}
}
const toImages=(type:'jpeg'|'png')=>async([f]:File[],_:Opts,p:P)=>{const z=new JSZip();const ext=type==='jpeg'?'jpg':'png';await render(f,2,async(c,i,n)=>{z.file(`page-${i}.${ext}`,await toBlob(c,'image/'+type));p(i/n)});return{blob:await z.generateAsync({type:'blob'}),name:`${base(f)}-${ext}.zip`}};

async function bitmap(f:File){try{return await createImageBitmap(f)}catch{throw new Error(`${f.name} is not a readable image.`)}}
async function imagesToPdf(files:File[],_:Opts,p:P){const d=await PDFDocument.create();for(const[i,f]of files.entries()){const b=await bitmap(f);const c=canvas(b.width,b.height);const x=c.getContext('2d')!;const png=f.type==='image/png';if(!png){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(b,0,0);const bytes=await(await toBlob(c,png?'image/png':'image/jpeg',.92)).arrayBuffer();const img=png?await d.embedPng(bytes):await d.embedJpg(bytes);d.addPage([img.width,img.height]).drawImage(img,{x:0,y:0,width:img.width,height:img.height});p((i+1)/files.length)}return pdfOut(d,'images.pdf')}

async function textPdf(text:string){if(!text.trim())throw new Error('The text is empty.');const d=await PDFDocument.create();const font=await d.embedFont(StandardFonts.Helvetica);let page=d.addPage([595,842]),y=790;
 const put=(s:string)=>{if(y<50){page=d.addPage([595,842]);y=790}page.drawText(s,{x:50,y,size:12,font});y-=16};
 for(const para of text.replace(/\r/g,'').replace(/\t/g,'    ').split('\n')){let line='';for(const ch of para){if(font.widthOfTextAtSize(line+ch,12)>495){const cut=line.lastIndexOf(' ');put(cut>0?line.slice(0,cut):line);line=cut>0?line.slice(cut+1):''}line+=ch}put(line)}
 return pdfOut(d,'text.pdf')}

type Edit={type?:string;w?:number;h?:number;crop?:number[];rot?:number;flip?:string;pixel?:(v:number[])=>number[];q?:number};
async function image(f:File,e:Edit):Promise<Out>{const b=await bitmap(f);const[sx,sy,sw,sh]=e.crop??[0,0,b.width,b.height];const w=e.w||sw,h=e.h||(e.w?Math.round(sh*e.w/sw):sh);const turn=(e.rot??0)%180!==0;
 const c=canvas(turn?h:w,turn?w:h);const x=c.getContext('2d')!;const type=e.type??(['image/png','image/webp'].includes(f.type)?f.type:'image/jpeg');
 if(type==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}
 x.translate(c.width/2,c.height/2);x.rotate((e.rot??0)*Math.PI/180);x.scale(e.flip==='horizontal'?-1:1,e.flip==='vertical'?-1:1);x.drawImage(b,sx,sy,sw,sh,-w/2,-h/2,w,h);
 if(e.pixel){const d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4)d.data.set(e.pixel([d.data[i],d.data[i+1],d.data[i+2]]),i);x.putImageData(d,0,0)}
 return{blob:await toBlob(c,type,e.q),name:`${base(f)}-shrurit.${type.split('/')[1].replace('jpeg','jpg')}`}}

const P_=(id:string,name:string,desc:string,run:Tool['run'],fields?:Field[],extra:Partial<Tool>={}):Tool=>({id,name,desc,run,fields,cat:'pdf',accept:'.pdf',...extra});
const I=(id:string,name:string,desc:string,edit:(o:Opts)=>Edit,fields?:Field[]):Tool=>({id,name,desc,fields,cat:'image',accept:'.jpg,.jpeg,.png,.webp',run:([f],o)=>image(f,edit(o))});
const list:Field=['pages','Pages (e.g. 1,3-5)','1'];
const angle:Field=['angle','Rotate clockwise','90','90,180,270'];

export const tools:Tool[]=[
 P_('merge-pdf','Merge PDF','Join PDFs in the order you add them.',async(fs,_,p)=>{if(fs.length<2)throw new Error('Add at least two PDFs.');const d=await PDFDocument.create();for(const[i,f]of fs.entries()){const s=await load(f);(await d.copyPages(s,s.getPageIndices())).forEach(x=>d.addPage(x));p((i+1)/fs.length)}return pdfOut(d,'merged.pdf')},undefined,{multi:true}),
 P_('split-pdf','Split PDF','Save each page as its own PDF, in a ZIP.',async([f],_,p)=>{const s=await load(f),z=new JSZip(),n=s.getPageCount();for(let i=0;i<n;i++){z.file(`page-${i+1}.pdf`,await(await pick(s,[i])).save());p((i+1)/n)}return{blob:await z.generateAsync({type:'blob'}),name:base(f)+'-split.zip'}}),
 P_('compress-pdf','Compress PDF','Shrink scanned PDFs. Pages become images, so text is no longer selectable.',async([f],o,p)=>{const d=await PDFDocument.create();await render(f,1.5,async(c,i,n)=>{const img=await d.embedJpg(await(await toBlob(c,'image/jpeg',+o.q/100)).arrayBuffer());d.addPage([c.width/1.5,c.height/1.5]).drawImage(img,{x:0,y:0,width:c.width/1.5,height:c.height/1.5});p(i/n)});const out=await pdfOut(d,base(f)+'-compressed.pdf');return out.blob.size<f.size?out:{blob:f,name:f.name,note:'This PDF could not be made smaller, so your original is returned.'}},[['q','Quality (1–100)','60']]),
 P_('rotate-pdf','Rotate PDF','Turn every page.',async([f],o)=>{const d=await load(f);d.getPages().forEach(p=>p.setRotation(degrees((p.getRotation().angle + +o.angle)%360)));return pdfOut(d,base(f)+'-rotated.pdf')},[angle]),
 P_('pdf-to-jpg','PDF to JPG','Get every page as a JPG, in a ZIP.',toImages('jpeg')),
 P_('pdf-to-png','PDF to PNG','Get every page as a PNG, in a ZIP.',toImages('png')),
 P_('jpg-to-pdf','JPG to PDF','Put JPG images into one PDF.',imagesToPdf,undefined,{accept:'.jpg,.jpeg',multi:true}),
 P_('png-to-pdf','PNG to PDF','Put PNG images into one PDF.',imagesToPdf,undefined,{accept:'.png',multi:true}),
 P_('delete-pages','Delete PDF Pages','Remove the pages you list.',async([f],o)=>{const s=await load(f),drop=new Set(pages(o.pages,s.getPageCount())),keep=s.getPageIndices().filter(i=>!drop.has(i));if(!keep.length)throw new Error('You cannot delete every page.');return pdfOut(await pick(s,keep),base(f)+'-edited.pdf')},[list]),
 P_('reorder-pages','Reorder PDF Pages','List every page in its new order.',async([f],o)=>{const s=await load(f),n=s.getPageCount(),order=pages(o.pages,n);if(order.length!==n||new Set(order).size!==n)throw new Error(`List each of the ${n} pages exactly once.`);return pdfOut(await pick(s,order),base(f)+'-reordered.pdf')},[['pages','New order (e.g. 3,1,2)','']]),
 P_('watermark','Add Watermark','Stamp English text across each page.',async([f],o)=>{const d=await load(f),font=await d.embedFont(StandardFonts.HelveticaBold);d.getPages().forEach(p=>{const{width,height}=p.getSize();p.drawText(o.text,{x:width*.15,y:height*.25,size:width/10,font,rotate:degrees(45),color:rgb(.4,.3,.8),opacity:.3})});return pdfOut(d,base(f)+'-watermarked.pdf')},[['text','Watermark text','SHRURIT']]),
 P_('page-numbers','Add Page Numbers','Number pages at the bottom.',async([f])=>{const d=await load(f),font=await d.embedFont(StandardFonts.Helvetica);d.getPages().forEach((p,i)=>p.drawText(String(i+1),{x:p.getWidth()/2,y:20,size:11,font}));return pdfOut(d,base(f)+'-numbered.pdf')}),
 P_('pdf-info','PDF Information','See page count, size and metadata.',async([f])=>{const d=await load(f),{width,height}=d.getPage(0).getSize();const t=`File: ${f.name}\nBytes: ${f.size}\nPages: ${d.getPageCount()}\nFirst page (pt): ${width.toFixed(0)} × ${height.toFixed(0)}\nTitle: ${d.getTitle()??'—'}\nAuthor: ${d.getAuthor()??'—'}`;return{blob:new Blob([t],{type:'text/plain'}),name:base(f)+'-info.txt',note:t}}),
 P_('text-to-pdf','Text to PDF','Turn typed text or a .txt file into a PDF. English and Western European characters only.',async([f],o)=>textPdf(f?await f.text():o.text),[['text','Text (or add a .txt file)','']],{accept:'.txt'}),
 P_('print-pdf','Print PDF','Open your browser’s print dialog.',async([f])=>({blob:f,name:f.name,note:'Press Print. If no dialog appears on your phone, open the PDF and print from there.'})),
 I('image-compressor','Image Compressor','Make images smaller as WebP or JPG.',o=>({type:'image/'+o.type,q:+o.q/100}),[['type','Format','webp','webp,jpeg'],['q','Quality (1–100)','70']]),
 I('image-resizer','Image Resizer','Set a width; leave height blank to keep proportions.',o=>({w:Math.round(+o.w),h:Math.round(+o.h)}),[['w','Width (px)','800'],['h','Height (px)','']]),
 I('jpg-converter','JPG Converter','Convert to JPG.',()=>({type:'image/jpeg'})),
 I('png-converter','PNG Converter','Convert to PNG.',()=>({type:'image/png'})),
 I('webp-converter','WebP Converter','Convert to WebP.',()=>({type:'image/webp'})),
 I('image-cropper','Image Cropper','Cut out a rectangle, measured in pixels.',o=>({crop:[+o.x,+o.y,+o.cw,+o.ch].map(Math.round)}),[['x','Left','0'],['y','Top','0'],['cw','Width','500'],['ch','Height','500']]),
 I('image-rotator','Image Rotator','Rotate an image.',o=>({rot:+o.angle}),[angle]),
 I('image-flip','Image Flip','Mirror an image.',o=>({flip:o.dir}),[['dir','Direction','horizontal','horizontal,vertical']]),
 I('grayscale','Grayscale Converter','Make an image black and white.',()=>({pixel:([r,g,b])=>{const v=.299*r+.587*g+.114*b;return[v,v,v]}})),
 I('brightness','Brightness Adjuster','Lighten or darken. 100 is unchanged.',o=>({pixel:v=>v.map(c=>Math.min(255,c*+o.b/100))}),[['b','Brightness (%)','120']]),
];
