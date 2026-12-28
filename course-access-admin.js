/* Admin controls for the shared Free / Premium course catalogue.
   Course type is catalogue metadata; payment enforcement stays disabled until Play Billing is verified. */
(function(){
  'use strict';
  function persistCourseChange(){
    if(typeof saveSaved==='function') saveSaved();
    if(typeof render==='function') render();
  }
  window.addCourse=function(){
    if(role!=='Admin'){toast('Course केवल Admin जोड़ सकता है।');return;}
    const name=prompt('नए Course का नाम लिखें');
    if(!name||!name.trim())return;
    const cls=prompt('Class / Exam लिखें (जैसे Class 8 या Bihar SI)','Class 8');
    if(!cls||!cls.trim())return;
    const isPaid=confirm('इस Course को PAID बनाना है?\nOK = Paid (₹99/month Premium)\nCancel = Free');
    const course={
      name:name.trim(),cls:cls.trim(),teacher:user,type:isPaid?'Paid':'Free',
      accessPlanConfigured:true,progress:0,icon:'📘'
    };
    if(isPaid){
      course.monthlyPrice=99;
      course.sharedPlanId='premium_monthly';
      course.paymentStatus='setup_pending';
      course.accessMode='temporary_open';
    }
    courses.push(course);
    persistCourseChange();
    toast(isPaid?'Paid Course जोड़ दिया गया। ₹99 Premium plan लागू होगा।':'Free Course जोड़ दिया गया।');
  };
  window.setCourseAccessType=function(index){
    if(role!=='Admin'||!courses[index])return;
    const c=courses[index];
    const makePaid=c.type!=='Paid';
    const label=makePaid?'Paid (₹99/month Premium)':'Free';
    if(!confirm('“'+c.name+'” को '+label+' करना है?'))return;
    c.type=makePaid?'Paid':'Free';
    c.accessPlanConfigured=true;
    if(makePaid){
      c.monthlyPrice=99;
      c.sharedPlanId='premium_monthly';
      c.paymentStatus='setup_pending';
      c.accessMode='temporary_open';
    }else{
      delete c.monthlyPrice;
      delete c.sharedPlanId;
      delete c.paymentStatus;
      delete c.accessMode;
    }
    persistCourseChange();
    toast(makePaid?'Course अब Premium में है।':'Course अब Free है।');
  };
  const previousCards=window.courseCards;
  window.courseCards=function(){
    const list=role==='Student'
      ? courses.map((c,i)=>({c,i})).filter(x=>x.c.cls===klass||x.c.type==='Free'||x.c.biharSiSection===true)
      : courses.map((c,i)=>({c,i}));
    if(!list.length)return '<div class="card empty">अभी कोई course उपलब्ध नहीं है। Admin से course जोड़ें।</div>';
    return '<div class="coursegrid">'+list.map(({c,i})=>{
      if(typeof ensureCourseStructure==='function')ensureCourseStructure(c);
      const adminControl=role==='Admin'
        ? '<button class="btn ghost" onclick="setCourseAccessType('+i+')">'+(c.type==='Paid'?'Make Free':'Make Paid')+'</button>'
        : '';
      return '<div class="card course"><div class="courseart"><b>'+safeText(c.icon||'📘')+'</b><span class="tag '+(c.type==='Paid'?'paid':'')+'">'+(c.type==='Paid'?'PAID · ₹99/MONTH':'FREE')+'</span></div><div class="coursebody"><h3>'+safeText(c.name)+'</h3><p>'+safeText(c.cls)+' · '+safeText(c.teacher||'Online Coaching')+'</p><div class="row"><span class="muted">Progress</span><b style="font-size:12px">'+(Number(c.progress)||0)+'%</b></div><div class="progress"><i style="width:'+(Number(c.progress)||0)+'%"></i></div><div class="row" style="flex-wrap:wrap"><button class="btn secondary" onclick="openCourse('+i+')">'+(role==='Student'?'Continue Learning':'View Course')+'</button>'+adminControl+'</div></div></div>';
    }).join('')+'</div>';
  };
})();
