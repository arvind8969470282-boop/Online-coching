/* Chapter-wise MCQ practice sets. Uses the existing course save/render functions. */
(function(){
 let activeSetIndex=-1, activeQuestions=[];
 const escQ=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function currentChapter(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=s&&s.chapters.find(x=>x.name===activeChapterName);
  if(ch){ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];}
  return ch;
 }
 function normalizedSet(p){return typeof p==='string'?{name:p,questions:[]}:p;}
 window.addPracticeSet=function(){
  const ch=currentChapter(); if(!ch)return;
  const name=prompt('Practice Set का नाम लिखें'); if(!name||!name.trim())return;
  const countRaw=prompt('कितने MCQ जोड़ने हैं? (1 से 50)', '5');
  if(countRaw===null)return;
  const count=Number(countRaw);
  if(!Number.isInteger(count)||count<1||count>50){toast('कृपया 1 से 50 के बीच सही संख्या लिखें');return;}
  const questions=[];
  for(let i=0;i<count;i++){
   const q=prompt((i+1)+'. प्रश्न लिखें'); if(q===null)return;
   if(!q.trim()){toast('प्रश्न खाली नहीं हो सकता');return;}
   const options=[];
   for(let j=0;j<4;j++){
    const v=prompt('विकल्प '+String.fromCharCode(65+j)+' लिखें');
    if(v===null)return;
    if(!v.trim()){toast('चारों विकल्प भरना जरूरी है; set सेव नहीं हुआ');return;}
    options.push(v.trim());
   }
   const raw=prompt('सही विकल्प का नंबर लिखें: 1, 2, 3 या 4','1');
   if(raw===null)return;
   const correct=Number(raw);
   if(![1,2,3,4].includes(correct)){toast('सही विकल्प 1 से 4 तक होना चाहिए');return;}
   const explanation=prompt('उत्तर की व्याख्या लिखें (वैकल्पिक)','')||'';
   questions.push({q:q.trim(),o:options,a:correct-1,e:explanation.trim()});
  }
  ch.practiceSets.push({name:name.trim(),questions});
  saveSaved();render();toast(questions.length+' MCQ वाला Practice Set सेव हुआ');
 };
 window.addQuestionsToSet=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  const rawCount=prompt('इस Practice Set में कितने MCQ जोड़ने हैं? (1 से 50)','5');
  if(rawCount===null)return;
  const count=Number(rawCount);
  if(!Number.isInteger(count)||count<1||count>50){toast('कृपया 1 से 50 के बीच संख्या लिखें');return;}
  const questions=Array.isArray(set.questions)?set.questions.slice():[];
  for(let k=0;k<count;k++){
   const q=prompt((questions.length+k+1)+'. प्रश्न लिखें');if(q===null)return;
   if(!q.trim()){toast('प्रश्न खाली नहीं हो सकता');return;}
   const options=[];
   for(let j=0;j<4;j++){const v=prompt('विकल्प '+String.fromCharCode(65+j)+' लिखें');if(v===null)return;if(!v.trim()){toast('चारों विकल्प भरना जरूरी है; कोई बदलाव सेव नहीं हुआ');return;}options.push(v.trim());}
   const raw=prompt('सही विकल्प का नंबर लिखें: 1, 2, 3 या 4','1');if(raw===null)return;
   const correct=Number(raw);if(![1,2,3,4].includes(correct)){toast('सही विकल्प 1 से 4 तक होना चाहिए');return;}
   const explanation=prompt('उत्तर की व्याख्या लिखें (वैकल्पिक)','')||'';
   questions.push({q:q.trim(),o:options,a:correct-1,e:explanation.trim()});
  }
  set.questions=questions;ch.practiceSets[i]=set;saveSaved();render();toast(count+' MCQ पुराने Practice Set में जोड़ दिए गए');
 };
 window.openChapterPractice=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  if(!Array.isArray(set.questions)||!set.questions.length){toast('इस पुराने set में अभी MCQ नहीं हैं। नया Practice Set जोड़ें।');return;}
  activeSetIndex=i;activeQuestions=set.questions;
  page='Chapter Practice';renderNav();render();
 };
 function chapterPracticePage(){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[activeSetIndex]);
  if(!set)return '<div class="card">Practice set नहीं मिला।</div>';
  return '<div class="welcome"><div><button class="btn ghost" onclick="page=\'Chapter Detail\';render()">← Back to Chapter</button><h1>'+escQ(set.name)+'</h1><div class="muted">'+activeQuestions.length+' MCQ · सभी प्रश्न हल करके Submit करें</div></div></div><form id="chapterPracticeForm" class="card">'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+escQ(q.q)+'</b>'+q.o.map((o,j)=>'<label class="option"><input type="radio" name="cp'+i+'" value="'+j+'" required> '+escQ(o)+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Submit Test</button></form><div id="chapterPracticeResult"></div>';
 }
 /* Replace the older name-only chapter display so the MCQ set is actually usable. */
 chapterDetailPage=function(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=currentChapter();
  if(!ch)return subjectDetailPage();
  ch.materials=Array.isArray(ch.materials)?ch.materials:[];
  const canEdit=role!=='Student';
  const sets=ch.practiceSets.map((p,i)=>{
   const obj=normalizedSet(p),n=Array.isArray(obj.questions)?obj.questions.length:0;
   return '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>'+escQ(obj.name)+'</b><div class="muted">'+n+' MCQ</div></div>'+(n?'<button class="btn secondary" onclick="openChapterPractice('+i+')">Open Test</button>':(canEdit?'<button class="btn secondary" onclick="addQuestionsToSet('+i+')">प्रश्न जोड़ें</button>':'<span class="muted">प्रश्न उपलब्ध नहीं</span>'))+'</div>';
  }).join('');
  return '<div class="welcome"><div><button class="btn ghost" onclick="openSubject(c.subjects.indexOf(s))">← Back to Chapters</button><h1>'+escQ(ch.name)+'</h1><div class="muted">'+escQ(s.name)+' · '+escQ(c.cls)+'</div></div></div><div class="coursegrid"><div class="card"><h2>📚 Study Materials</h2>'+(ch.materials.length?ch.materials.map(m=>'<p>• '+escQ(m)+'</p>').join(''):'<p class="muted">अभी material नहीं जोड़ा गया।</p>')+(canEdit?'<button class="btn secondary" onclick="addChapterMaterial()">＋ Add Material title</button>':'')+'</div><div class="card"><h2>✍️ Practice Sets</h2>'+(sets||'<p class="muted">अभी practice set नहीं जोड़ा गया।</p>')+(canEdit?'<button class="btn secondary" onclick="addPracticeSet()">＋ Add Practice Set with MCQs</button>':'')+'</div></div><div class="notice">हर Practice Set में प्रश्न, चार विकल्प, सही उत्तर और explanation जोड़े जा सकते हैं। अभी browser demo storage है; दूसरे devices पर sync अगला चरण है।</div>';
 };
 const oldPageContent=pageContent;
 pageContent=function(){if(page==='Chapter Practice')return chapterPracticePage();return oldPageContent()};
 const oldRender=render;
 render=function(){
  oldRender();
  if(page==='Chapter Practice'){
   const f=document.getElementById('chapterPracticeForm');
   if(f)f.onsubmit=e=>{
    e.preventDefault();const d=new FormData(f);let score=0;
    activeQuestions.forEach((q,i)=>{if(Number(d.get('cp'+i))===q.a)score++});
    const pct=Math.round(score/activeQuestions.length*100);
    document.getElementById('chapterPracticeResult').innerHTML='<div class="card" style="margin-top:14px"><h2>आपका Result: '+score+'/'+activeQuestions.length+' ('+pct+'%)</h2>'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+escQ(q.q)+'</b><p>सही उत्तर: '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'</div>';
   };
  }
 };
})();