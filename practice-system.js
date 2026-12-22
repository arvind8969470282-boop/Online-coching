/* Student practice + wrong-answer notebook MVP */
(function(){
const KEY='oc_practice_v1';
const bank=[
{q:'पौधों में भोजन बनाने की प्रक्रिया क्या कहलाती है?',o:['श्वसन','प्रकाश संश्लेषण','वाष्पोत्सर्जन','पाचन'],a:1,e:'हरे पौधे सूर्य के प्रकाश की सहायता से प्रकाश संश्लेषण द्वारा भोजन बनाते हैं।'},
{q:'मानव शरीर की सबसे बड़ी ग्रंथि कौन-सी है?',o:['अग्न्याशय','थायरॉइड','यकृत','पीयूष'],a:2,e:'यकृत (Liver) मानव शरीर की सबसे बड़ी ग्रंथि है।'},
{q:'बल की SI इकाई क्या है?',o:['जूल','न्यूटन','वाट','पास्कल'],a:1,e:'बल की SI इकाई न्यूटन (N) है।'},
{q:'रक्त का लाल रंग किसके कारण होता है?',o:['प्लाज्मा','हीमोग्लोबिन','प्लेटलेट्स','इंसुलिन'],a:1,e:'लाल रक्त कणिकाओं में हीमोग्लोबिन रक्त को लाल रंग देता है।'},
{q:'जल का रासायनिक सूत्र क्या है?',o:['CO₂','O₂','H₂O','NaCl'],a:2,e:'जल के एक अणु में दो हाइड्रोजन और एक ऑक्सीजन परमाणु होता है।'},
{q:'पृथ्वी का प्राकृतिक उपग्रह कौन है?',o:['मंगल','चंद्रमा','शुक्र','सूर्य'],a:1,e:'चंद्रमा पृथ्वी का प्राकृतिक उपग्रह है।'},
{q:'विटामिन C की कमी से कौन-सा रोग होता है?',o:['रिकेट्स','स्कर्वी','बेरी-बेरी','रतौंधी'],a:1,e:'विटामिन C की कमी से स्कर्वी रोग होता है।'},
{q:'ध्वनि किस माध्यम में यात्रा नहीं कर सकती?',o:['जल','वायु','इस्पात','निर्वात'],a:3,e:'ध्वनि को संचरण के लिए माध्यम चाहिए; निर्वात में ध्वनि नहीं चलती।'},
{q:'मानव हृदय में कितने कक्ष होते हैं?',o:['दो','तीन','चार','पाँच'],a:2,e:'मानव हृदय में दो आलिंद और दो निलय, कुल चार कक्ष होते हैं।'},
{q:'पौधों में जल का परिवहन मुख्यतः किस ऊतक से होता है?',o:['फ्लोएम','जाइलम','एपिडर्मिस','क्लोरोफिल'],a:1,e:'जाइलम जड़ों से जल और खनिजों को पौधे के अन्य भागों तक पहुँचाता है।'}
];
let wrong=[];try{wrong=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){}
let active=bank;
function persistWrong(){localStorage.setItem(KEY,JSON.stringify(wrong));window.dispatchEvent(new CustomEvent('oc-wrong-questions-updated'))}\nfunction esc(x){return String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function testPage(){active=bank;return '<div class="welcome"><div><h1>Science Practice Test</h1><div class="muted">10 MCQ · उत्तर जमा करने पर score और explanation</div></div></div><form id="practiceForm" class="card">'+bank.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+esc(q.q)+'</b>'+q.o.map((o,j)=>'<label class="option"><input type="radio" name="p'+i+'" value="'+j+'" required> '+esc(o)+'</label>').join('')+'</div>').join('')+'<button class="btn" style="margin-top:16px">Submit Test</button></form><div id="practiceResult"></div>'}
function wrongPage(){return '<div class="welcome"><div><h1>Wrong Questions</h1><div class="muted">गलत हुए प्रश्नों की दोबारा तैयारी</div></div>'+(wrong.length?'<button class="btn" onclick="startWrongRetest()">Retest</button>':'')+'</div>'+(wrong.length?'<div class="card">'+wrong.map((q,i)=>'<div class="quizq"><b>'+esc(q.q)+'</b><p class="muted">सही उत्तर: '+esc(q.o[q.a])+'</p><p>'+esc(q.e)+'</p><button class="btn secondary" onclick="removeWrong('+i+')">समझ लिया · हटाएँ</button></div>').join('')+'</div>':'<div class="card empty">शाबाश! अभी कोई गलत प्रश्न सेव नहीं है।')+'</div>'}
function submitTest(f,items){const d=new FormData(f);let score=0,miss=[];items.forEach((q,i)=>{let v=Number(d.get('p'+i));if(v===q.a){score++;wrong=wrong.filter(w=>w.q!==q.q)}else{if(!wrong.some(w=>w.q===q.q))wrong.push(q);miss.push(q)}});persistWrong();let pct=Math.round(score/items.length*100);document.getElementById('practiceResult').innerHTML='<div class="card"><h2>आपका Result: '+score+'/'+items.length+' ('+pct+'%)</h2><p class="muted">गलत प्रश्न Error Notebook में सेव: '+miss.length+'</p>'+items.map((q,i)=>'<div class="quizq"><b>'+(i+1)+'. '+esc(q.q)+'</b><p>सही उत्तर: '+esc(q.o[q.a])+'</p><p class="muted">'+esc(q.e)+'</p></div>').join('')+'<button class="btn" onclick="go(\'Wrong Questions\')">Wrong Questions देखें</button></div>'}
const base=window.render;
window.render=function(){base();if(page==='Online Test'&&role==='Student'){document.getElementById('main').innerHTML=testPage();document.getElementById('practiceForm').onsubmit=e=>{e.preventDefault();submitTest(e.currentTarget,active)}}else if(page==='Wrong Questions'){document.getElementById('main').innerHTML=wrongPage()}};
window.startWrongRetest=function(){active=wrong.slice();page='Online Test';window.render();document.getElementById('main').querySelector('h1').textContent='Wrong Questions Retest';document.getElementById('main').querySelector('.muted').textContent=active.length+' saved questions';document.getElementById('practiceForm').onsubmit=e=>{e.preventDefault();submitTest(e.currentTarget,active)}};
window.removeWrong=function(i){wrong.splice(i,1);persistWrong();window.render()};
if(window.menus&&menus.Student&&!menus.Student.includes('Wrong Questions'))menus.Student.push('Wrong Questions');
})();
