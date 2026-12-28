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
   // Keep this feature isolated: never rename or repurpose an existing course.
   i=courses.length;
   courses.push({biharSiSection:true,name:'Bihar SI – Complete Preparation',cls:'Bihar SI',teacher:'Online Coaching',type:'Paid',monthlyPrice:99,paymentStatus:'setup_pending',accessMode:'temporary_open',progress:0,accessPlanConfigured:true,icon:'🛡️',subjects:SUBJECTS.map(name=>({name,chapters:[]}))});
   if(typeof saveSaved==='function')saveSaved();
  }
  const c=courses[i];
  // Set the initial Premium default once. Admin may later switch this course to Free.
  if(!c.accessPlanConfigured){
   c.type='Paid';
   c.monthlyPrice=99;
   c.sharedPlanId='premium_monthly';
   c.paymentStatus='setup_pending';
   c.accessMode='temporary_open';
   c.accessPlanConfigured=true;
  }
  if(!Array.isArray(c.subjects))c.subjects=[];
  SUBJECTS.forEach(name=>{if(!c.subjects.some(s=>s.name===name))c.subjects.push({name,chapters:[]})});
  c.subjects.forEach(s=>{if(!Array.isArray(s.chapters))s.chapters=[]});
  ensureDemoTestSeries(c);
  return i;
 }
 const DEMO_MARKER='bihar-si-demo-20q-v1';
 const DEMO_QUESTIONS=[
  {q:'बिहार की वर्तमान राजधानी कौन-सी है?',o:['गया','पटना','भागलपुर','मुजफ्फरपुर'],a:1,e:'पटना बिहार की राजधानी है।'},
  {q:'प्राचीन काल में पाटलिपुत्र किस महाजनपद की राजधानी था?',o:['अंग','वज्जि','मगध','काशी'],a:2,e:'पाटलिपुत्र मगध की प्रमुख राजधानी रहा।'},
  {q:'नालंदा विश्वविद्यालय के प्राचीन अवशेष बिहार के किस जिले में स्थित हैं?',o:['नालंदा','रोहतास','पूर्णिया','सीवान'],a:0,e:'प्राचीन नालंदा महाविहार के अवशेष नालंदा जिले में हैं।'},
  {q:'महाबोधि मंदिर कहाँ स्थित है?',o:['राजगीर','वैशाली','बोधगया','पावापुरी'],a:2,e:'महाबोधि मंदिर बोधगया में स्थित है।'},
  {q:'चंपारण सत्याग्रह किस वर्ष हुआ था?',o:['1905','1917','1920','1930'],a:1,e:'महात्मा गांधी ने 1917 में चंपारण सत्याग्रह का नेतृत्व किया।'},
  {q:'बिहार बंगाल से अलग होकर अलग प्रांत कब बना?',o:['1905','1911','1912','1936'],a:2,e:'बिहार-उड़ीसा प्रांत का गठन 1912 में हुआ था।'},
  {q:'डॉ. राजेंद्र प्रसाद का जन्म बिहार के किस स्थान पर हुआ था?',o:['जीरादेई','बख्तियारपुर','आरा','दरभंगा'],a:0,e:'डॉ. राजेंद्र प्रसाद का जन्म जीरादेई, तत्कालीन सारण जिले में हुआ था।'},
  {q:'बिहार का शोक किस नदी को कहा जाता है?',o:['गंडक','सोन','कोसी','पुनपुन'],a:2,e:'बार-बार बाढ़ की विभीषिका के कारण कोसी को बिहार का शोक कहा जाता है।'},
  {q:'वाल्मीकि टाइगर रिजर्व बिहार के किस जिले में है?',o:['पूर्वी चंपारण','पश्चिम चंपारण','जमुई','कटिहार'],a:1,e:'वाल्मीकि टाइगर रिजर्व पश्चिम चंपारण जिले में स्थित है।'},
  {q:'गंगा नदी बिहार में सामान्यतः किस दिशा में बहती है?',o:['उत्तर से दक्षिण','दक्षिण से उत्तर','पश्चिम से पूर्व','पूर्व से पश्चिम'],a:2,e:'गंगा बिहार के मैदानी भाग में सामान्यतः पश्चिम से पूर्व बहती है।'},
  {q:'भारतीय संविधान को संविधान सभा ने कब अंगीकृत किया?',o:['15 अगस्त 1947','26 नवंबर 1949','26 जनवरी 1950','2 अक्टूबर 1950'],a:1,e:'संविधान सभा ने 26 नवंबर 1949 को संविधान अंगीकृत किया।'},
  {q:'भारतीय संविधान पूर्ण रूप से कब लागू हुआ?',o:['26 नवंबर 1949','15 अगस्त 1947','26 जनवरी 1950','1 जनवरी 1950'],a:2,e:'भारतीय संविधान 26 जनवरी 1950 को लागू हुआ।'},
  {q:'मौलिक अधिकार भारतीय संविधान के किस भाग में दिए गए हैं?',o:['भाग II','भाग III','भाग IV','भाग IVA'],a:1,e:'मौलिक अधिकार संविधान के भाग III में अनुच्छेद 12 से 35 तक हैं।'},
  {q:'जीवन और व्यक्तिगत स्वतंत्रता का संरक्षण किस अनुच्छेद में है?',o:['अनुच्छेद 14','अनुच्छेद 19','अनुच्छेद 21','अनुच्छेद 32'],a:2,e:'अनुच्छेद 21 जीवन और व्यक्तिगत स्वतंत्रता का संरक्षण करता है।'},
  {q:'राज्यसभा के बारे में कौन-सा कथन सही है?',o:['यह हर पाँच वर्ष में भंग होती है','यह स्थायी सदन है','इसके सभी सदस्य सीधे चुने जाते हैं','इसका कार्यकाल छह महीने है'],a:1,e:'राज्यसभा स्थायी सदन है; इसके लगभग एक-तिहाई सदस्य प्रत्येक दो वर्ष में सेवानिवृत्त होते हैं।'},
  {q:'भारत के राज्यपाल की नियुक्ति कौन करता है?',o:['प्रधानमंत्री','मुख्यमंत्री','राष्ट्रपति','मुख्य न्यायाधीश'],a:2,e:'राज्यपाल की नियुक्ति राष्ट्रपति करते हैं।'},
  {q:'लोकसभा सदस्य बनने की न्यूनतम आयु कितनी है?',o:['21 वर्ष','25 वर्ष','30 वर्ष','35 वर्ष'],a:1,e:'लोकसभा चुनाव लड़ने के लिए न्यूनतम आयु 25 वर्ष है।'},
  {q:'दांडी मार्च किस वर्ष शुरू हुआ था?',o:['1919','1922','1930','1942'],a:2,e:'महात्मा गांधी ने नमक कानून के विरोध में 1930 में दांडी मार्च शुरू किया।'},
  {q:'बल का SI मात्रक क्या है?',o:['जूल','वाट','न्यूटन','पास्कल'],a:2,e:'बल का SI मात्रक न्यूटन है।'},
  {q:'प्रकाश संश्लेषण में पौधे मुख्यतः किस वर्णक का उपयोग करते हैं?',o:['हीमोग्लोबिन','क्लोरोफिल','मेलानिन','कैरोटीन केवल'],a:1,e:'क्लोरोफिल प्रकाश ऊर्जा को अवशोषित करने में मुख्य भूमिका निभाता है।'}
 ];
 function ensureDemoTestSeries(c){
  const s=c.subjects.find(x=>x.name===SUBJECTS[0]);if(!s)return;
  let ch=s.chapters.find(x=>x.demoMarker===DEMO_MARKER);
  if(!ch){
   ch={name:'Bihar Police SI Demo Mock Test Series',demoMarker:DEMO_MARKER,materials:[],practiceSets:[]};
   s.chapters.push(ch);
  }
  ch.practiceSets=Array.isArray(ch.practiceSets)?ch.practiceSets:[];
  if(!ch.practiceSets.some(x=>x&&x.demoMarker===DEMO_MARKER)){
   ch.practiceSets.push({name:'Demo Practice Set 1 (20 प्रश्न)',demoMarker:DEMO_MARKER,published:true,questions:DEMO_QUESTIONS});
   if(typeof saveSaved==='function')saveSaved();
  }
 }
 function isBiharCourse(){return activeCourseIndex>=0&&courses[activeCourseIndex]&&courses[activeCourseIndex].biharSiSection===true}
 function isAdmin(){return role==='Admin'}
 function header(title,subtitle,back,action){
  return '<div class="welcome"><div>'+(back?'<button class="btn ghost" style="margin-bottom:12px" onclick="'+back+'">← वापस जाएँ</button>':'')+'<h1>'+title+'</h1><div class="muted">'+subtitle+'</div></div>'+(action||'')+'</div>';
 }
 function coursePage(){
  const c=courses[activeCourseIndex];
  return header('🛡️ Bihar SI','Bihar Police Sub Inspector · Premium ₹99/month · भुगतान व्यवस्था तैयार हो रही है','go(\'Dashboard\')','')+'<div class="notice">Premium Course की तैयारी चल रही है। Google Play Payment अभी चालू नहीं है, इसलिए फिलहाल सभी विद्यार्थियों का मौजूदा Access खुला रहेगा। भुगतान शुरू होने से पहले कोई शुल्क नहीं लिया जाएगा।</div>'+
   '<div class="card"><h3>अपनी तैयारी शुरू करें</h3><p class="muted">विषय चुनें → Series खोलें → Practice Set हल करें।</p><div class="grid">'+
   '<div class="stat"><div class="label">कुल विषय</div><strong>'+c.subjects.length+'</strong></div>'+
   '<div class="stat"><div class="label">कुल Series</div><strong>'+c.subjects.reduce((n,s)=>n+s.chapters.length,0)+'</strong></div>'+
   '</div></div>'+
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
   let attemptData=null;
   try{const raw=role==='Student'?localStorage.getItem('oc_attempt_'+String(window.studentIdentity||user||'student').toLowerCase()+'_'+[activeCourseIndex,activeSubjectName,activeChapterName,i].join('_')):null;const parsed=raw?JSON.parse(raw):null;attemptData=Array.isArray(parsed)?(parsed[parsed.length-1]||null):parsed;}catch(e){}
   const attempt=!!attemptData;
   let status=attempt?' · Attempted: '+attemptData.score+'/'+attemptData.total:'';

   return '<div class="card" style="margin:10px 0"><div class="row"><div><h3>'+esc(obj.name||('Practice Set '+(i+1)))+'</h3><p class="muted">'+count+' प्रश्न'+status+'</p></div><span class="tag">'+(obj.published===true?'Published':(isAdmin()?'Draft':'Practice'))+'</span></div><div class="row" style="margin-top:12px;flex-wrap:wrap">'+
    (isAdmin()?'<button class="btn secondary" onclick="addQuestionsToSet('+i+')">＋ प्रश्न जोड़ें</button><button class="btn secondary" onclick="cleanupDuplicateSetQuestions('+i+')">Duplicate प्रश्न हटाएँ</button>':'')+
    (isAdmin()&&obj.published!==true?'<button class="btn" onclick="publishBiharSet('+i+')">Publish Set</button>':'')+
    (count?(attempt?'<button class="btn secondary" onclick="viewChapterResult('+i+')">View Results</button><button class="btn" onclick="openChapterPractice('+i+',true)">Reattempt →</button>':'<button class="btn" onclick="openChapterPractice('+i+')">Start Test →</button>'):'<span class="muted">प्रश्न Admin द्वारा जोड़े जाने बाकी हैं।</span>')+
    '</div></div>';
  }).join('');
  return header(esc(ch.name),'Series · '+esc(s.name),'openSubject(courses[activeCourseIndex].subjects.indexOf(courses[activeCourseIndex].subjects.find(x=>x.name===activeSubjectName)))','')+
   '<div class="card"><h3>Practice Sets</h3><p class="muted">इस Series के सभी Practice Sets यहाँ मिलेंगे।</p>'+
   (isAdmin()?'<button class="btn" onclick="addPracticeSet()">＋ नया Practice Set बनाएँ / MCQ Import करें</button>':'')+'</div>'+
   (sets||'<div class="card empty">अभी कोई Practice Set उपलब्ध नहीं है। Admin के Publish करने के बाद यहाँ दिखाई देंगे।</div>');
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
  // Add Bihar SI to the existing courses array BEFORE rendering the original dashboard.
  // The existing courseCards() then displays it alongside all other course cards.
  ensureBiharCourse();
  return oldDashboard.apply(this,arguments);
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
