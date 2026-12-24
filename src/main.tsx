import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Moon,Sun,Upload,Download,Printer,X,Zap,Combine,Scissors,Minimize2,RotateCw,FileImage,Images,FileUp,FileType,Trash2,ArrowUpDown,Stamp,Hash,Info,Type,Scaling,Crop,FlipHorizontal2,Contrast,SunMedium,RefreshCw} from 'lucide-react';
import {tools,render,Tool,Opts,Out} from './tools';
import './index.css';
import {words,toolHi,pages,tr,Lang} from './i18n';

const read=(k:string,d:string)=>{try{return localStorage.getItem(k)??d}catch{return d}};
const save=(k:string,v:string)=>{try{localStorage.setItem(k,v)}catch{}};
const size=(n:number)=>n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';
const fits=(t:Tool,f:File)=>t.accept.split(',').some(e=>f.name.toLowerCase().endsWith(e));
const CONTACT_EMAIL=''; // put your public email here

type T=typeof words.en;
const icons=[Combine,Scissors,Minimize2,RotateCw,FileImage,Images,FileUp,FileUp,Trash2,ArrowUpDown,Stamp,Hash,Info,Type,Printer,Minimize2,Scaling,RefreshCw,RefreshCw,RefreshCw,Crop,RotateCw,FlipHorizontal2,Contrast,SunMedium];
const label=(x:Tool,l:Lang):[string,string]=>l==='hi'?toolHi[x.id]:[x.name,x.desc];

const Logo = () => (
  <span className="flex items-center gap-3 text-xl font-extrabold tracking-tight text-[#10243E] dark:text-white">
    <img
      src="/logo.svg.jpeg"
      alt="SHRURIT Logo"
      className="h-11 w-11 object-contain"
    />
    <span>SHRURIT</span>
  </span>
);
function Grid({items,lang}:{items:Tool[];lang:Lang}){return <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(x=>{const Icon=icons[tools.indexOf(x)]??FileType;const[n,d]=label(x,lang);return <a key={x.id} href={'#'+x.id} className="card lift flex gap-4"><span className="h-11 w-11 shrink-0 rounded-xl bg-[#EFF6FF] p-2.5 text-[#2563EB] dark:bg-white/10"><Icon size={24}/></span><span><b className="block">{n}</b><span className="text-sm">{d}</span></span></a>})}</div>}

function Drop({t,accept,multi,onFiles}:{t:T;accept:string;multi?:boolean;onFiles:(f:File[])=>void}){return <label onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();onFiles([...e.dataTransfer.files])}} className="card flex cursor-pointer flex-col items-center gap-3 !border-2 !border-dashed !border-[#2563EB]/50 text-center focus-within:ring-4 ring-[#7555D9]/40"><Upload className="text-[#2563EB]"/><span>{t.drop}</span><span className="btn">{t.choose}</span><small>{t.formats}: {accept.replaceAll('.','').toUpperCase().replaceAll(',',', ')} ({t.limit})</small><input type="file" className="sr-only" accept={accept} multiple={multi} onChange={e=>{onFiles([...e.target.files!]);e.target.value=''}}/></label>}

function Preview({file}:{file:File}){const[src,set]=useState('');useEffect(()=>{let url='',live=true;if(file.type.startsWith('image/')){url=URL.createObjectURL(file);set(url)}else if(/\.pdf$/i.test(file.name))render(file,.3,async c=>{if(live)set(c.toDataURL())},1).catch(()=>{});return()=>{live=false;if(url)URL.revokeObjectURL(url)}},[file]);return src?<img src={src} alt={'Preview of '+file.name} className="h-24 rounded border"/>:null}

