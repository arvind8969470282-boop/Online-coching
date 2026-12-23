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
 function attemptKey(i){return 'oc_attempt_'+String(window.studentIdentity||user||'student').toLowerCase()+'_'+[activeCourseIndex,activeSubjectName,activeChapterName,i].join('_')}
 function readAttempt(i){try{return JSON.parse(localStorage.getItem(attemptKey(i))||'null')}catch(e){return null}}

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
 function displayQuestionText(value){return escQ(String(value||'').replace(/^\s*\d+[.)]\s*/,''));}

 function parseQuestion(line,lineNo){
  const p=line.split('|').map(x=>x.trim());
  if(p.length<6||p.length>7||p.slice(0,5).some(x=>!x)||!['1','2','3','4'].includes(p[5]))
   throw new Error('लाइन '+lineNo+' गलत है। Format: प्रश्न | A | B | C | D | सही विकल्प 1-4 | व्याख्या');
  return {q:p[0],o:p.slice(1,5),a:Number(p[5])-1,e:p[6]||''};
 }
 window.addPracticeSet=function(){
  const ch=currentChapter();if(!ch)return;
  const name='Practice Set '+(ch.practiceSets.length+1);
  makeOverlay(name+' में प्रश्न Paste करें','बस मेरे दिए हुए पूरे प्रश्न एक साथ Paste करें। नाम अपने आप सेट हो जाएगा। हर प्रश्न एक लाइन में होगा: प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | सही विकल्प 1-4 | व्याख्या','यहाँ पूरा प्रश्न सेट Paste करें…','Import करें',raw=>{
   const lines=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   const questions=lines.filter(x=>!/^#SET\\s*:/i.test(x)).map((line,i)=>parseQuestion(line,i+1));
   if(!questions.length)throw new Error('कम-से-कम एक प्रश्न Paste करें।');
   ch.practiceSets.push({name,questions});saveSaved();render();toast(name+' तैयार · '+questions.length+' प्रश्न');
  });
 };
 window.addQuestionsToSet=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  makeOverlay('एक साथ MCQ जोड़ें','हर प्रश्न अलग लाइन में लिखें: प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | सही विकल्प (1-4) | व्याख्या','प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | 2 | व्याख्या','Save MCQs',raw=>{
   const lines=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),questions=lines.map((line,j)=>parseQuestion(line,j+1));
   set.questions=(Array.isArray(set.questions)?set.questions:[]).concat(questions);ch.practiceSets[i]=set;saveSaved();render();toast(questions.length+' MCQ एक साथ जोड़ दिए गए');
  });
 };
 window.addManyPracticeSets=function(){toast('हर Practice Set अलग से जोड़ें।');};
 window.openChapterPractice=function(i,force){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  if(!Array.isArray(set.questions)||!set.questions.length){toast('इस set में अभी MCQ नहीं हैं।');return}
  activeSetIndex=i;const done=readAttempt(i);if(done&&!force){toast('यह टेस्ट पहले Attempted है। Result नीचे देखें या Reattempt दबाएँ।');return}activeQuestions=set.questions;page='Chapter Practice';renderNav();render();
 };
 function chapterPracticePage(){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[activeSetIndex]);if(!set)return '<div class="card">Practice set नहीं मिला।</div>';
  return '<div class="welcome"><div><button class="btn ghost" onclick="page=\'Chapter Detail\';render()">← Back to Chapter</button><h1>'+escQ(set.name)+'</h1><div class="muted">'+activeQuestions.length+' MCQ · प्रश्न छोड़ सकते हैं; जब चाहें Submit करें</div></div></div><form id="chapterPracticeForm" class="card">'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+displayQuestionText(q.q)+'</b>'+q.o.map((o,j)=>'<label class="option"><input type="radio" name="cp'+i+'" value="'+j+'"> '+escQ(o)+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Submit Test</button></form><div id="chapterPracticeResult"></div>';
 }
 chapterDetailPage=function(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=currentChapter();if(!ch)return subjectDetailPage();
  ch.materials=Array.isArray(ch.materials)?ch.materials:[];const canEdit=role!=='Student';
  const sets=ch.practiceSets.map((p,i)=>{const obj=normalizedSet(p),n=Array.isArray(obj.questions)?obj.questions.length:0,done=role==='Student'?readAttempt(i):null;return '<div style="padding:12px 0;border-bottom:1px solid var(--line)"><div class="row"><div><b>'+escQ(obj.name)+'</b><div class="muted">'+n+' MCQ'+(done?' · <b style="color:#16845b">✓ Attempted / पूरा</b>':' · अभी बाकी')+'</div></div>'+(n?(done?'<button class="btn secondary" onclick="openChapterPractice('+i+',true)">Reattempt Test</button>':'<button class="btn secondary" onclick="openChapterPractice('+i+')">Open Test</button>'):(canEdit?'<button class="btn secondary" onclick="addQuestionsToSet('+i+')">प्रश्न जोड़ें</button>':'<span class="muted">प्रश्न उपलब्ध नहीं</span>'))+'</div>'+(done?'<div class="muted" style="margin-top:8px">स्कोर: '+done.score+'/'+done.total+' ('+done.pct+'%) · '+new Date(done.at).toLocaleString('hi-IN')+'</div>' +(done.review&&done.review.length?'<div style="margin-top:10px"><b>पूरा Result / Answer Review</b>'+done.review.map((q,j)=>'<div class="quizq"><b>'+(j+1)+'. '+displayQuestionText(q.q)+'</b><p style="color:'+(q.correct?'#16845b':'#b42318')+'">'+(q.correct?'✓ सही':'✗ गलत')+' · आपका उत्तर: '+escQ(q.chosen===null?'उत्तर नहीं दिया':q.o[q.chosen])+'</p><p><b>सही उत्तर:</b> '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'</div>':'')+(done.wrong&&done.wrong.length?'<div style="margin-top:8px"><b>गलत प्रश्न और व्याख्या ('+done.wrong.length+')</b>'+done.wrong.map((q,j)=>'<div class="quizq"><b>'+(j+1)+'. '+displayQuestionText(q.q)+'</b><p><b>सही उत्तर:</b> '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'</div>':'<p class="muted" style="margin-top:8px">बहुत बढ़िया! इस टेस्ट में कोई गलत उत्तर नहीं है।</p>'):'')+'</div>'}).join('');
  return '<div class="welcome"><div><button class="btn ghost" onclick="openSubject(c.subjects.indexOf(s))">← Back to Chapters</button><h1>'+escQ(ch.name)+'</h1><div class="muted">'+escQ(s.name)+' · '+escQ(c.cls)+'</div></div></div><div class="coursegrid"><div class="card"><h2>📚 Study Materials</h2>'+(ch.materials.length?ch.materials.map(m=>'<p>• '+escQ(m)+'</p>').join(''):'<p class="muted">अभी material नहीं जोड़ा गया।</p>')+(canEdit?'<button class="btn secondary" onclick="addChapterMaterial()">＋ Add Material title</button>':'')+'</div><div class="card"><h2>✍️ Practice Sets</h2>'+(sets||'<p class="muted">अभी practice set नहीं जोड़ा गया।</p>')+(canEdit?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" onclick="addPracticeSet()">＋ Practice Set जोड़ें</button></div>':'')+'</div></div><div class="notice">एक ही बार में कई Practice Sets और जितने चाहें MCQ paste करके सेव करें।</div>';
 };
 const oldPageContent=pageContent;pageContent=function(){if(page==='Chapter Practice')return chapterPracticePage();return oldPageContent()};
 const oldRender=render;render=function(){oldRender();if(page==='Chapter Practice'){const f=document.getElementById('chapterPracticeForm');if(f)f.onsubmit=e=>{e.preventDefault();const d=new FormData(f);let score=0;const review=activeQuestions.map((q,i)=>{const v=d.get('cp'+i);const chosen=v===null?null:Number(v);const correct=chosen===Number(q.a);if(correct)score++;return {q:q.q,o:q.o,a:Number(q.a),e:q.e||'',chosen,correct}});const pct=Math.round(score/activeQuestions.length*100);const wrong=review.filter(q=>!q.correct);localStorage.setItem(attemptKey(activeSetIndex),JSON.stringify({score,total:activeQuestions.length,pct,at:Date.now(),review,wrong}));const items=readWrong();wrong.forEach(q=>{const id=wrongId(q);const existing=items.findIndex(x=>x.id===id);const item={id,q:q.q,o:q.o,a:q.a,e:q.e,chapter:activeChapterName,set:setNameForWrong()};if(existing>=0)items[existing]=item;else items.push(item)});writeWrong(items);page='Chapter Detail';renderNav();render();toast('टेस्ट सेव हो गया। Result और गलत प्रश्न नीचे देखें।')}};
 };
 // Student Wrong Questions / Error Notebook (saved locally per signed-in student on this device).
 const wrongKey=()=> 'online_coaching_wrong_questions_'+String(window.studentIdentity||user||'student').toLowerCase();
 const readWrong=()=>{try{return JSON.parse(localStorage.getItem(wrongKey())||'[]')}catch(e){return []}};
 const writeWrong=items=>{try{localStorage.setItem(wrongKey(),JSON.stringify(items));window.dispatchEvent(new Event('oc-wrong-questions-updated'))}catch(e){toast('Revision Notebook इस browser में save नहीं हो पाया।')}};
 function setNameForWrong(){const ch=currentChapter(),s=ch&&normalizedSet(ch.practiceSets[activeSetIndex]);return s?s.name:'';}
 const wrongId=(q)=>[activeChapterName||'',q.q||''].join('::');
 const priorPageContent=pageContent;
 pageContent=function(){
  if(page==='Wrong Questions'){
   const items=readWrong();
   if(!items.length)return '<div class="welcome"><div><h1>↻ Wrong Questions Revision</h1><div class="muted">अभी आपकी Error Notebook खाली है। टेस्ट में गलत हुए प्रश्न यहाँ आएँगे।</div></div></div><div class="card empty">बहुत अच्छा! अभी कोई गलत प्रश्न सेव नहीं है।</div>';
   return '<div class="welcome"><div><h1>↻ Wrong Questions Revision</h1><div class="muted">'+items.length+' प्रश्न दोबारा अभ्यास के लिए सेव हैं।</div></div></div>'+items.map((x,i)=>'<div class="card" style="margin-bottom:12px"><b>'+(i+1)+'. '+escQ(x.q)+'</b><p class="muted">'+escQ([x.course,x.subject,x.chapter,x.setName].filter(Boolean).join(' · '))+'</p>'+x.o.map((v,j)=>'<p style="margin:7px 0;color:'+(j===x.a?'#16845b':'#53617a')+'">'+(j===x.a?'✓ ':'')+escQ(v)+'</p>').join('')+'<p><b>सही उत्तर:</b> '+escQ(x.o[x.a]||'')+'</p><p class="muted">'+escQ(x.e||'')+'</p><button class="btn secondary" onclick="window.markWrongQuestionDone('+i+')">सही हो गया — Revision से हटाएँ</button></div>').join('');
  }
  return priorPageContent();
 };
 window.markWrongQuestionDone=function(i){const items=readWrong();items.splice(i,1);writeWrong(items);render();toast('प्रश्न Revision Notebook से हटाया गया।')};
 const priorRender=render;
 render=function(){
  priorRender();
  if(page==='Chapter Practice'){
   const f=document.getElementById('chapterPracticeForm');if(!f)return;
   f.onsubmit=e=>{
    e.preventDefault();
    const d=new FormData(f),items=readWrong();let score=0;
    const course=courses[activeCourseIndex],subject=course&&course.subjects.find(x=>x.name===activeSubjectName);
    activeQuestions.forEach((q,i)=>{
     const chosen=d.get('cp'+i);if(chosen===null)return;const correct=Number(chosen)===Number(q.a);
     const id=wrongId(q),existing=items.findIndex(x=>x.id===id);
     if(correct){score++;if(existing>=0)items.splice(existing,1)}
     else{
      const entry={id,q:q.q,o:q.o,a:q.a,e:q.e||'',course:course?.name||'',subject:subject?.name||'',chapter:activeChapterName||'',setName:normalizedSet(currentChapter()?.practiceSets[activeSetIndex]||{}).name||''};
      if(existing>=0)items[existing]=entry;else items.push(entry);
     }
    });
    writeWrong(items);
    const pct=Math.round(score/activeQuestions.length*100);
    const wrongForSet=activeQuestions.filter((q,i)=>{const chosen=d.get('cp'+i);return chosen!==null&&Number(chosen)!==Number(q.a)}).map(q=>({q:q.q,o:q.o,a:Number(q.a),e:q.e||''}));
    const review=activeQuestions.map((q,i)=>({q:q.q,o:q.o,a:Number(q.a),e:q.e||'',chosen:d.get('cp'+i)===null?null:Number(d.get('cp'+i)),correct:d.get('cp'+i)!==null&&Number(d.get('cp'+i))===Number(q.a)}));
    localStorage.setItem(attemptKey(activeSetIndex),JSON.stringify({score,total:activeQuestions.length,skipped:review.filter(q=>q.chosen===null).length,pct,at:Date.now(),wrong:wrongForSet,review}));
    page='Chapter Detail';renderNav();render();toast('टेस्ट जमा हो गया। छोड़े गए प्रश्न: '+review.filter(q=>q.chosen===null).length+'; Result सेव है।');return;
    document.getElementById('chapterPracticeResult').innerHTML='<div class="card" style="margin-top:14px"><h2>आपका Result: '+score+'/'+activeQuestions.length+' ('+pct+'%)</h2><p class="muted">गलत प्रश्न आपकी Wrong Questions Revision Notebook में सेव कर दिए गए हैं। सही किए गए पुराने प्रश्न Notebook से हटा दिए गए हैं।</p>'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+displayQuestionText(q.q)+'</b><p>सही उत्तर: '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'<button class="btn secondary" onclick="go(\'Wrong Questions\')">Wrong Questions Revision खोलें ('+items.length+')</button></div>';
   };
  }
 };

 // Single capture-phase submit controller: always prevents native form navigation.
 document.addEventListener('submit',function(ev){
  const form=ev.target;
  if(!form||form.id!=='chapterPracticeForm')return;
  ev.preventDefault();ev.stopImmediatePropagation();
  try{
   const data=new FormData(form),items=readWrong();let score=0;
   const course=courses[activeCourseIndex],subject=course&&course.subjects.find(x=>x.name===activeSubjectName);
   const review=activeQuestions.map((q,i)=>{
    const raw=data.get('cp'+i),chosen=raw===null?null:Number(raw),correct=chosen!==null&&chosen===Number(q.a);
    const id=wrongId(q),at=items.findIndex(x=>x.id===id);
    if(correct){score++;if(at>=0)items.splice(at,1)}
    else if(chosen!==null){
     const entry={id,q:q.q,o:q.o,a:Number(q.a),e:q.e||'',course:course?.name||'',subject:subject?.name||'',chapter:activeChapterName||'',setName:normalizedSet(currentChapter()?.practiceSets[activeSetIndex]||{}).name||''};
     if(at>=0)items[at]=entry;else items.push(entry);
    }
    return {q:q.q,o:q.o,a:Number(q.a),e:q.e||'',chosen,correct};
   });
   writeWrong(items);
   const wrongForSet=review.filter(x=>x.chosen!==null&&!x.correct).map(x=>({q:x.q,o:x.o,a:x.a,e:x.e}));
   const skipped=review.filter(x=>x.chosen===null).length;
   const pct=Math.round(score/activeQuestions.length*100);
   localStorage.setItem(attemptKey(activeSetIndex),JSON.stringify({score,total:activeQuestions.length,skipped,pct,at:Date.now(),wrong:wrongForSet,review}));
   page='Chapter Detail';
   if(typeof renderNav==='function')renderNav();
   if(typeof render==='function')render();
   toast('टेस्ट जमा हो गया। सही: '+score+' · गलत: '+wrongForSet.length+' · छोड़े गए: '+skipped);
  }catch(err){console.error('Practice test submit failed',err);toast('Result सेव नहीं हो पाया। कृपया दोबारा कोशिश करें।')}
 },true);

})();