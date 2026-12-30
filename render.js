// One resume object in; a PDF (jsPDF, Computer Modern) and matching LaTeX source out.
{
const OK=/[^\n\x20-\x7e\xa0-\u017f\u2010-\u2015\u2018-\u201e\u2022\u2026\u20ac\u2122\u2190-\u2193\u2212\u2264\u2265]/g;
const clean=s=>String(s??'').slice(0,4000).normalize('NFC').replace(/[\u2000-\u200a\u202f\xa0]/g,' ').replace(/\ufb01/g,'fi').replace(/\ufb02/g,'fl').replace(/\u2011/g,'-').replace(OK,'').replace(/\s+/g,' ').trim();
const url=s=>{s=clean(s);if(/^https?:\/\/\S+$/i.test(s))return s;if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return'mailto:'+s;if(/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s))return'https://'+s;return''};
const show=s=>clean(s).replace(/^https?:\/\/(www\.)?/i,'').replace(/\/$/,'');
const PAPER={a4:[595.28,841.89],letter:[612,792]};
const has=x=>x&&x.length;

// Sections in print order, as neutral blocks that both outputs draw.
function blocks(r){
  const B=[];
  const sum=clean(r.summary)&&{title:'Summary',key:'sum',items:[{text:[[clean(r.summary),'normal']]}]};
  const skills=has(r.skills)&&{title:'Skills',key:'skills',items:r.skills.filter(g=>has(g.items)).map(g=>({text:[...(clean(g.group)?[[clean(g.group)+':','bold']]:[]),[g.items.map(clean).filter(Boolean).join(', '),'normal']]}))};
  const exp=has(r.experience)&&{title:'Experience',key:'experience',list:true,items:r.experience.map(e=>({head:[[clean(e.role),'bold'],[clean([e.company,e.location].filter(Boolean).join(', ')),'normal']],right:clean(e.dates),bullets:(e.bullets||[]).map(clean).filter(Boolean)}))};
  const proj=has(r.projects)&&{title:'Projects',key:'projects',list:true,items:r.projects.map(p=>({head:[[clean(p.name),'bold'],[(p.tech||[]).map(clean).filter(Boolean).join(', '),'italic']],right:clean(p.date),link:p.link,bullets:(p.bullets||[]).map(clean).filter(Boolean)}))};
  const edu=has(r.education)&&{title:'Education',items:r.education.map(e=>({head:[[clean(e.school),'bold'],[clean(e.degree),'normal']],right:clean(e.dates),bullets:[],after:clean(e.detail)}))};
  const lead=has(r.leadership)&&{title:'Leadership and teamwork',key:'lead',items:[{bullets:r.leadership.map(clean).filter(Boolean)}]};
  const ext=has(r.extras)&&{title:'Certifications and achievements',items:[{bullets:r.extras.map(clean).filter(Boolean)}]};
  for(const b of exp?[sum,skills,exp,proj,lead,edu,ext]:[sum,edu,skills,proj,lead,ext])if(b&&b.items.length)B.push(b);
  return B;
}

