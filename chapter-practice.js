/* Bulk chapter MCQ tools: import many questions and many sets in one paste. */
(function(){
 let activeSetIndex=-1, activeResultSetIndex=-1, activeResultAttemptIndex=-1, activeQuestions=[];
 const escQ=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function currentChapter(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=s&&s.chapters.find(x=>x.name===activeChapterName);
  if(ch)ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];
  return ch;
 }
 function normalizedSet(p){return typeof p==='string'?{name:p,questions:[]}:p;}
 function attemptKey(i){return 'oc_attempt_'+String(window.studentIdentity||user||'student').toLowerCase()+'_'+[activeCourseIndex,activeSubjectName,activeChapterName,i].join('_')}
 function readAttempts(i){try{const v=JSON.parse(localStorage.getItem(attemptKey(i))||'null');return Array.isArray(v)?v:(v?[v]:[])}catch(e){return []}}
 function readAttempt(i){const a=readAttempts(i);return a.length?a[a.length-1]:null}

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

 function questionFingerprint(q){
  const clean=v=>String(v??'').normalize('NFKC').toLowerCase()
   .replace(/^(?:प्रश्न\s*)?(?:q(?:uestion)?\s*)?\d+\s*[.)\-:：、]\s*/i,'')
   .replace(/[\s\p{P}\p{S}]+/gu,'').trim();
  // A repeated question stem is a duplicate even if its option order differs.
  return clean(q&&q.q);
 }
 function removeDuplicateQuestions(list){
  const seen=new Set(),unique=[];
  (Array.isArray(list)?list:[]).forEach(q=>{const key=questionFingerprint(q);if(!seen.has(key)){seen.add(key);unique.push(q)}});
  return {questions:unique,removed:(Array.isArray(list)?list.length:0)-unique.length};
 }
 window.cleanupDuplicateSetQuestions=function(i){
  try{
   const ch=currentChapter(),index=Number(i),set=ch&&normalizedSet(ch.practiceSets[index]);
   if(!set||!Array.isArray(set.questions)){toast('इस Set में प्रश्न नहीं मिले।');return}
   const before=set.questions.length,cleaned=removeDuplicateQuestions(set.questions);
   if(!cleaned.removed){toast('Duplicate नहीं मिला। '+before+' प्रश्न सुरक्षित हैं।');return}
   set.questions=cleaned.questions;ch.practiceSets[index]=set;
   if(activeSetIndex===index)activeQuestions=set.questions;
   saveSaved();render();
   toast(cleaned.removed+' Duplicate प्रश्न हटे। अब '+cleaned.questions.length+' प्रश्न बचे हैं।');
  }catch(err){console.error('Duplicate cleanup failed',err);toast('हटाने में त्रुटि हुई। कृपया दोबारा प्रयास करें।')}
 };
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
   const parsed=lines.filter(x=>!/^#SET\s*:/i.test(x)).map((line,i)=>parseQuestion(line,i+1));
   const cleaned=removeDuplicateQuestions(parsed),questions=cleaned.questions;
   if(!questions.length)throw new Error('कोई नया प्रश्न नहीं मिला। सभी प्रश्न Duplicate हैं।');
   ch.practiceSets.push({name,published:false,questions});saveSaved();render();
   toast(name+' तैयार · '+questions.length+' अलग प्रश्न · '+cleaned.removed+' Duplicate हटाए');
  });
 };
 window.publishChapterPracticeSet=function(i){if(role!=='Admin')return;const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set||!Array.isArray(set.questions)||!set.questions.length){toast('पहले इस Set में प्रश्न जोड़ें।');return}set.published=true;ch.practiceSets[i]=set;saveSaved();render();toast('Practice Set Publish हो गया।');};
 window.unpublishChapterPracticeSet=function(i){if(role!=='Admin')return;const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;set.published=false;ch.practiceSets[i]=set;saveSaved();render();toast('Practice Set Unpublish कर दिया गया।');};
 window.addQuestionsToSet=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  makeOverlay('एक साथ MCQ जोड़ें','हर प्रश्न अलग लाइन में लिखें: प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | सही विकल्प (1-4) | व्याख्या','प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | 2 | व्याख्या','Save MCQs',raw=>{
   const lines=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),parsed=lines.map((line,j)=>parseQuestion(line,j+1));
   const existing=Array.isArray(set.questions)?set.questions:[],cleaned=removeDuplicateQuestions(existing.concat(parsed));
   const added=cleaned.questions.length-existing.length;
   if(added<=0)throw new Error('कोई नया MCQ नहीं जुड़ा। Paste किए गए सभी प्रश्न पहले से मौजूद हैं।');
   set.questions=cleaned.questions;ch.practiceSets[i]=set;saveSaved();render();
   toast(added+' नए MCQ जुड़े · '+(parsed.length-added)+' Duplicate नहीं जोड़े');
  });
 };
 window.addManyPracticeSets=function(){toast('हर Practice Set अलग से जोड़ें।');};
 // Duplicate MCQs are silently cleaned when a chapter opens; no cleanup control is exposed.
 window.removeDuplicateQuestionsFromSet=undefined;
 window.openChapterPractice=function(i,force){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  if(!Array.isArray(set.questions)||!set.questions.length){toast('इस set में अभी MCQ नहीं हैं।');return}
  const cleaned=removeDuplicateQuestions(set.questions);
  if(cleaned.removed){
   set.questions=cleaned.questions;ch.practiceSets[i]=set;saveSaved();
   toast(cleaned.removed+' दोहराए गए प्रश्न हटाए गए। अब '+cleaned.questions.length+' अलग प्रश्न हैं।');
  }
  activeSetIndex=i;const done=readAttempt(i);if(done&&!force){toast('यह टेस्ट पहले Attempted है। View Results या Reattempt चुनें।');return}activeQuestions=set.questions;page='Chapter Practice';renderNav();render();
 };
 function chapterPracticePage(){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[activeSetIndex]);if(!set)return '<div class="card">Practice set नहीं मिला।</div>';
  return '<div class="welcome"><div><button class="btn ghost" onclick="page=\'Chapter Detail\';render()">← Back to Chapter</button><h1>'+escQ(set.name)+'</h1><div class="muted">'+activeQuestions.length+' MCQ · प्रश्न छोड़ सकते हैं; जब चाहें Submit करें</div></div></div><form id="chapterPracticeForm" class="card">'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+displayQuestionText(q.q)+'</b>'+q.o.map((o,j)=>'<label class="option"><input type="radio" name="cp'+i+'" value="'+j+'"> '+escQ(o)+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Submit Test</button></form><div id="chapterPracticeResult"></div>';
 }
 window.viewChapterResult=function(i,attemptNo){activeResultSetIndex=i;activeResultAttemptIndex=Number.isInteger(attemptNo)?attemptNo:-1;page='Chapter Result';renderNav();render();};
 function chapterResultPage(){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[activeResultSetIndex]),history=readAttempts(activeResultSetIndex),done=history[activeResultAttemptIndex>=0?activeResultAttemptIndex:history.length-1];
  if(!set||!done)return '<div class="card"><p>इस Practice Set का Result उपलब्ध नहीं है।</p><button class="btn ghost" onclick="page=\'Chapter Detail\';renderNav();render()">← Back</button></div>';
  const review=Array.isArray(done.review)?done.review:[];
  const historyHtml=history.length>1?'<div class="card" style="margin:12px 0"><h3>Attempt History</h3><div class="row" style="flex-wrap:wrap">'+history.map((a,j)=>'<button class="btn '+(j===(activeResultAttemptIndex>=0?activeResultAttemptIndex:history.length-1)?'':'secondary')+'" onclick="viewChapterResult('+activeResultSetIndex+','+j+')">Attempt '+(j+1)+' · '+a.score+'/'+a.total+'</button>').join('')+'</div></div>':'';
  const correct=review.filter(q=>q.correct).length,wrong=review.filter(q=>q.chosen!==null&&!q.correct).length,skipped=review.filter(q=>q.chosen===null).length;
  return '<div class="welcome"><div><button class="btn ghost" onclick="page=\'Chapter Detail\';renderNav();render()">← Back to Practice Sets</button><h1>'+escQ(set.name)+'</h1><div class="muted">Attempt '+((activeResultAttemptIndex>=0?activeResultAttemptIndex:history.length-1)+1)+' · Result / Answer Review · '+new Date(done.at).toLocaleString('hi-IN')+'</div></div></div>'+historyHtml+'<div class="card"><h2>आपका Result: '+done.score+'/'+done.total+' ('+done.pct+'%)</h2><div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin:14px 0"><div class="stat"><div class="label">कुल प्रश्न</div><strong>'+done.total+'</strong></div><div class="stat"><div class="label">सही उत्तर</div><strong>'+correct+'</strong></div><div class="stat"><div class="label">गलत उत्तर</div><strong>'+wrong+'</strong></div><div class="stat"><div class="label">छोड़े गए</div><strong>'+skipped+'</strong></div></div><div class="row" style="margin-bottom:12px;flex-wrap:wrap"><button class="btn secondary" onclick="showChapterResultFilter(\'all\')">सभी</button><button class="btn secondary" onclick="showChapterResultFilter(\'correct\')">सही</button><button class="btn secondary" onclick="showChapterResultFilter(\'wrong\')">गलत</button><button class="btn secondary" onclick="showChapterResultFilter(\'skipped\')">छोड़े गए</button></div><div id="chapterResultQuestions">'+review.map((q,j)=>'<div class="quizq" data-result-status="'+(q.chosen===null?'skipped':q.correct?'correct':'wrong')+'"><b>'+(j+1)+'. '+displayQuestionText(q.q)+'</b><p style="color:'+(q.correct?'#16845b':q.chosen===null?'#68758c':'#b42318')+'">'+(q.chosen===null?'उत्तर नहीं दिया':(q.correct?'✓ सही':'✗ गलत')+' · आपका उत्तर: '+escQ(q.o[q.chosen]))+'</p><p><b>सही उत्तर:</b> '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'</div></div>';
 }
 chapterDetailPage=function(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=currentChapter();if(!ch)return subjectDetailPage();
  ch.materials=Array.isArray(ch.materials)?ch.materials:[];const canEdit=role!=='Student';
  let duplicateCleanupChanged=false;
  ch.practiceSets=ch.practiceSets.map(p=>{const obj=normalizedSet(p),cleaned=removeDuplicateQuestions(obj.questions);if(cleaned.removed){obj.questions=cleaned.questions;duplicateCleanupChanged=true;}return obj;});
  if(duplicateCleanupChanged)saveSaved();
  const sets=ch.practiceSets.map((p,i)=>({p,i})).filter(({p})=>role!=='Student'||(p&&typeof p==='object'&&p.published===true)).map(({p,i})=>{
   const obj=normalizedSet(p),n=Array.isArray(obj.questions)?obj.questions.length:0,done=role==='Student'?readAttempt(i):null;
   const setTitle=/^#SET\\s*:/i.test(String(obj.name||''))?'Practice Set '+(i+1):obj.name;
   return '<div class="card" style="margin:10px 0;padding:16px"><div class="row" style="align-items:flex-start"><div><h3 style="margin:0 0 7px">'+escQ(setTitle)+'</h3><div class="muted">'+n+' MCQ · '+(done?'✓ Attempted / पूरा':'अभी बाकी')+'</div>'+(done?'<div class="muted" style="margin-top:8px">स्कोर: '+done.score+'/'+done.total+' ('+done.pct+'%) · '+new Date(done.at).toLocaleString('hi-IN')+'</div>':'')+'</div>'+(role==='Admin'?'<span class="tag">'+(obj.published===true?'Published':'Draft')+'</span>':(canEdit?'<span class="tag">Admin Set</span>':''))+'</div><div class="row" style="margin-top:14px;flex-wrap:wrap">'+(n?(done?'<button class="btn secondary" onclick="viewChapterResult('+i+')">View Results</button><button class="btn" onclick="openChapterPractice('+i+',true)">Reattempt →</button>':'<button class="btn" onclick="openChapterPractice('+i+')">Start Test →</button>'):'<span class="muted">प्रश्न उपलब्ध नहीं</span>')+(canEdit?'<button class="btn secondary" onclick="addQuestionsToSet('+i+')">प्रश्न जोड़ें</button><button type="button" class="btn secondary" onclick="window.cleanupDuplicateSetQuestions('+i+')">Duplicate प्रश्न हटाएँ</button>':'')+(role==='Admin'?(obj.published===true?'<button class="btn secondary" onclick="window.unpublishChapterPracticeSet('+i+')">Unpublish</button>':'<button class="btn" onclick="window.publishChapterPracticeSet('+i+')">Publish Set</button>'):'')+'</div></div>';
  }).join('');
  return '<div class="welcome"><div><button class="btn ghost" onclick="openSubject(c.subjects.indexOf(s))">← Back to Chapters</button><h1>'+escQ(ch.name)+'</h1><div class="muted">'+escQ(s.name)+' · '+escQ(c.cls)+'</div></div></div><div class="coursegrid"><div class="card"><h2>📚 Study Materials</h2>'+(ch.materials.length?ch.materials.map(m=>'<p>• '+escQ(m)+'</p>').join(''):'<p class="muted">अभी material नहीं जोड़ा गया।</p>')+(canEdit?'<button class="btn secondary" onclick="addChapterMaterial()">＋ Add Material title</button>':'')+'</div><div class="card"><h2>✍️ Practice Sets</h2>'+(sets||'<p class="muted">अभी practice set नहीं जोड़ा गया।</p>')+(canEdit?'<div style="margin-top:12px"><button class="btn" onclick="addPracticeSet()">＋ Practice Set जोड़ें</button></div>':'')+'</div></div>';
 };
 const oldPageContent=pageContent;pageContent=function(){if(page==='Chapter Practice')return chapterPracticePage();if(page==='Chapter Result')return chapterResultPage();return oldPageContent()};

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

 window.showChapterResultFilter=function(filter){
  const wrap=document.getElementById('chapterResultQuestions');if(!wrap)return;
  wrap.querySelectorAll('[data-result-status]').forEach(card=>{card.style.display=(filter==='all'||card.getAttribute('data-result-status')===filter)?'block':'none'});
  const names={all:'सभी प्रश्न',correct:'सही उत्तर वाले प्रश्न',wrong:'गलत उत्तर वाले प्रश्न',skipped:'छोड़े गए प्रश्न'};
  let heading=document.getElementById('chapterResultFilterHeading');
  if(!heading){heading=document.createElement('h3');heading.id='chapterResultFilterHeading';wrap.parentNode.insertBefore(heading,wrap)}
  heading.textContent=names[filter]||names.all;
 };
 // Single capture-phase submit controller: always prevents native form navigation.
 document.addEventListener('submit',function(ev){
  const form=ev.target;
  if(!form||form.id!=='chapterPracticeForm')return;
  ev.preventDefault();
  ev.stopImmediatePropagation();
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
   const attemptHistory=readAttempts(activeSetIndex);attemptHistory.push({score,total:activeQuestions.length,skipped,pct,at:Date.now(),wrong:wrongForSet,review});localStorage.setItem(attemptKey(activeSetIndex),JSON.stringify(attemptHistory));
   const result=document.getElementById('chapterPracticeResult');
   form.style.display='none';
   if(result)result.innerHTML='<div class="card" style="margin-top:14px"><h2>आपका Result: '+score+'/'+activeQuestions.length+' ('+pct+'%)</h2><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:14px 0"><button type="button" class="btn secondary" onclick="showChapterResultFilter(\'all\')">कुल प्रश्न: '+activeQuestions.length+'</button><button type="button" class="btn secondary" onclick="showChapterResultFilter(\'correct\')">सही उत्तर: '+score+'</button><button type="button" class="btn secondary" onclick="showChapterResultFilter(\'wrong\')">गलत उत्तर: '+wrongForSet.length+'</button><button type="button" class="btn secondary" onclick="showChapterResultFilter(\'skipped\')">छोड़े गए: '+skipped+'</button><div style="grid-column:1/-1;text-align:center;padding:12px;border-radius:10px;background:#eef4ff;font-weight:700">प्राप्त प्रतिशत: '+pct+'%</div></div><div id="chapterResultQuestions">'+review.map((q,i)=>'<div class="quizq" data-result-status="'+(q.chosen===null?'skipped':q.correct?'correct':'wrong')+'"><b>'+(i+1)+'. '+displayQuestionText(q.q)+'</b><p>'+(q.chosen===null?'आपने यह प्रश्न छोड़ दिया।':('आपका उत्तर: '+escQ(q.o[q.chosen])))+'</p><p><b>सही उत्तर:</b> '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'</div><button class="btn secondary" type="button" onclick="page=\'Chapter Detail\';renderNav();render()">Back to Chapter</button> <button class="btn" type="button" onclick="openChapterPractice(activeSetIndex,true)">Reattempt →</button> <button class="btn" type="button" onclick="page=\'Wrong Questions\';renderNav();render()">Wrong Questions खोलें</button></div>';
   toast('टेस्ट जमा हो गया। छोड़े गए प्रश्न: '+skipped);
  }catch(err){console.error('Chapter test submit failed',err);toast('Result सेव नहीं हो पाया। कृपया दोबारा कोशिश करें।')}
 },true);

})();