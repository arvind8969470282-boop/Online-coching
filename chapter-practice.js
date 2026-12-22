/* Chapter-wise MCQ practice sets with one-shot bulk paste import. */
(function(){
 let activeSetIndex=-1, activeQuestions=[];
 const escQ=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function currentChapter(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=s&&s.chapters.find(x=>x.name===activeChapterName);
  if(ch)ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];
  return ch;
 }
 function normalizedSet(p){return typeof p==='string'?{name:p,questions:[]}:p;}
 function bulkEditor(onSave){
  const old=document.getElementById('bulkMcqOverlay');if(old)old.remove();
  const wrap=document.createElement('div');wrap.id='bulkMcqOverlay';
  wrap.style.cssText='position:fixed;inset:0;background:#0009;z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px';
  wrap.innerHTML='<div style="background:white;color:#172033;border-radius:16px;padding:18px;width:min(620px,100%);max-height:90vh;overflow:auto"><h2 style="margin:0 0 8px">एक साथ MCQ जोड़ें</h2><p style="font-size:14px;color:#667085">हर प्रश्न एक अलग लाइन में लिखें। हर लाइन का format:</p><p style="font-size:13px;background:#eef4ff;padding:10px;border-radius:8px">प्रश्न | विकल्प A | विकल्प B | विकल्प C | विकल्प D | सही विकल्प (1-4) | व्याख्या</p><textarea id="bulkMcqText" rows="10" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #aab4c5;border-radius:10px;font-size:15px" placeholder="सबसे छोटी प्राकृतिक संख्या कौन-सी है? | 0 | 1 | 2 | 10 | 2 | 1 सबसे छोटी प्राकृतिक संख्या है।"></textarea><p id="bulkMcqError" style="color:#b42318;font-size:13px"></p><div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" id="bulkMcqCancel" class="btn ghost">Cancel</button><button type="button" id="bulkMcqSave" class="btn">Save MCQs</button></div></div>';
  document.body.appendChild(wrap);
  wrap.querySelector('#bulkMcqCancel').onclick=()=>wrap.remove();
  wrap.querySelector('#bulkMcqSave').onclick=()=>{
   const raw=wrap.querySelector('#bulkMcqText').value.trim(),lines=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean),questions=[];
   if(!lines.length){wrap.querySelector('#bulkMcqError').textContent='कम-से-कम एक प्रश्न लिखें।';return}
   for(let i=0;i<lines.length;i++){
    const parts=lines[i].split('|').map(x=>x.trim());
    if(parts.length<6||parts.length>7||parts.slice(0,5).some(x=>!x)||!['1','2','3','4'].includes(parts[5])){
     wrap.querySelector('#bulkMcqError').textContent='लाइन '+(i+1)+' सही नहीं है। 6 या 7 हिस्से | से अलग करें और सही विकल्प 1-4 लिखें।';return;
    }
    questions.push({q:parts[0],o:parts.slice(1,5),a:Number(parts[5])-1,e:parts[6]||''});
   }
   onSave(questions);wrap.remove();
  };
 }
 window.addPracticeSet=function(){
  const ch=currentChapter();if(!ch)return;
  const name=prompt('Practice Set का नाम लिखें');if(!name||!name.trim())return;
  bulkEditor(questions=>{ch.practiceSets.push({name:name.trim(),questions});saveSaved();render();toast(questions.length+' MCQ एक साथ सेव हुए')});
 };
 window.addQuestionsToSet=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  bulkEditor(questions=>{set.questions=(Array.isArray(set.questions)?set.questions:[]).concat(questions);ch.practiceSets[i]=set;saveSaved();render();toast(questions.length+' MCQ एक साथ जोड़ दिए गए')});
 };
 window.openChapterPractice=function(i){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[i]);if(!set)return;
  if(!Array.isArray(set.questions)||!set.questions.length){toast('इस set में अभी MCQ नहीं हैं।');return}
  activeSetIndex=i;activeQuestions=set.questions;page='Chapter Practice';renderNav();render();
 };
 function chapterPracticePage(){
  const ch=currentChapter(),set=ch&&normalizedSet(ch.practiceSets[activeSetIndex]);if(!set)return '<div class="card">Practice set नहीं मिला।</div>';
  return '<div class="welcome"><div><button class="btn ghost" onclick="page=\'Chapter Detail\';render()">← Back to Chapter</button><h1>'+escQ(set.name)+'</h1><div class="muted">'+activeQuestions.length+' MCQ · सभी प्रश्न हल करके Submit करें</div></div></div><form id="chapterPracticeForm" class="card">'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+escQ(q.q)+'</b>'+q.o.map((o,j)=>'<label class="option"><input type="radio" name="cp'+i+'" value="'+j+'" required> '+escQ(o)+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Submit Test</button></form><div id="chapterPracticeResult"></div>';
 }
 chapterDetailPage=function(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=currentChapter();if(!ch)return subjectDetailPage();
  ch.materials=Array.isArray(ch.materials)?ch.materials:[];const canEdit=role!=='Student';
  const sets=ch.practiceSets.map((p,i)=>{const obj=normalizedSet(p),n=Array.isArray(obj.questions)?obj.questions.length:0;return '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>'+escQ(obj.name)+'</b><div class="muted">'+n+' MCQ</div></div>'+(n?'<button class="btn secondary" onclick="openChapterPractice('+i+')">Open Test</button>':(canEdit?'<button class="btn secondary" onclick="addQuestionsToSet('+i+')">प्रश्न जोड़ें</button>':'<span class="muted">प्रश्न उपलब्ध नहीं</span>'))+'</div>'}).join('');
  return '<div class="welcome"><div><button class="btn ghost" onclick="openSubject(c.subjects.indexOf(s))">← Back to Chapters</button><h1>'+escQ(ch.name)+'</h1><div class="muted">'+escQ(s.name)+' · '+escQ(c.cls)+'</div></div></div><div class="coursegrid"><div class="card"><h2>📚 Study Materials</h2>'+(ch.materials.length?ch.materials.map(m=>'<p>• '+escQ(m)+'</p>').join(''):'<p class="muted">अभी material नहीं जोड़ा गया।</p>')+(canEdit?'<button class="btn secondary" onclick="addChapterMaterial()">＋ Add Material title</button>':'')+'</div><div class="card"><h2>✍️ Practice Sets</h2>'+(sets||'<p class="muted">अभी practice set नहीं जोड़ा गया।</p>')+(canEdit?'<button class="btn secondary" onclick="addPracticeSet()">＋ Add Practice Set with MCQs</button>':'')+'</div></div><div class="notice">अब सभी MCQ एक साथ paste करके जोड़े जा सकते हैं।</div>';
 };
 const oldPageContent=pageContent;pageContent=function(){if(page==='Chapter Practice')return chapterPracticePage();return oldPageContent()};
 const oldRender=render;render=function(){oldRender();if(page==='Chapter Practice'){const f=document.getElementById('chapterPracticeForm');if(f)f.onsubmit=e=>{e.preventDefault();const d=new FormData(f);let score=0;activeQuestions.forEach((q,i)=>{if(Number(d.get('cp'+i))===q.a)score++});const pct=Math.round(score/activeQuestions.length*100);document.getElementById('chapterPracticeResult').innerHTML='<div class="card" style="margin-top:14px"><h2>आपका Result: '+score+'/'+activeQuestions.length+' ('+pct+'%)</h2>'+activeQuestions.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+escQ(q.q)+'</b><p>सही उत्तर: '+escQ(q.o[q.a])+'</p><p class="muted">'+escQ(q.e||'')+'</p></div>').join('')+'</div>'}};
 };
})();