function draw(doc,r,s,dry,[W,H]){
  const zones=[],M=44,sz=10.4*s,lh=sz*1.25,w=W-2*M;let y=M;
  const font=(st,z=sz)=>{doc.setFont('CMU',st);doc.setFontSize(z)};
  const wide=(t,st,z)=>{font(st,z);return doc.getTextWidth(t)};
  const text=(t,x,st,z=sz,link)=>{if(dry||!t)return;font(st,z);doc.text(t,x,y);if(link)doc.link(x,y-z*.8,wide(t,st,z),z*1.05,{url:link})};
  // Wraps styled runs into lines and draws each line's same-style words as one string.
  const para=(runs,x,max,firstMax=max,link)=>{
    const words=runs.flatMap(([t,st])=>t.split(' ').filter(Boolean).map(t=>[t,st]));
    let line=[],lw=0,first=true;
    const flush=()=>{y+=lh;let cx=x,i=0;while(i<line.length){const st=line[i][1];let t=line[i++][0];while(i<line.length&&line[i][1]===st)t+=' '+line[i++][0];if(i<line.length)t+=' ';text(t,cx,st,sz,st==='bold'&&link);cx+=wide(t,st)}line=[];lw=0;first=false};
    for(const[t,st]of words){const a=wide(t,st),sp=line.length?wide(' ',st):0;if(line.length&&lw+sp+a>(first?firstMax:max)){flush();line.push([t,st]);lw=a}else{line.push([t,st]);lw+=sp+a}}
    if(line.length)flush();
  };
  const name=clean(r.name);
  if(name){const z=21*s;y+=z*.8;text(name,(W-wide(name,'normal',z))/2,'normal',z)}
  // Contact line, centred, wrapping between items.
  let row=[];const sep='  |  ',ws=wide(sep,'normal');
  const putRow=()=>{if(!row.length)return;y+=lh*1.1;let x=(W-row.reduce((a,c)=>a+wide(show(c),'normal'),0)-ws*(row.length-1))/2;row.forEach((c,i)=>{if(i){text(sep,x,'normal');x+=ws}text(show(c),x,'normal',sz,url(c));x+=wide(show(c),'normal')});row=[]};
  for(const c of(r.contact||[]).filter(c=>show(c))){if([...row,c].reduce((a,c)=>a+wide(show(c),'normal')+ws,0)>w)putRow();row.push(c)}putRow();
  y+=2*s;
  for(const b of blocks(r)){
    const top=y+lh*.3;y+=lh*1.45;const z=12.2*s;text(b.title,M,'bold',z);y+=4*s;
    if(!dry){doc.setLineWidth(.5);doc.line(M,y,W-M,y)}y+=1.5*s;
    b.items.forEach((it,i)=>{
      const y0=y;
      if(it.text)return para(it.text,M,w);
      if(it.head){
        if(i)y+=2.5*s;
        const rw=it.right?wide(it.right,'italic')+12:0,yr=y;
        const runs=it.head.filter(h=>h[0]);if(runs.length>1)runs[0]=[runs[0][0]+',',runs[0][1]];
        if(it.right&&!dry){y=yr+lh;text(it.right,W-M-rw+12,'italic');y=yr}
        para(runs,M,w-rw,w-rw,url(it.link));
        if(it.after)para([[it.after,'normal']],M,w);
      }
      for(const t of it.bullets){y+=lh;text('•',M+7*s,'normal');y-=lh;para([[t,'normal']],M+17*s,w-17*s)}
      if(b.list)zones.push({key:b.key+'.'+i,name:it.head[0][0],y0:y0+lh*.15,y1:y+lh*.3});
    });
    if(!b.list&&b.key)zones.push({key:b.key,name:b.title,y0:top,y1:y+lh*.3});
  }
  return dry?y+M-4:zones;
}
function pdf(r){
  const paper=PAPER[r.paper]||PAPER.a4,open=format=>{const d=new jspdf.jsPDF({unit:'pt',format,compress:true});for(const k of['normal','bold','italic']){d.addFileToVFS(k+'.ttf',CMU[k]);d.addFont(k+'.ttf','CMU',k)}return d};
  let doc=open(paper),size=paper;
  let s=1;while(s>.83&&draw(doc,r,s,true,size)>size[1])s-=.02;
  // Too long even at the smallest type: one taller page, never a page break.
  if(s<=.83){s=1;size=[paper[0],Math.ceil(draw(doc,r,s,true,paper))];doc=open(size)}
  const zones=draw(doc,r,s,false,size);
  doc.setProperties({title:clean(r.name)+' resume',author:clean(r.name)});
  return{doc,zones,scale:s,size,long:size!==paper};
}

