// Turns uploaded files, zips and folders into plain text that Claude can read.
{
const TEXT=/\.(txt|md|markdown|rst|tex|json|toml|ya?ml|py|ipynb|js|jsx|ts|tsx|mjs|java|kt|swift|c|h|cc|cpp|hpp|cs|go|rs|rb|php|html?|css|scss|sql|r|m|scala|dart|vue|svelte|sh|gradle|xml|ino|csv)$/i;
const BARE=/(^|\/)(readme|dockerfile|makefile|gemfile|procfile)$/i;
const SKIP=/(^|\/)(node_modules|\.git|\.venv|venv|env|__pycache__|dist|build|target|vendor|\.next|\.idea|\.vscode|coverage|__MACOSX)\/|(^|\/)\.env|(^|\/)\.DS_Store|lock\.(json|yaml)$|\.lock$|\.min\.(js|css)$|(secret|credential|id_rsa|\.pem|\.key$)/i;
const README=/(^|\/)readme[^/]*$/i;
const MANIFEST=/(^|\/)(package\.json|requirements\.txt|pyproject\.toml|pom\.xml|build\.gradle|cargo\.toml|go\.mod|pubspec\.yaml|composer\.json|gemfile|dockerfile)$/i;
const PARTS=/^(frontend|backend|client|server|api|src|app|web|ui|docs|tests?|lib|assets|public|data|notebooks|models?)$/i;
const DOC=/\.(md|markdown|txt|rst|pdf|docx)$/i;
const LIMIT=24000,WHOLE=150000;
// Size limits, so a hostile or broken file can't freeze the page.
const MAX_FILE=40e6,MAX_ENTRY=8e6,MAX_ENTRIES=20000;
// Passwords and keys written inside code or notes are blanked before anything is stored or sent to Claude.
const HIDE=[[/-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----[\s\S]{0,9000}?(-----END [A-Z ]{0,30}PRIVATE KEY-----|$)/g,'[hidden]'],
  [/\b(sk-[\w-]{20,200}|sk_(live|test)_\w{16,200}|gh[pousr]_\w{30,200}|github_pat_\w{30,200}|(AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{35}|xox[abeprs]-[\w-]{10,200}|hf_\w{30,100}|eyJ[\w-]{10,2000}\.[\w-]{10,2000}\.[\w-]{10,500})/g,'[hidden]'],
  [/(\b[a-z][a-z0-9+]{1,20}:\/\/[^\s:@\/]{0,100}:)[^\s@\/]{1,200}@/gi,'$1[hidden]@'],
  [/((?:password|passwd|pwd|secret|api_?-?key|access_?-?key|private_?-?key|token)["']?[ \t]{0,5}[:=][ \t]{0,5}(["']))[^"'\s]{6,300}\2/gi,'$1[hidden]$2'],
  [/^([ \t]{0,20}(?:export[ \t]{1,5})?[A-Z0-9_]{0,60}(?:PASSWORD|SECRET|API_KEY|ACCESS_KEY|PRIVATE_KEY|TOKEN)[ \t]{0,5}=[ \t]{0,5})[^\s"']{6,300}/gm,'$1[hidden]']];
const scrub=t=>HIDE.reduce((s,[re,to])=>s.replace(re,to),String(t??''));
const big=f=>f.size>MAX_FILE;

pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

async function pdfText(buf){
  const pdf=await pdfjsLib.getDocument({data:buf,isEvalSupported:false}).promise;let out='';
  for(let i=1;i<=Math.min(pdf.numPages,30);i++){
    const c=await(await pdf.getPage(i)).getTextContent();
    out+=c.items.map(t=>t.str+(t.hasEOL?'\n':'')).join('')+'\n';
  }
  return out;
}
const canRead=n=>TEXT.test(n)||BARE.test(n)||/\.(pdf|docx)$/i.test(n);
async function bufText(name,buf){
  if(/\.pdf$/i.test(name))return pdfText(buf);
  if(/\.docx$/i.test(name))return(await mammoth.extractRawText({arrayBuffer:buf})).value;
  let t=new TextDecoder().decode(buf);
  if(/\.ipynb$/i.test(name))try{t=JSON.parse(t).cells.map(c=>[].concat(c.source).join('')).join('\n\n')}catch{}
  return t;
}
// One document: a job description or an old resume.
async function readDoc(file){
  if(big(file))throw Error('That file is over 40 MB. Use a smaller copy, or paste the text.');
  if(!canRead(file.name))throw Error('That file type can’t be read. Use PDF, Word (.docx) or text, or paste the text.');
  let t;try{t=await bufText(file.name,await file.arrayBuffer())}catch{throw Error('That file couldn’t be opened. Try another copy, or paste the text.')}
  t=t.replace(/\0/g,'').trim();
  if(t.length<30)throw Error('No text was found in that file. If it’s a scan or a picture, paste the text instead.');
  return scrub(t);
}
const depth=p=>p.split('/').length;
const rank=p=>README.test(p)?0:/\.(pdf|docx)$/i.test(p)?2:MANIFEST.test(p)?1:/\.(md|txt|rst)$/i.test(p)?3:/(test|spec|config)/i.test(p)?6:/\.(json|xml|csv|ya?ml|css|scss)$/i.test(p)?7:4;
// The README and dependency lists first, then as much of the code as fits.
async function digest(entries){
  const list=entries.filter(e=>!SKIP.test(e.path)&&canRead(e.path)).sort((a,b)=>rank(a.path)-rank(b.path)||depth(a.path)-depth(b.path)||a.path.localeCompare(b.path));
  let out='Files: '+list.slice(0,80).map(e=>e.path).join(', ')+'\n',n=0;
  for(const e of list){
    if(out.length>=LIMIT||n>=40)break;
    let t;try{t=(await bufText(e.path,await e.buf())).replace(/\0/g,'').trim()}catch{continue}
    if(!t)continue;n++;
    out+='\n=== '+e.path+' ===\n'+t.slice(0,rank(e.path)<3?9000:3500)+'\n';
  }
  return n?out.slice(0,LIMIT):'';
}
// A folder of several projects becomes several projects.
function split(name,entries){
  entries=entries.filter(e=>!SKIP.test(e.path));
  const tops=()=>[...new Set(entries.map(e=>e.path.split('/')[0]))];
  while(entries.length&&tops().length===1&&entries.every(e=>e.path.includes('/'))){name=tops()[0];entries=entries.map(e=>({...e,path:e.path.slice(name.length+1)}))}
  const root=entries.filter(e=>!e.path.includes('/')),dirs=[...new Set(entries.filter(e=>e.path.includes('/')).map(e=>e.path.split('/')[0]))];
  const own=d=>entries.some(e=>e.path.startsWith(d+'/')&&(README.test(e.path)||MANIFEST.test(e.path)));
  if(dirs.length>1&&!root.some(e=>README.test(e.path)||MANIFEST.test(e.path))&&!dirs.some(d=>PARTS.test(d))&&dirs.filter(own).length>1)
    return dirs.map(d=>({name:d,alone:true,entries:entries.filter(e=>e.path.startsWith(d+'/')).map(e=>({...e,path:e.path.slice(d.length+1)}))}));
  // Loose write-ups side by side, with no code among them, are one project each.
  if(!dirs.length&&root.length>1&&root.every(e=>DOC.test(e.path)))return root.map(e=>({name:e.path.replace(/\.[^.]+$/,''),entries:[e]}));
  return[{name,entries}];
}
// Files in, [{name, text, doc}] out. doc marks a lone write-up, kept whole because it may cover several projects. Loose files are one project each; a chosen folder is grouped.
async function readProjects(files,folder){
  const out=[],bad=[],groups=[];
  files=files.filter(f=>!big(f)||!bad.push(f.name+' (over 40 MB)'));
  if(folder)groups.push(...split('Project',files.map(f=>({path:f.webkitRelativePath||f.name,buf:()=>f.arrayBuffer()}))));
  else for(const f of files){
    if(/\.zip$/i.test(f.name))try{
      const z=await JSZip.loadAsync(await f.arrayBuffer());
      groups.push(...split(f.name.replace(/\.zip$/i,''),Object.values(z.files).slice(0,MAX_ENTRIES).filter(e=>!e.dir&&!(e._data?.uncompressedSize>MAX_ENTRY)).map(e=>({path:e.name,buf:()=>e.async('arraybuffer')}))));
    }catch{bad.push(f.name)}
    else if(canRead(f.name))groups.push({name:f.name.replace(/\.[^.]+$/,''),entries:[{path:f.name,buf:()=>f.arrayBuffer()}]});
    else bad.push(f.name);
  }
  for(const g of groups){
    const read=g.entries.filter(e=>!SKIP.test(e.path)&&canRead(e.path)),doc=read.length===1&&DOC.test(read[0].path);let text='';
    if(doc)try{text=(await bufText(read[0].path,await read[0].buf())).replace(/\0/g,'').trim().slice(0,WHOLE)}catch{}
    else text=await digest(g.entries);
    text=scrub(text);text?out.push({name:g.name,text,doc:doc&&!g.alone}):bad.push(g.name);
  }
  return{out,bad};
}
window.Files={scrub,readDoc,readProjects};
}