function ToolPage({tool,lang,initial}:{tool:Tool;lang:Lang;initial:File[]}){
 const t=words[lang],[name,desc]=label(tool,lang);
 const[files,setFiles]=useState<File[]>(initial);
 const[opts,setOpts]=useState<Opts>(()=>Object.fromEntries((tool.fields??[]).map(f=>[f[0],f[2]])));
 const[out,setOut]=useState<(Out&{url:string})|null>(null);
 const[err,setErr]=useState('');const[busy,setBusy]=useState(false);const[prog,setProg]=useState(0);
 const[auto,setAuto]=useState(read('auto','1')==='1');const link=useRef<HTMLAnchorElement>(null);
 useEffect(()=>()=>{if(out)URL.revokeObjectURL(out.url)},[out]);
 useEffect(()=>{if(out&&auto&&!['print-pdf','pdf-info'].includes(tool.id))link.current?.click()},[out]);
 const add=(list:File[])=>{setOut(null);setErr('');const bad=list.find(f=>!fits(tool,f)||f.size>50*1048576||!f.size);if(bad)return setErr(`${bad.name}: ${t.bad} ${tool.accept}`);setFiles(tool.multi?[...files,...list]:list.slice(0,1))};
 const run=async()=>{setErr('');setOut(null);if(!files.length&&tool.id!=='text-to-pdf')return setErr(t.add);setBusy(true);setProg(0);try{const r=await tool.run(files,opts,setProg);if(r)setOut({...r,url:URL.createObjectURL(r.blob)})}catch(e){setErr(e instanceof Error?(lang==='hi'&&tr(lang,e.message)===e.message?t.fail:e.message):t.fail)}setBusy(false)};
 const print=()=>{const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0';f.src=out!.url;f.onload=()=>f.contentWindow?.print();document.body.append(f)};
 const total=files.reduce((a,f)=>a+f.size,0);
 return <section className="mx-auto max-w-2xl space-y-4">
  <h1 className="text-3xl font-bold">{name}</h1><p>{desc}</p>
  <Drop t={t} accept={tool.accept} multi={tool.multi} onFiles={add}/>
  {files.map((f,i)=><div key={i} className="card flex items-center gap-3"><Preview file={f}/><span className="min-w-0 break-all">{f.name} ({size(f.size)})</span><button className="alt ml-auto" disabled={busy} aria-label={t.remove+' '+f.name} onClick={()=>{setFiles(files.filter((_,j)=>j!==i));setOut(null);setErr('')}}><X size={16}/>{t.remove}</button></div>)}
  {tool.fields?.map(([k,cap,,choices])=><label key={k} className="block">{tr(lang,cap)}{choices?<select className="field" value={opts[k]} onChange={e=>setOpts({...opts,[k]:e.target.value})}>{choices.split(',').map(c=><option key={c} value={c}>{tr(lang,c)}</option>)}</select>:k==='text'&&tool.id==='text-to-pdf'?<textarea rows={8} className="field" value={opts[k]} onChange={e=>setOpts({...opts,[k]:e.target.value})}/>:<input className="field" value={opts[k]} onChange={e=>setOpts({...opts,[k]:e.target.value})}/>}</label>)}
  <label className="flex gap-2"><input type="checkbox" checked={auto} onChange={e=>{setAuto(e.target.checked);save('auto',e.target.checked?'1':'0')}}/>{t.auto}</label>
  <div className="flex gap-3"><button className="btn" disabled={busy} onClick={run}><Zap size={16}/>{t.run}</button><button className="btn" disabled={busy} onClick={()=>{setFiles([]);setOut(null);setErr('')}}><X size={16}/>{t.clear}</button></div>
  {busy&&<p role="status">{t.busy}</p>}
  {busy&&<progress className="w-full" value={prog||undefined}/>}
  {err&&<p role="alert" className="text-red-500">{tr(lang,err)}</p>}
  {out&&<div role="status" className="card space-y-2"><b>{t.done}</b>{out.note&&<p className="whitespace-pre-line">{tr(lang,out.note)}</p>}{total>0&&<p>{t.before}: {size(total)}. {t.after}: {size(out.blob.size)}.</p>}<div className="flex flex-wrap gap-3"><a ref={link} className="btn" href={out.url} download={out.name}><Download size={16}/>{t.dl}</a>{tool.id==='print-pdf'&&<><button className="btn" onClick={print}><Printer size={16}/>{t.print}</button><a className="btn" href={out.url} target="_blank">{t.open}</a></>}</div></div>}
 </section>}

function App(){
 const[route,setRoute]=useState(location.hash.slice(1));
 const[dark,setDark]=useState(read('theme','')==='dark');
 const[lang,setLang]=useState<Lang>(read('lang','en')==='hi'?'hi':'en');
 const[q,setQ]=useState('');const[picked,setPicked]=useState<File[]>([]);
 const t=words[lang],info=pages[lang],tool=tools.find(x=>x.id===route);
 useEffect(()=>{const f=()=>{setRoute(location.hash.slice(1));scrollTo(0,0)};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
 useEffect(()=>{document.documentElement.classList.toggle('dark',dark);save('theme',dark?'dark':'light')},[dark]);
 useEffect(()=>{document.documentElement.lang=lang;save('lang',lang)},[lang]);
 useEffect(()=>{document.title=(tool?label(tool,lang)[0]:info[route]?.[0]??'Smart Tools. Smarter Solutions.')+' | SHRURIT';document.querySelector('meta[name=description]')?.setAttribute('content',tool?label(tool,lang)[1]:t.sub);if(tool){save('recent',[tool.id,...read('recent','').split(',').filter(i=>i&&i!==tool.id)].slice(0,3).join(','))}else setPicked([])},[route]);
 useEffect(()=>{document.title=(tool?label(tool,lang)[0]:info[route]?.[0]??'Smart Tools. Smarter Solutions.')+' | SHRURIT'},[lang]);
 const of=(c:string)=>tools.filter(x=>x.cat===c);
 const found=tools.filter(x=>(x.name+x.desc+toolHi[x.id].join('')).toLowerCase().includes(q.toLowerCase()));
 const recent=read('recent','').split(',').flatMap(i=>tools.filter(x=>x.id===i));
 const H=({children}:{children:string})=><h2 className="mt-16 mb-5 text-2xl font-bold">{children}</h2>;
 const G=({items}:{items:Tool[]})=><Grid items={items} lang={lang}/>;
 const nav=[['',t.home],['pdf-tools',t.pdf],['image-tools',t.image],['about',t.about],['contact',t.contact]];
 const matches=tools.filter(x=>picked.every(f=>fits(x,f))&&(x.multi||picked.length===1));
 return <div className="min-h-screen">
  <header className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-white/95 dark:border-white/10 dark:bg-[#10243E]"><nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
   <a href="#" className="mr-auto" aria-label="SHRURIT"><Logo/></a>
   <div className="order-last flex w-full gap-5 overflow-x-auto whitespace-nowrap text-sm font-medium lg:order-none lg:w-auto">{nav.map(([h,n])=><a key={h} href={'#'+h} aria-current={route===h?'page':undefined} className="hover:text-[#2563EB] aria-[current=page]:text-[#2563EB]">{n}</a>)}</div>
   <button className="alt" onClick={()=>setLang(lang==='en'?'hi':'en')}>{lang==='en'?'हिन्दी':'English'}</button>
   <button className="alt" aria-label={t.dark} onClick={()=>setDark(!dark)}>{dark?<Sun size={20}/>:<Moon size={20}/>}</button></nav></header>
  <main className="mx-auto max-w-6xl px-4 py-10">
  {tool?<ToolPage key={tool.id} tool={tool} lang={lang} initial={picked.filter(f=>fits(tool,f))}/>
  :route==='pdf-tools'||route==='image-tools'?<><h1 className="mb-6 text-3xl font-bold">{route==='pdf-tools'?t.pdf:t.image}</h1><G items={of(route.split('-')[0])}/></>
  :route==='faq'?<><h1 className="mb-6 text-3xl font-bold">{t.faq}</h1><Faq text={info.faq[1]}/></>
  :info[route]?<article className="mx-auto max-w-prose"><h1 className="mb-4 text-3xl font-bold">{info[route][0]}</h1><p className="whitespace-pre-line leading-7">{route==='contact'&&CONTACT_EMAIL?CONTACT_EMAIL:info[route][1]}</p>{route==='contact'&&CONTACT_EMAIL&&<a className="btn mt-4" href={'mailto:'+CONTACT_EMAIL}>{t.email}</a>}</article>
  :<>
   <div className="rounded-3xl bg-gradient-to-br from-[#EFF6FF] via-white to-[#7555D9]/10 px-4 py-12 text-center dark:from-[#10243E] dark:via-[#10243E] sm:px-12"><h1 className="mx-auto max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">{t.hero}</h1><p className="my-4 text-lg">{t.sub}</p><div className="mx-auto max-w-2xl space-y-4"><input type="search" aria-label={t.search} placeholder={t.search} className="field text-lg" value={q} onChange={e=>setQ(e.target.value)}/><Drop t={t} accept=".pdf,.jpg,.jpeg,.png,.webp,.txt" multi onFiles={setPicked}/><a className="btn" href="#pdf-tools">{t.start}</a></div></div>
   {picked.length>0&&<><H>{picked.map(f=>f.name).join(', ')}</H><button className="alt mb-4" onClick={()=>setPicked([])}><X size={16}/>{t.clear}</button><G items={matches}/>{!matches.length&&<p role="alert">{t.mix}</p>}</>}
   {q?<><H>{t.search}</H><G items={found}/>{!found.length&&<p>{t.none}</p>}</>:<>
    {recent.length>0&&<><H>{t.recent}</H><G items={recent}/></>}
    <H>{t.popular}</H><G items={tools.filter(x=>['merge-pdf','compress-pdf','jpg-to-pdf','split-pdf','pdf-to-jpg','rotate-pdf'].includes(x.id))}/>
    <H>{t.all}</H><G items={of('pdf')}/><H>{t.image}</H><G items={of('image')}/>
    {[[t.why,t.whys],[t.how,t.steps]].map(([h,list],n)=><div key={n}><H>{h as string}</H><ol className="grid gap-4 sm:grid-cols-3">{(list as string[]).map((x,i)=><li key={x} className="card">{n===1&&<span className="mr-2 font-bold text-[#7555D9]">{i+1}</span>}{x}</li>)}</ol></div>)}
    <H>{t.faq}</H><Faq text={info.faq[1]}/>
    <H>{t.articles}</H><a className="card lift block" href="#blog"><b>{info.blog[0]}</b><p className="line-clamp-2">{info.blog[1]}</p></a>
   </>}
  </>}
  </main>
  <footer className="mt-16 bg-[#10243E] px-4 py-10 text-center text-slate-300"><p className="text-xl font-extrabold text-white">SHRURIT</p><p>Smart Tools. Smarter Solutions.</p><div className="mt-5 flex flex-wrap justify-center gap-4 text-sm">{[...nav.slice(1,3),...Object.keys(info).map(k=>[k,info[k][0]])].map(([h,n])=><a key={h} href={'#'+h} className="hover:text-white">{n}</a>)}</div></footer>
 </div>}
function Faq({text}:{text:string}){return <>{text.split('\n').map(l=>{const[a,b]=l.split(' | ');return <details key={a} className="card mb-3"><summary className="cursor-pointer font-semibold">{a}</summary><p className="mt-2">{b}</p></details>})}</>}
createRoot(document.getElementById('root')!).render(<App/>);