const T={'\\':'\\textbackslash{}','{':'\\{','}':'\\}','$':'\\$','&':'\\&','#':'\\#','%':'\\%','_':'\\_','~':'\\textasciitilde{}','^':'\\textasciicircum{}','–':'--','—':'---','―':'---','‐':'-','‒':'--','“':"``",'”':"''",'„':'\\quotedblbase{}','‘':'`','’':"'",'‚':'\\quotesinglbase{}','‛':'`','•':'\\textbullet{}','…':'\\ldots{}','€':'\\texteuro{}','™':'\\texttrademark{}','←':'$\\leftarrow$','→':'$\\rightarrow$','↑':'$\\uparrow$','↓':'$\\downarrow$','−':'$-$','≤':'$\\leq$','≥':'$\\geq$','×':'$\\times$','÷':'$\\div$','±':'$\\pm$','°':'\\textdegree{}','·':'\\textperiodcentered{}','²':'$^2$','³':'$^3$','¹':'$^1$','µ':'$\\mu$','¬':'$\\neg$','"':'\\textquotedbl{}'};
const tex=s=>clean(s).replace(/--/g,'-\u0001-').replace(/[\\{}$&#%_~^–—―‐‒“”„‘’‚‛•…€™←→↑↓−≤≥×÷±°·²³¹µ¬"]/g,c=>T[c]).replace(/\u0001/g,'{}');
const texUrl=u=>encodeURI(decodeURISafe(u)).replace(/[%#&_]/g,'\\$&');
const decodeURISafe=u=>{try{return decodeURI(u)}catch{return u}};
const bul=b=>b.length?'\\begin{bullets}\n'+b.map(t=>'  \\item{} '+tex(t)).join('\n')+'\n\\end{bullets}\n':'';
const head=it=>{
  const h=it.head.filter(h=>h[0]).map(([t,st],i,a)=>{let x=tex(t)+(i===0&&a.length>1?',':'');x=st==='bold'?`\\textbf{${x}}`:st==='italic'?`\\textit{${x}}`:x;const u=i===0&&url(it.link);return u?`\\href{${texUrl(u)}}{${x}}`:x}).join(' ');
  return`\\entry{${h}}{${tex(it.right)}}\n`+(it.after?tex(it.after)+'\\par\n':'');
};
const block=it=>it.text?it.text.map(([t,st])=>st==='bold'?`\\textbf{${tex(t)}}`:tex(t)).join(' ')+'\\par\n':(it.head?head(it):'')+bul(it.bullets);
const projectTex=p=>block(blocks({projects:[p]})[0].items[0]).trim();
function latex(r,s=1,tall=0){
  const z=n=>(n*s).toFixed(1),contact=(r.contact||[]).filter(c=>show(c)).map(c=>{const u=url(c);return u?`\\href{${texUrl(u)}}{${tex(show(c))}}`:tex(show(c))}).join(' \\enspace|\\enspace{} ');
  return`% Compile with pdfLaTeX (Overleaf's default).
\\documentclass[10pt]{article}
\\usepackage[${tall?`paperwidth=${(PAPER[r.paper]||PAPER.a4)[0]}bp,paperheight=${Math.ceil(tall*1.03)}bp`:r.paper==='letter'?'letterpaper':'a4paper'},margin=44bp]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{lmodern,textcomp,titlesec,enumitem}
\\usepackage[hidelinks]{hyperref}
\\input{glyphtounicode}\\pdfgentounicode=1
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\raggedright
\\titleformat{\\section}{\\fontsize{${z(12.2)}}{${z(14.6)}}\\selectfont\\bfseries}{}{0pt}{}[\\vspace{-9pt}\\rule{\\linewidth}{0.5pt}\\vspace{-0.5pt}]
\\titlespacing*{\\section}{0pt}{${z(4)}pt}{0pt}
\\newlist{bullets}{itemize}{1}
\\setlist[bullets]{label=\\textbullet,leftmargin=17pt,nosep}
\\newlength{\\datewidth}
\\newcommand{\\entry}[2]{\\par\\settowidth{\\datewidth}{\\textit{#2}}\\begin{tabular*}{\\linewidth}[t]{@{}p{\\dimexpr\\linewidth-\\datewidth-12pt}@{\\extracolsep{\\fill}}r@{}}\\raggedright #1 & \\textit{#2}\\end{tabular*}\\par}

\\begin{document}
\\fontsize{${z(10.4)}}{${z(12.9)}}\\selectfont
\\begin{center}
{\\fontsize{${z(21)}}{${z(25)}}\\selectfont ${tex(r.name)}}\\\\[3pt]
${contact}
\\end{center}
${blocks(r).map(b=>`\n\\section*{${tex(b.title)}}\n${b.items.map(block).join('')}`).join('')}
\\end{document}
`;
}
window.Render={pdf,latex,projectTex,clean};
}
