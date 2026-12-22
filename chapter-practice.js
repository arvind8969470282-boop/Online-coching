/* Bulk chapter MCQ tools: import many questions and many sets in one paste. */
(function(){
 let activeSetIndex=-1, activeQuestions=[];
 const escQ=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function currentChapter(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=s&&s.chapters.find(x=>x.name===activeChapterName);
  if(ch)ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];
  return ch;
 }
 function normalizedSet(p){return typeof p==='string'?{name:p,questions:[]}:p;}
 function makeOverlay(title,help,placeholder,button,onSave){
  const old=document.getElementById('bulkMcqOverlay');if(old)old.remove();
  const wrap=document.createElement('div');wrap.id='bulkMcqOverlay';
  wrap.style.cssText='position:fixed;inset:0;background:#0009;z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px';
  wrap.innerHTML='<div style="background:white;color:#172033;border-radius:16px;padding:18px;width:min(700px,100%);max-height:90vh;overflow:auto"><h2 style="margin:0 0 8px">'+title+'</h2><p style="font-size:14px;color:#667085">'+help+'</p><textarea id="bulkMcqText" rows="12" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #aab4c5;border-radius:10px;font-size:14px" placeholder="'+placeholder+'"></textarea><p id="bulkMcqError" style="color:#b42318;font-size:13px"></p><div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" id="bulkMcqCancel" class="btn ghost">Cancel</button><button type="button" id="bulkMcqSave" class="btn">'+button+'</button></div></div>';
  document.body.appendChild(wrap);
  wrap.querySelector('#bulkMcqCancel').onclick=()=>wrap.remove();
  wrap.querySelector('#bulkMcqSave').onclick=()=>{
   const raw=wrap.querySelector('#bulkMcqText').value.trim();
   if(!raw){wrap.querySelector('#bulkMcqError').textContent='कम-से-कम एक प्रश्न लिखें।';return}
   try{onSave(raw);wrap.remove()}catch(e){wrap.querySelector('#bulkMcqError').textContent=e.message||'Format सही नहीं है।'}
  };
 }
 function parseQuestion(line,lineNo){
  const p=line.split('|').map(x=>x.trim());
  if(p.length<6||p.length>7||p.slice(0,5).some(x=>!x)||!['1','2','3','4'].includes(p[5]))
   throw new Error('लाइन '+lineNo+' गलत है। Format: प्रश्न | A | B | C | D | सही विकल्प 1-4 | व्याख्या');
  return {q:p[0],o:p.slice(1,5),a:Number(p[5])-1,e:p[6]||''};
 }
 window.addPracticeSet=function(){
  const ch=currentChapter();if(!ch)return;
  const name=prompt('Practice Set का नाम लिखें');if(!name||!name.trim())return;
  makeOverlay('एक साथ MCQ जोड़ें','हर प्रश्न अलग लाइन में लिखें: प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | सही विकल्प (1-4) | व्याख्या','प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | 2 | व्याख्या','Save Set + MCQs',raw=>{
   const lines=raw.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),questions=lines.map((line,i)=>parseQuestion(line,i+1));
   ch.practiceSets.push({name:name.trim(),questions});saveSaved();render();toast(questions.length+' MCQ एक साथ सेव हुए');
  });
 };
 window.addQuestionsToSet=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  makeOverlay('एक साथ MCQ जोड़ें','हर प्रश्न अलग लाइन में लिखें: प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | सही विकल्प (1-4) | व्याख्या','प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | 2 | व्याख्या','Save MCQs',raw=>{
   const lines=raw.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),questions=lines.map((line,j)=>parseQuestion(line,j+1));
   set.questions=(Array.isArray(set.questions)?set.questions:[]).concat(questions);ch.practiceSets[i]=set;saveSaved();render();toast(questions.length+' MCQ एक साथ जोड़ दिए गए');
  });
 };
 window.addManyPracticeSets=function(){
  const ch=currentChapter();if(!ch)return;
  makeOverlay('कई Sets और MCQ एक साथ जोड़ें','हर नए set की शुरुआत #SET: नाम से करें। उसके नीचे उस set के प्रश्न अलग-अलग लाइन में लिखें। सभी set एक ही बार में बनेंगे।','उदाहरण:\\n#SET: गणित टेस्ट 1\\nप्रश्न 1 | A | B | C | D | 2 | व्याख्या\\nप्रश्न 2 | A | B | C | D | 1 | व्याख्या\\n#SET: गणित टेस्ट 2\\nप्रश्न 1 | A | B | C | D | 3 | व्याख्या','सभी Sets सेव करें',raw=>{
   const lines=raw.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),groups=[];let current=null;
   lines.forEach((line,i)=>{
    if(/^#SET\\s*:/i.test(line)){
     const name=line.replace(/^#SET\\s*:/i,'').trim();if(!name)throw new Error('लाइन '+(i+1)+': #SET के बाद नाम लिखें।');
     current={name,questions:[]};groups.push(current);
    }else{
     if(!current)throw new Error('पहले #SET: Set का नाम लिखें।');
     current.questions.push(parseQuestion(line,i+1));
    }
   });
   if(!groups.length)throw new Error('कम-से-कम एक #SET: नाम जोड़ें।');
   if(groups.some(g=>!g.questions.length))throw new Error('हर set में कम-से-कम एक MCQ होना चाहिए।');
   ch.practiceSets.push(...groups);saveSaved();render();toast(groups.length+' Sets और '+groups.reduce((n,g)=>n+g.questions.length,0)+' MCQ सेव हुए');
  });
 };
 window.openChapterPractice=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  if(!Array.isArray(set.questions)||!set.questions.length){toast('इस set में अभी MCQ नहीं हैं।');return}
  activeSetIndex=i;activeQuestions=set.questions;page='Chapter Practice';renderNav();render();
 };
 function chapterPracticePage(){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[activeSetIndex]);if(!set)return '<div class="card">Practice set नहीं मिला।</div>';
  return '<div class="welcome"><div><button class="btn ghost" onclick="page=\\'Chapter Detail\\';render()">← Back to Chapter</button><h1>'+escQ(set.name)+'</h1><div class="muted">'+activeQuestions.length+' MCQ · सभी प्रश्न हल करके Submit करें</div></div></div><form id="chapterPracticeForm" class="card">'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+escQ(q.q)+'</b>'+q.o.map((o,j)=>'<label class="option"><input type="radio" name="cp'+i+'" value="'+j+'" required> '+escQ(o)+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Submit Test</button></form><div id="chapterPracticeResult"></div>';
 }
 chapterDetailPage=function(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=currentChapter();if(!ch)return subjectDetailPage();
  ch.materials=Array.isArray(ch.materials)?ch.materials:[];const canEdit=role!=='Student';
  const sets=ch.practiceSets.map((p,i)=>{const obj=normalizedSet(p),n=Array.isArray(obj.questions)?obj.questions.length:0;return '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>'+escQ(obj.name)+'</b><div class="muted">'+n+' MCQ</div></div>'+(n?'<button class="btn secondary" onclick="openChapterPractice('+i+')">Open Test</button>':(canEdit?'<button class="btn secondary" onclick="addQuestionsToSet('+i+')">प्रश्न जोड़ें</button>':'<span class="muted">प्रश्न उपलब्ध नहीं</span>'))+'</div>'}).join('');
  return '<div class="welcome"><div><button class="btn ghost" onclick="openSubject(c.subjects.indexOf(s))">← Back to Chapters</button><h1>'+escQ(ch.name)+'</h1><div class="muted">'+escQ(s.name)+' · '+escQ(c.cls)+'</div></div></div><div class="coursegrid"><div class="card"><h2>📚 Study Materials</h2>'+(ch.materials.length?ch.materials.map(m=>'<p>• '+escQ(m)+'</p>').join(''):'<p class="muted">अभी material नहीं जोड़ा गया।</p>')+(canEdit?'<button class="btn secondary" onclick="addChapterMaterial()">＋ Add Material title</button>':'')+'</div><div class="card"><h2>✍️ Practice Sets</h2>'+(sets||'<p class="muted">अभी practice set नहीं जोड़ा गया।</p>')+(canEdit?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn secondary" onclick="addPracticeSet()">＋ Add One Set</button><button class="btn" onclick="addManyPracticeSets()">＋ कई Sets + MCQs एक साथ</button></div>':'')+'</div></div><div class="notice">एक ही बार में कई Practice Sets और जितने चाहें MCQ paste करके सेव करें।</div>';
 };
 const oldPageContent=pageContent;pageContent=function(){if(page==='Chapter Practice')return chapterPracticePage();return oldPageContent()};
 const oldRender=render;render=function(){oldRender();if(page==='Chapter Practice'){const f=document.getElementById('chapterPracticeForm');if(f)f.onsubmit=e=>{e.preventDefault();const d=new FormData(f);let score=0;activeQuestions.forEach((q,i)=>{if(Number(d.get('cp'+i))===q.a)score++});const pct=Math.round(score/activeQuestions.length*100);document.getElementById('chapterPracticeResult').innerHTML='<div class="card" style="margin-top:14px"><h2>आपका Result: '+score+'/'+activeQuestions.length+' ('+pct+'%)</h2>'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+escQ(q.q)+'</b><p>सही उत्तर: '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'</div>'}};
 };
})();