/* Chapter-wise MCQ practice sets: browser prototype, ready for later Firestore sync. */
(function(){
 let activeSetIndex=-1, activeQuestions=[];
 const escQ=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function currentChapter(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=s&&s.chapters.find(x=>x.name===activeChapterName);
  if(ch){ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];}
  return ch;
 }
 window.addPracticeSet=function(){
  const ch=currentChapter(); if(!ch)return;
  const name=prompt('Practice Set का नाम लिखें'); if(!name||!name.trim())return;
  const countRaw=prompt('कितने MCQ जोड़ने हैं? (उदाहरण: 5)', '5');
  const count=Math.max(1,Math.min(50,Number(countRaw)||0)); if(!count)return;
  const questions=[];
  for(let i=0;i<count;i++){
   const q=prompt((i+1)+'. प्रश्न लिखें'); if(!q||!q.trim())break;
   const options=[];
   for(let j=0;j<4;j++){const v=prompt('विकल्प '+String.fromCharCode(65+j)+' लिखें');if(!v||!v.trim()){toast('विकल्प अधूरा है; set सेव नहीं हुआ');return;}options.push(v.trim())}
   const correct=Number(prompt('सही विकल्प का नंबर लिखें: 1, 2, 3 या 4','1'));
   if(![1,2,3,4].includes(correct)){toast('सही विकल्प 1 से 4 तक होना चाहिए');return;}
   const explanation=prompt('उत्तर की व्याख्या लिखें (वैकल्पिक)','')||'';
   questions.push({q:q.trim(),o:options,a:correct-1,e:explanation});
  }
  if(!questions.length){toast('कोई प्रश्न नहीं जोड़ा गया');return;}
  ch.practiceSets.push({name:name.trim(),questions});
  saveSaved();render();toast(questions.length+' MCQ वाला Practice Set सेव हुआ');
 };
 window.openChapterPractice=function(i){
  const ch=currentChapter();if(!ch||!ch.practiceSets[i])return;
  activeSetIndex=i;activeQuestions=ch.practiceSets[i].questions||[];
  page='Chapter Practice';renderNav();render();
 };
 function chapterPracticePage(){
  const ch=currentChapter(),set=ch&&ch.practiceSets[activeSetIndex];
  if(!set)return '<div class="card">Practice set नहीं मिला।</div>';
  if(!activeQuestions.length)return '<div class="card empty">इस set में अभी प्रश्न नहीं हैं।</div>';
  return '<div class="welcome"><div><button class="btn ghost" onclick="page=\'Chapter Detail\';render()">← Back to Chapter</button><h1>'+escQ(set.name)+'</h1><div class="muted">'+activeQuestions.length+' MCQ · सभी प्रश्न हल करके Submit करें</div></div></div><form id="chapterPracticeForm" class="card">'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+escQ(q.q)+'</b>'+q.o.map((o,j)=>'<label class="option"><input type="radio" name="cp'+i+'" value="'+j+'" required> '+escQ(o)+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Submit Test</button></form><div id="chapterPracticeResult"></div>';
 }
 const oldPageContent=pageContent;
 pageContent=function(){if(page==='Chapter Practice')return chapterPracticePage();return oldPageContent()};
 const oldChapterDetail=chapterDetailPage;
 chapterDetailPage=function(){
  const html=oldChapterDetail();
  const ch=currentChapter();if(!ch)return html;
  const list=ch.practiceSets.map((p,i)=>{
   const obj=typeof p==='string'?{name:p,questions:[]}:p;
   return '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>'+escQ(obj.name)+'</b><div class="muted">'+(obj.questions||[]).length+' MCQ</div></div>'+(obj.questions&&obj.questions.length?'<button class="btn secondary" onclick="openChapterPractice('+i+')">Open Test</button>':'<span class="muted">प्रश्न जोड़ना बाकी</span>')+'</div>';
  }).join('');
  return html.replace(/<div class="card"><h2>✍️ Practice Sets<\/h2>[\s\S]*?<\/div><\/div><div class="notice">[\s\S]*?<\/div>/,
   '<div class="card"><h2>✍️ Practice Sets</h2>'+(list||'<p class="muted">अभी कोई practice set नहीं है।</p>')+(role!=='Student'?'<button class="btn secondary" onclick="addPracticeSet()">＋ Add Practice Set with MCQs</button>':'')+'</div></div><div class="notice">Practice set में चार विकल्प, सही उत्तर और explanation जोड़े जा सकते हैं। अभी यह उसी browser में demo storage है; सभी devices पर sync के लिए अगला Firestore चरण जरूरी है।</div>');
 };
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
