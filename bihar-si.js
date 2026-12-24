/* Bihar SI section: isolated extension over the existing course/practice engine.
   Does not replace or alter existing courses, practice sets, results, or authentication. */
(function(){
 'use strict';
 const SUBJECTS=[
  'बिहार सामान्य ज्ञान (Bihar GK)',
  'भारतीय इतिहास',
  'भारत एवं बिहार का भूगोल',
  'भारतीय संविधान एवं राजव्यवस्था',
  'भारतीय अर्थव्यवस्था',
  'सामान्य विज्ञान',
  'करंट अफेयर्स',
  'गणित',
  'रीजनिंग',
  'सामान्य हिंदी (Mains)'
 ];
 const esc=v=>typeof safeText==='function'?safeText(v):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function ensureBiharCourse(){
  let i=courses.findIndex(c=>c&&c.biharSiSection===true);
  if(i<0){
   const legacy=courses.findIndex(c=>c&&/bihar\s*si/i.test(String(c.name||'')+' '+String(c.cls||'')));
   if(legacy>=0){
    i=legacy;courses[i].biharSiSection=true;
    courses[i].name='Bihar SI – Complete Preparation';courses[i].cls='Bihar SI';
    courses[i].icon='🛡️';courses[i].type='Free';
    if(!Array.isArray(courses[i].subjects)||!courses[i].subjects.length)
     courses[i].subjects=SUBJECTS.map(name=>({name,chapters:[]}));
   }else{
    i=courses.length;
    courses.push({biharSiSection:true,name:'Bihar SI – Complete Preparation',cls:'Bihar SI',teacher:'Online Coaching',type:'Free',progress:0,icon:'🛡️',subjects:SUBJECTS.map(name=>({name,chapters:[]}))});
   }
   if(typeof saveSaved==='function')saveSaved();
  }
  const c=courses[i];
  if(!Array.isArray(c.subjects))c.subjects=[];
  SUBJECTS.forEach(name=>{if(!c.subjects.some(s=>s.name===name))c.subjects.push({name,chapters:[]})});
  c.subjects.forEach(s=>{if(!Array.isArray(s.chapters))s.chapters=[]});
  return i;
 }
 function isBiharCourse(){return activeCourseIndex>=0&&courses[activeCourseIndex]&&courses[activeCourseIndex].biharSiSection===true}
 function isAdmin(){return role==='Admin'}
 function header(title,subtitle,back,action){
  return '<div class="welcome"><div><button class="btn ghost" onclick="'+back+'">← वापस जाएँ</button><h1>'+title+'</h1><div class="muted">'+subtitle+'</div></div>'+(action||'')+'</div>';
 }
 function coursePage(){
  const c=courses[activeCourseIndex];
  return header('🛡️ Bihar SI','Bihar Police Sub Inspector · विषयवार तैयारी','go(\'Dashboard\')','')+
   '<div class="card"><h3>अपनी तैयारी शुरू करें</h3><p class="muted">विषय चुनें → Series खोलें → Practice Set हल करें। हर सेट Admin की अनुमति से ही प्रकाशित होगा।</p><div class="grid">'+
   '<div class="stat"><div class="label">कुल विषय</div><strong>'+c.subjects.length+'</strong></div>'+
   '<div class="stat"><div class="label">कुल Series</div><strong>'+c.subjects.reduce((n,s)=>n+s.chapters.length,0)+'</strong></div>'+
   '<div class="stat"><div class="label">कंट्रोल</div><strong>Admin</strong></div></div></div>'+
   '<div class="sectionhead"><h2>विषय / Subjects</h2></div><div class="coursegrid">'+c.subjects.map((s,i)=>
    '<div class="card"><h3>📘 '+esc(s.name)+'</h3><p class="muted">'+s.chapters.length+' Series</p><button class="btn secondary" onclick="openSubject('+i+')">Series देखें →</button></div>'
   ).join('')+'</div>';
 }
 function subjectPage(){
  const c=courses[activeCourseIndex],s=c.subjects.find(x=>x.name===activeSubjectName);
  if(!s)return coursePage();
  const action=isAdmin()?'<button class="btn" onclick="addBiharSeries()">＋ Add Series</button>':'';
  return header(esc(s.name),esc(c.name),'openCourse(activeCourseIndex)',action)+
   '<div class="sectionhead"><h2>Series / अध्याय</h2></div>'+
   (s.chapters.length?s.chapters.map((ch,i)=>
    '<div class="card" style="margin-bottom:12px"><div class="row"><div><h3>'+String(i+1).padStart(2,'0')+'. '+esc(ch.name)+'</h3><p class="muted">'+(ch.practiceSets||[]).length+' Practice Sets</p></div><button class="btn secondary" onclick="openChapter('+i+')">Open Series →</button></div></div>'
   ).join(''):'<div class="card empty">अभी कोई Series प्रकाशित नहीं है। Admin नई Series जोड़ सकता है।</div>');
 }
 function seriesPage(){
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName);
  const ch=s&&s.chapters.find(x=>x.name===activeChapterName);
  if(!ch)return subjectPage();
  ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];
  const sets=ch.practiceSets.map((p,i)=>({p,i})).filter(({p})=>role!=='Student'||(p&&typeof p==='object'&&p.published===true)).map(({p,i})=>{
   const obj=typeof p==='string'?{name:p,questions:[]}:p;
   const count=Array.isArray(obj.questions)?obj.questions.length:0;
   const done=role==='Student'&&typeof readBiharAttempt==='function'?readBiharAttempt(i):null;
   const attempt=role==='Student'&&window.viewChapterResult&&localStorage.getItem('oc_attempt_'+String(window.studentIdentity||user||'student').toLowerCase()+'_'+[activeCourseIndex,activeSubjectName,activeChapterName,i].join('_'));
   let status='';
   try{const a=attempt?JSON.parse(attempt):null;if(a)status=' · Attempted: '+a.score+'/'+a.total;}catch(e){}
   return '<div class="card" style="margin:10px 0"><div class="row"><div><h3>'+esc(obj.name||('Practice Set '+(i+1)))+'</h3><p class="muted">'+count+' प्रश्न'+status+'</p></div><span class="tag">'+(obj.published===true?'Published':(isAdmin()?'Draft':'Practice'))+'</span></div><div class="row" style="margin-top:12px;flex-wrap:wrap">'+
    (isAdmin()?'<button class="btn secondary" onclick="addQuestionsToSet('+i+')">＋ प्रश्न जोड़ें</button>':'')+
    (isAdmin()&&obj.published!==true?'<button class="btn" onclick="publishBiharSet('+i+')">Publish Set</button>':'')+
    (count?'<button class="btn" onclick="openChapterPractice('+i+',true)">'+(attempt?'Result / Reattempt':'Start Test →')+'</button>':'<span class="muted">प्रश्न Admin द्वारा जोड़े जाने बाकी हैं।</span>')+
    (attempt?'<button class="btn secondary" onclick="viewChapterResult('+i+')">View Result</button>':'')+
    '</div></div>';
  }).join('');
  return header(esc(ch.name),'Series · '+esc(s.name),'openSubject(courses[activeCourseIndex].subjects.indexOf(courses[activeCourseIndex].subjects.find(x=>x.name===activeSubjectName)))','')+
   '<div class="card"><h3>Practice Sets</h3><p class="muted">इस Series के सभी टेस्ट यहाँ मिलेंगे। प्रश्न केवल Admin जोड़ेगा और Publish करेगा।</p>'+
   (isAdmin()?'<button class="btn" onclick="addPracticeSet()">＋ नया Practice Set बनाएँ / MCQ Import करें</button>':'')+'</div>'+
   (sets||'<div class="card empty">अभी कोई Practice Set उपलब्ध नहीं है।</div>');
 }
 window.publishBiharSet=function(i){
  if(!isAdmin()||!isBiharCourse())return;
  const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=s&&s.chapters.find(x=>x.name===activeChapterName),set=ch&&ch.practiceSets[i];
  if(!set||!Array.isArray(set.questions)||!set.questions.length){toast('पहले इस Set में प्रश्न जोड़ें।');return}
  set.published=true;saveSaved();render();toast('Practice Set विद्यार्थियों के लिए Publish हो गया।');
 };
 window.addBiharSeries=function(){
  if(!isAdmin()||!isBiharCourse())return;
  const c=courses[activeCourseIndex],s=c.subjects.find(x=>x.name===activeSubjectName);if(!s)return;
  const name=prompt('नई Series का नाम लिखें');if(!name||!name.trim())return;
  s.chapters.push({name:name.trim(),materials:[],practiceSets:[]});
  saveSaved();render();toast('Series जोड़ दी गई। अब इसमें Practice Sets बनाएँ।');
 };
 const oldDashboard=dashboard;
 dashboard=function(){
  const html=oldDashboard.apply(this,arguments);
  ensureBiharCourse();
  return html+'<div class="sectionhead"><h2>Competitive Exams</h2></div><div class="card" style="border:1px solid var(--line)"><div class="row" style="align-items:center"><div style="font-size:34px">🛡️</div><div style="flex:1"><h3 style="margin:0">Bihar SI Preparation</h3><p class="muted" style="margin:5px 0">विषयवार Series और Practice Sets</p></div><button class="btn" onclick="openCourse('+ensureBiharCourse()+')">Open Bihar SI →</button></div></div>';
 };
 const oldPageContent=pageContent;
 pageContent=function(){
  if(isBiharCourse()){
   if(page==='Course Detail')return coursePage();
   if(page==='Subject Detail')return subjectPage();
   if(page==='Chapter Detail')return seriesPage();
  }
  return oldPageContent.apply(this,arguments);
 };
 const oldAddPracticeSet=window.addPracticeSet;
 window.addPracticeSet=function(){
  if(isBiharCourse()&&!isAdmin()){toast('Bihar SI के Practice Sets केवल Admin बना सकता है।');return}
  if(isBiharCourse()){
   const c=courses[activeCourseIndex],s=c&&c.subjects.find(x=>x.name===activeSubjectName),ch=s&&s.chapters.find(x=>x.name===activeChapterName);
   if(ch){ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];ch.practiceSets.push=function(){const items=Array.from(arguments).map(x=>x&&typeof x==='object'?{...x,published:false}:x);return Array.prototype.push.apply(this,items);};}
  }
  if(typeof oldAddPracticeSet==='function')return oldAddPracticeSet();
 };
 const oldAddQuestionsToSet=window.addQuestionsToSet;
 window.addQuestionsToSet=function(i){
  if(isBiharCourse()&&!isAdmin()){toast('प्रश्न जोड़ने का अधिकार केवल Admin को है।');return}
  if(typeof oldAddQuestionsToSet==='function')return oldAddQuestionsToSet(i);
 };
 const oldOpenPractice=window.openChapterPractice;
 window.openChapterPractice=function(i,force){
  if(isBiharCourse()&&role!=='Student'&&!isAdmin()){toast('यह Practice Set केवल विद्यार्थी Attempt कर सकते हैं।');return}
  if(typeof oldOpenPractice==='function')return oldOpenPractice(i,force);
 };
})();
