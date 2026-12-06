(function(){
  'use strict';
  const root=document.getElementById('evaluationsPage'),F=window.FacultyEngine;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=v=>v==null?'Not supplied':Number(v).toLocaleString('en-US',{maximumFractionDigits:1});
  const percent=v=>v==null?'Unavailable':(100*v).toFixed(1)+'%';
  const name=p=>p.first_name+' '+p.last_name;
  const reportsLink='https://uscedu.sharepoint.com/:f:/r/sites/AcademicProgramManagement/Shared%20Documents/Faculty%20Evaluation%20AI%20Project/AY%202025-2026/20253';
  const reportsButton=()=>academic().year!=='2025-26'?'':'<a class="btn" href="'+reportsLink.replace(/20253$/,model?.combined||model?.payload.termCode==='20261'?'':(model?.payload.termCode||'20253'))+'" target="_blank" rel="noopener noreferrer">Open evaluation reports in SharePoint ↗</a>';
  const score=v=>v==null?'Not supplied':Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  let config=null,client=null,model=null,selected=null,view='directory',state={program:'all',query:'',coverage:'all'},epoch=0,lockTimer=null;
  let feedbackState={faculty:'all',course:'all',section:'all',question:'all',query:'',page:1,pageSize:10};
  let chartState={metric:F.categories[0][0],mode:'own'},comparisonState={metric:F.categories[0][0],mode:'course',course:'ACAD 176'},feedbackReturnView='directory';
  let connecting=false,datasets=[],selectedTerms=[],collectionIndex=null,pageHeaders={},loadingTerms=false;
  const academic=()=>model?.period||F.period(model?.payload.termCode||'20253');
  function changeSemester(choice){
    const codes=choice==='all'?datasets.map(t=>t.termCode):Array.isArray(choice)?[...new Set(choice)]:[choice];
    const terms=datasets.filter(t=>codes.includes(t.termCode));
    if(!terms.length||terms.length!==codes.length)throw Error('Choose at least one available semester.');
    model=F.combine(terms,window.PLANNER_DATA);selectedTerms=terms.map(t=>t.termCode).sort();comparisonState.activeAssignment=null;
    const years=F.academicYears(terms),available=datasets.filter(t=>years.some(g=>g.year===F.period(t.termCode).year));
    if(terms.length>1&&years.length===1&&terms.length<available.length)model.period={...model.period,label:selectedTerms.map(c=>F.period(c).label).join(' + ')};
    view=view==='comparison'?'comparison':'directory';state={program:'all',query:'',coverage:'all'};
    feedbackState={faculty:'all',course:'all',section:'all',question:'all',query:'',page:1,pageSize:10};chartState={metric:F.categories[0][0],mode:'own'};
  }
  async function ensureSemesters(codes,current,onProgress=()=>{}){
    const index=collectionIndex,headers={...pageHeaders};
    const missing=codes.filter(code=>!datasets.some(t=>t.termCode===code&&Array.isArray(t.assignments)));
    if(!index&&missing.length)throw Error('Faculty semester information is unavailable. Refresh records.');
    for(let offset=0;offset<missing.length;offset+=3){
      if(current!==epoch)return;
      onProgress('Loading selected semesters '+(offset+1)+'–'+Math.min(offset+3,missing.length)+' of '+missing.length+'…');
      const batch=await Promise.all(missing.slice(offset,offset+3).map(async code=>{
        const response=await fetch('/api/faculty?term='+encodeURIComponent(code)+'&version='+encodeURIComponent(index.preparedAt),{headers,cache:'no-store',credentials:'same-origin'});
        let data;try{data=await response.json();}catch{throw Error('A faculty semester returned an invalid response.');}
        if(!response.ok)throw Error(data.error||'A faculty semester could not be loaded. Refresh records to try again.');
        if(data.schemaVersion!==2||data.preparedAt!==index.preparedAt||!Array.isArray(data.terms)||data.terms.length!==1||data.terms[0].termCode!==code)throw Error('Faculty semesters did not match. Refresh records to try again.');
        return data.terms[0];
      }));
      if(current!==epoch)return;
      for(const term of batch)datasets[datasets.findIndex(t=>t.termCode===term.termCode)]=term;
    }
  }
  function setSemesterBusy(){
    document.querySelectorAll('[data-faculty-year], [data-faculty-semester], #facultySelectAllTerms, #facultyRefresh').forEach(n=>n.disabled=loadingTerms);
    root.setAttribute('aria-busy',String(loadingTerms));
  }
  function chooseSemesters(choice,focusId){
    if(loadingTerms)return;
    const codes=choice==='all'?datasets.map(t=>t.termCode):[...new Set(choice)];
    const apply=()=>{changeSemester(codes);render();document.getElementById(focusId)?.focus({preventScroll:true});};
    if(codes.every(c=>datasets.some(t=>t.termCode===c&&Array.isArray(t.assignments)))){apply();return;}
    const current=epoch;loadingTerms=true;setSemesterBusy();
    const hint=document.getElementById('facultySemesterHint');hint.className='';
    ensureSemesters(codes,current,text=>{if(current===epoch)hint.textContent=text;}).then(()=>{
      if(current!==epoch)return;loadingTerms=false;apply();
    }).catch(error=>{
      if(current!==epoch)return;loadingTerms=false;render();
      const status=document.getElementById('facultySemesterHint');status.textContent=error.message;status.className='faculty-error';
    });
  }
  function semesterPicker(){
    return '<section id="facultyPeriodChooser" class="faculty-period-disclosure faculty-period-always"><fieldset class="faculty-period-picker"><legend>Academic years &amp; semesters</legend><div class="faculty-period-help"><span id="facultySemesterHint" role="status" aria-live="polite">Check one or more years, or choose individual semesters.</span><button type="button" id="facultySelectAllTerms" class="faculty-select-all">Select all years</button></div><div class="faculty-year-options">'+F.academicYears(datasets).map(group=>{
      const count=group.terms.filter(t=>selectedTerms.includes(t.termCode)).length;
      return '<div class="faculty-year-group" role="group" aria-labelledby="facultyYearLabel-'+esc(group.year)+'"><label class="faculty-year-choice"><input type="checkbox" id="facultyYear-'+esc(group.year)+'" data-faculty-year="'+esc(group.year)+'" '+(count===group.terms.length?'checked':'')+' aria-describedby="facultyYearCount-'+esc(group.year)+'"><span id="facultyYearLabel-'+esc(group.year)+'">'+esc(group.label)+'</span></label><span class="faculty-year-count" id="facultyYearCount-'+esc(group.year)+'">'+count+' of '+group.terms.length+' semesters selected</span><div class="faculty-semester-options">'+group.terms.map(t=>'<label class="faculty-semester-choice" for="facultyTerm-'+esc(t.termCode)+'"><input type="checkbox" id="facultyTerm-'+esc(t.termCode)+'" data-faculty-semester="'+esc(t.termCode)+'" '+(selectedTerms.includes(t.termCode)?'checked':'')+' aria-describedby="facultySemesterHint"><span>'+esc(t.label)+'</span></label>').join('')+'</div></div>';
    }).join('')+'</div></fieldset></section>';
  }
  function button(text,id,primary=false){return '<button type="button" class="btn '+(primary?'primary':'')+'" id="'+id+'">'+text+'</button>';}
  function lock(message='Open your faculty data'){
    epoch++;clearTimeout(lockTimer);model=null;datasets=[];collectionIndex=null;pageHeaders={};loadingTerms=false;selected=null;comparisonState={metric:F.categories[0][0],mode:'course',course:'ACAD 176'};feedbackReturnView='directory';chartState={metric:F.categories[0][0],mode:'own'};feedbackState={faculty:'all',course:'all',section:'all',question:'all',query:'',page:1,pageSize:10};
    root.innerHTML='<section class="card faculty-lock"><div class="eyebrow">FACULTY & TEACHING</div><h2>Connected faculty workspace</h2><p>Faculty records load automatically from the connected source for authorized reviewers.</p><div class="faculty-lock-actions">'+button('Sign in','facultyConnect',true)+'</div><div id="facultyAccessMessage" role="status" aria-live="polite">'+esc(message)+'</div></section>';
    document.getElementById('facultyConnect').onclick=()=>connect(true);
  }

  async function initClient(){
    if(client)return client;
    if(!window.msal)throw Error('The sign-in library is unavailable. Ask the administrator to rebuild with dependencies installed.');
    client=new msal.PublicClientApplication({auth:{clientId:config.clientId,authority:'https://login.microsoftonline.com/'+config.tenantId,redirectUri:location.origin+'/auth-redirect.html'},cache:{cacheLocation:'sessionStorage'}});
    await client.initialize();return client;
  }
  async function connect(interactive=false){
    if(connecting)return;connecting=true;
    const current=epoch,connectButton=document.getElementById('facultyConnect'),message=document.getElementById('facultyAccessMessage');
    connectButton.disabled=true;message.textContent='Checking the faculty connection…';
    try{
      let response=await fetch('/api/faculty-config',{cache:'no-store'});
      if(!response.ok)throw Error('The faculty connection could not be checked.');
      const nextConfig=await response.json();if(current!==epoch)return;config=nextConfig;
      if(config.mode==='unconfigured')throw Error('The connected source needs administrator setup. No faculty records have been loaded.');
      const headers={};
      if(config.mode==='netlify'){
        if(!window.FacultyIdentity)throw Error('The sign-in module is unavailable. Please refresh the page.');
        const user=await window.FacultyIdentity.getUser();
        if(!user){message.textContent='Sign in to load your private faculty records automatically.';if(interactive)window.FacultyIdentity.open();return;}
      }else if(config.mode==='entra'){
        await initClient();let account=client.getActiveAccount()||client.getAllAccounts()[0],token;
        if(account){try{token=await client.acquireTokenSilent({scopes:[config.scope],account});}catch(error){if(!(error instanceof msal.InteractionRequiredAuthError))throw error;}}
        if(!token&&!account&&!interactive){try{token=await client.ssoSilent({scopes:[config.scope]});}catch(error){if(!(error instanceof msal.InteractionRequiredAuthError)&&!['monitor_window_timeout','silent_sso_error','third_party_cookies_blocked'].includes(error.errorCode))throw error;}}
        if(!token&&!interactive){message.textContent='Sign in with USC to load your faculty records. No file selection is needed.';return;}
        if(!token){token=await client.acquireTokenPopup({scopes:[config.scope],...(account?{account}:{prompt:'select_account'})});}
        if(current!==epoch)return;client.setActiveAccount(token.account);headers.Authorization='Bearer '+token.accessToken;
      }else if(config.mode!=='local'||location.hostname!=='127.0.0.1')throw Error('Unsupported faculty connection mode.');
      message.textContent='Loading and validating faculty records…';
      response=await fetch('/api/faculty?index=1',{headers,cache:'no-store',credentials:'same-origin'});
      let payload;try{payload=await response.json();}catch{throw Error('The faculty service returned an invalid response.');}
      if(!response.ok)throw Error(payload.error||'Faculty records are unavailable.');
      if(current!==epoch)return;
      if(payload.schemaVersion===3){
        if(payload.delivery!=='semester-pages'||typeof payload.preparedAt!=='string'||!Array.isArray(payload.terms)||!payload.terms.length||payload.terms.length>60)throw Error('The faculty semester index is invalid.');
        const codes=payload.terms.map(t=>t.termCode);
        if(codes.some(c=>typeof c!=='string'||!/^20\d{2}[123]$/.test(c))||new Set(codes).size!==codes.length)throw Error('The faculty semester index is invalid.');
        collectionIndex=payload;pageHeaders={...headers};
        datasets=F.unpack({schemaVersion:2,terms:codes.map(termCode=>({schemaVersion:1,termCode}))});
        const requested=selectedTerms.length&&selectedTerms.every(c=>codes.includes(c))?[...selectedTerms]:[datasets[0].termCode];
        await ensureSemesters(requested,current,text=>{message.textContent=text;});
        if(current!==epoch)return;
        changeSemester(requested);
      }else{
        collectionIndex=null;pageHeaders={};datasets=F.unpack(payload);
        changeSemester(selectedTerms.length&&selectedTerms.every(c=>datasets.some(t=>t.termCode===c))?selectedTerms:datasets[0].termCode);
      }
      lockTimer=setTimeout(()=>{if(client)client.clearCache();if(config?.mode==='netlify')window.FacultyIdentity?.logout();lock('Session locked. Sign in to reload connected records.');},20*60*1000);
      render();
    }catch(error){
      if(current!==epoch)return;
      message.textContent=error.message||'Faculty records could not be loaded.';message.className='faculty-error';
    }finally{connecting=false;connectButton.disabled=false;}
  }
  function kpi(label,value,note){return '<article class="kpi"><div class="kpi-label">'+label+'</div><div class="kpi-value">'+value+'</div><div class="kpi-note">'+note+'</div></article>';}
  function render(){
    const selection=F.select(model,state),s=selection.summary,total=F.summary(model.sections);
    const sources=model.payload.provenance,feedbackPerson=model.profiles.find(p=>p.faculty_id===feedbackState.faculty),resultsText=view==='feedback'&&feedbackPerson?name(feedbackPerson)+' · feedback from this professor’s records in the selected periods.':selection.profiles.length+' faculty · '+s.sections+' sections in view. Selected-period coverage: '+total.evaluated+' of '+total.sections+'.';
    root.innerHTML='<section class="faculty-intro card faculty-intro-compact"><div><h2>Faculty Teaching Review <span class="faculty-term">'+esc(academic().label)+'</span></h2><div class="faculty-access-badge"><span aria-hidden="true">●</span> '+(config.mode==='file'?'Opened on this device':config.mode==='local'?'Private local preview':'Restricted review')+'</div></div><div class="faculty-toolbar">'+button('Export AAR (.csv)','facultyAAR',true)+button('Refresh records','facultyRefresh')+'<details class="faculty-more"><summary class="btn">More actions ▾</summary><div>'+button('Lock workspace','facultyLock')+reportsButton()+'</div></details></div></section>'+
      '<section class="card faculty-scope" aria-label="Choose academic year and semesters"><form id="facultyFilters" class="faculty-filters" role="search">'+semesterPicker()+'<label>Program<select id="facultyProgram"><option value="all">All programs</option><option>ACAD</option><option>IDSN</option><option>PRIN</option></select></label><label class="faculty-search-label">Search faculty, course, or section<input id="facultySearch" type="search" placeholder="e.g. faculty name, ACAD 174, 10200" value="'+esc(state.query)+'"></label><label>Section coverage<select id="facultyCoverage"><option value="all">All sections</option><option value="evaluated">Evaluation record available</option><option value="missing">No evaluation record</option><option value="coTaught">Co-taught sections</option></select></label>'+button('Reset','facultyReset')+'</form></section>'+
      '<div class="faculty-kpis kpi-grid">'+kpi('FACULTY IN SELECTED RECORDS',num(selection.profiles.length),'Evaluation export roster; not the full faculty census')+kpi('ENROLLMENT SECTIONS',num(s.sections),num(s.enrollment)+' course enrollments · not unique students')+kpi('EVALUATION COVERAGE',s.evaluated+' <small>/ '+s.sections+'</small>','Sections with a faculty evaluation record')+kpi('CO-TAUGHT SECTIONS',num(s.coTaught),'Each section is counted once in enrollment totals')+'</div>'+
      '<section class="faculty-context faculty-context-single" aria-label="Data interpretation"><div><strong>Student credit hours</strong><span>'+(s.sections===0?'No sections':s.unknownUnitSections===s.sections?'Not available':num(s.knownSch)+' known student credit hours')+'</span><small>'+s.unknownUnitSections+' sections / '+num(s.unknownUnitEnrollment)+' enrollments have unverified units. Enrollment × course units.</small></div></section>'+
      '<section class="card faculty-workspace">'+
      '<div class="faculty-viewbar"><div role="tablist" aria-label="Faculty workspace view">'+[['directory','Faculty directory'],['comparison','Compare instructors'],['coverage','Section coverage'],['feedback','Student feedback'],['quality','Data quality']].map(([id,label])=>'<button type="button" role="tab" id="facultyTab-'+id+'" aria-controls="facultyPanel" aria-selected="'+(view===id)+'" tabindex="'+(view===id?'0':'-1')+'" data-faculty-view="'+id+'">'+label+'</button>').join('')+'</div>'+button('Export section coverage','facultyExport')+'</div><p class="fine faculty-results" id="facultyResults" aria-live="polite">'+esc(resultsText)+'</p><div role="tabpanel" id="facultyPanel" aria-labelledby="facultyTab-'+view+'">'+(view==='directory'?directory(selection):view==='comparison'?courseComparison(selection):view==='coverage'?coverage(selection.sections):view==='feedback'?feedbackNavigation()+window.FeedbackView.render(model,selection,feedbackState,F)+feedbackNavigation():quality())+'</div></section>'+
      '<details class="card faculty-provenance"><summary>Sources, definitions & reporting limits</summary><p>ACAD 419 Professional Internship is excluded from faculty reporting, counts, comparisons and exports across all periods. Join key: term code + section number. Faculty assignments are a many-to-many relationship; co-taught enrollments overlap across faculty profiles. No school-wide headcount or workload total is inferred from assignments.</p><div>'+(model.combined?model.models:[model]).map(m=>'<p><strong>'+esc(m.period.label)+'</strong> · Enrollment source retrieved '+esc(m.source?.retrievedAt??'date unavailable')+'. Original observation date: '+esc(m.source?.originalAsOf??'not supplied')+'. Dataset prepared '+esc(m.payload.preparedAt)+'.</p>').join('')+'</div><ul>'+sources.sourceFiles.map(f=>'<li>'+esc(f.filename)+'</li>').join('')+'</ul><p>Missing evaluation records do not imply poor performance or that a section was not taught. Source category averages are not combined into an overall faculty score. Survey respondents may appear in multiple instructor evaluations. Written feedback, when included, uses submitted source records and automated masking; identifying narratives may remain. Raw source response rows are not loaded.</p></details>';
    bind();setSemesterBusy();
  }
  function feedbackNavigation(){return '<nav class="feedback-backbar" aria-label="Return to faculty workspace"><button type="button" class="btn primary" data-feedback-back>← Back to '+(feedbackReturnView==='comparison'?'instructor comparison':'faculty directory')+'</button><span>Return to evaluation scores and source context.</span></nav>';}
  function courseComparison(selection){
    if(!selection.sections.length||!selection.profiles.length)return '<div class="faculty-empty"><h3>No instructor assignments match these filters.</h3><p>Choose another period or reset the search.</p></div>';
    comparisonState.mode='course';comparisonState.lockCourseMode=true;
    const scoped={...model,sections:selection.sections,profiles:selection.profiles};
    return '<section class="faculty-comparison-workspace"><h3>Compare instructors teaching the same course</h3><p>Choose a course, a category, and the instructors to review. The same selected years and semesters apply.</p><p class="fine">Use ratings alongside the source comments, course context and shared assessment standards. Grades, grade distributions, assignment difficulty and common-rubric results are not included in this dashboard; an easy/hard grading conclusion cannot be established from these ratings.</p>'+window.FacultyVisuals.renderCharts(scoped,selection.profiles[0],F,comparisonState)+'</section>';
  }
  function directory(selection){
    if(!selection.profiles.length)return '<div class="faculty-empty"><h3>No faculty assignments match this view.</h3><p>Sections without assignments remain in Section coverage.</p>'+button('View section coverage','facultyShowCoverage')+'</div>';
    if(!selection.profiles.some(p=>p.faculty_id===selected))selected=selection.profiles[0].faculty_id;
    const person=selection.profiles.find(p=>p.faculty_id===selected);
    return '<div class="faculty-full-review"><div class="faculty-picker"><label for="facultyPerson">Faculty member<select id="facultyPerson">'+selection.profiles.map(p=>'<option value="'+esc(p.faculty_id)+'" '+(p.faculty_id===selected?'selected':'')+'>'+esc(name(p))+'</option>').join('')+'</select></label><p>'+selection.profiles.length+' faculty in this view · alphabetical by last name</p></div>'+profile(person)+'</div>';
  }

  function profile(p){return window.FacultyVisuals.decorate(window.FacultyReview.render(model,p,F),model,p,F,chartState);}
  function coverage(rows){return '<div class="table-wrap faculty-scroll"><table class="faculty-coverage-table"><caption class="sr-only">Section enrollment and evaluation coverage</caption><thead><tr><th scope="col">Course / section</th><th scope="col">Faculty assignments</th><th scope="col" class="num">Enrollments</th><th scope="col" class="num">Capacity</th><th scope="col">Evaluation coverage</th></tr></thead><tbody>'+(rows.map(s=>'<tr><th scope="row"><button type="button" class="course-link" data-open="'+esc(s.year+'|'+s.term+'|'+s.course)+'">'+esc(s.course)+'</button><span class="cell-sub">'+esc(s.title)+'</span><span class="cell-sub">Section '+esc(s.section)+' · '+esc(F.period(s.key.split(':')[0]).label)+'</span></th><td>'+(s.teaching.length?s.teaching.map(a=>'<button type="button" class="faculty-name" data-faculty-id="'+esc(a.faculty_id)+'">'+esc(name(a.faculty))+'</button>').join('<br>'):'<span class="faculty-muted">Assignment not supplied</span>')+'</td><td class="num">'+num(s.enrolled)+'</td><td class="num">'+num(s.capacity)+'</td><td><span class="faculty-pill '+(s.hasEvaluation?'':'faculty-pill-missing')+'">'+(s.hasEvaluation?'Record available':'Evaluation unavailable')+'</span>'+(s.coTaught?'<span class="cell-sub">Co-taught · counted once</span>':'')+'</td></tr>').join('')||'<tr><td colspan="5" class="faculty-empty">No sections match. Reset the filters to see the full term.</td></tr>')+'</tbody></table></div>';}
  function quality(){
    const all=F.summary(model.sections),issues=model.payload.issues;
    return '<div class="faculty-quality"><h3>'+esc(academic().label)+' reconciliation</h3><div class="faculty-quality-grid"><div><strong>'+all.evaluated+' of '+all.sections+' sections linked</strong><p>'+model.unmatched.length+' evaluation sections unmatched to the enrollment source.</p></div><div><strong>'+(all.sections-all.evaluated)+' sections without evaluations</strong><p>All are retained in enrollment. Evaluation eligibility requires source-owner confirmation.</p></div><div><strong>Unknown stays unknown</strong><p>Blank responses, TA flags, course units and teaching shares are not converted to zero.</p></div></div><p class="fine">This issue list covers the whole selected-period import; program/search filters do not change source-quality findings.</p><div class="table-wrap faculty-scroll"><table><thead><tr><th scope="col">Section</th><th scope="col">Record</th><th scope="col">Finding</th><th scope="col">Source context</th></tr></thead><tbody>'+issues.map(i=>'<tr><td>'+esc(i.section_id)+'</td><td>'+esc(model.profiles.find(p=>p.faculty_id===i.faculty_id)?name(model.profiles.find(p=>p.faculty_id===i.faculty_id)):'Section snapshot')+'</td><td>'+esc(i.issue)+'</td><td>'+esc(i.detail)+'</td></tr>').join('')+'</tbody></table></div></div>';
  }
  function navigateView(next){
    if(next==='feedback'&&view==='directory'){
      const person=F.select(model,state).profiles.find(p=>p.faculty_id===selected);
      feedbackState={faculty:person?.faculty_id||'all',course:'all',section:'all',question:'all',query:'',page:1,pageSize:feedbackState.pageSize||10};feedbackReturnView='directory';
    }
    view=next;
  }
  function bind(){
    document.querySelectorAll('[data-faculty-year]').forEach(input=>{
      const group=F.academicYears(datasets).find(g=>g.year===input.dataset.facultyYear),codes=group.terms.map(t=>t.termCode),count=codes.filter(c=>selectedTerms.includes(c)).length;
      input.indeterminate=count>0&&count<codes.length;
      input.onchange=e=>{const next=e.target.checked?[...new Set([...selectedTerms,...codes])]:selectedTerms.filter(c=>!codes.includes(c));
        if(!next.length){e.target.checked=true;document.getElementById('facultySemesterHint').textContent='Keep at least one semester selected.';return;}
        chooseSemesters(next,'facultyYear-'+group.year);};
    });
    if(document.getElementById('facultyPerson'))document.getElementById('facultyPerson').onchange=e=>{selected=e.target.value;feedbackState={faculty:selected,course:'all',section:'all',question:'all',query:'',page:1,pageSize:10};chartState={metric:F.categories[0][0],mode:'own'};render();document.getElementById('facultyPerson').focus();};
    document.querySelectorAll('[data-faculty-semester]').forEach(input=>input.onchange=e=>{
      const code=e.target.dataset.facultySemester,codes=e.target.checked?[...selectedTerms,code]:selectedTerms.filter(c=>c!==code);
      if(!codes.length){e.target.checked=true;document.getElementById('facultySemesterHint').textContent='Keep at least one semester selected.';return;}
      chooseSemesters(codes,'facultyTerm-'+code);
    });
    if(document.getElementById('facultySelectAllTerms'))document.getElementById('facultySelectAllTerms').onclick=()=>{chooseSemesters('all','facultySelectAllTerms');};
    document.getElementById('facultyProgram').value=state.program;document.getElementById('facultyCoverage').value=state.coverage;
    document.getElementById('facultyProgram').onchange=e=>{state.program=e.target.value;feedbackState.page=1;render();document.getElementById('facultyProgram').focus();};
    document.getElementById('facultyCoverage').onchange=e=>{state.coverage=e.target.value;feedbackState.page=1;render();document.getElementById('facultyCoverage').focus();};
    document.getElementById('facultySearch').oninput=e=>{const position=e.target.selectionStart;state.query=e.target.value;render();const input=document.getElementById('facultySearch');input.focus();try{input.setSelectionRange(position,position);}catch{}};
    document.getElementById('facultyFilters').onsubmit=e=>e.preventDefault();
    document.getElementById('facultyReset').onclick=()=>{state={program:'all',query:'',coverage:'all'};render();document.getElementById('facultySearch').focus();};
    document.getElementById('facultyLock').onclick=async()=>{lock('Workspace locked.');if(client)await client.clearCache();if(config?.mode==='netlify')await window.FacultyIdentity?.logout();document.getElementById('facultyConnect').focus();};
    document.getElementById('facultyRefresh').onclick=()=>{lock('Refreshing faculty records…');connect(false);};
    document.querySelectorAll('[data-feedback-back]').forEach(b=>b.onclick=()=>{view=feedbackReturnView;render();const tab=document.getElementById('facultyTab-'+view);tab.focus({preventScroll:true});tab.scrollIntoView({block:'start'});});
    document.querySelectorAll('[data-faculty-view]').forEach(b=>{
      b.onclick=()=>{navigateView(b.dataset.facultyView);render();document.getElementById('facultyTab-'+view).focus();};
      b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const views=['directory','comparison','coverage','feedback','quality'],i=views.indexOf(view),next=e.key==='Home'?views[0]:e.key==='End'?views[views.length-1]:views[(i+(e.key==='ArrowRight'?1:views.length-1))%views.length];navigateView(next);render();document.getElementById('facultyTab-'+view).focus();};
    });
    document.querySelectorAll('[data-faculty-id]').forEach(b=>b.onclick=()=>{selected=b.dataset.facultyId;feedbackState={faculty:selected,course:'all',section:'all',question:'all',query:'',page:1,pageSize:10};chartState.faculty=null;chartState.activeAssignment=null;view='directory';render();document.getElementById('facultyProfileTitle')?.focus();});
    if(document.getElementById('facultyShowCoverage'))document.getElementById('facultyShowCoverage').onclick=()=>{view='coverage';render();};
    document.querySelectorAll('[data-feedback-section]').forEach(b=>b.onclick=()=>{feedbackState={faculty:b.dataset.feedbackFaculty,course:'all',section:b.dataset.feedbackSection,question:'all',query:'',page:1,pageSize:10};view='feedback';render();document.getElementById('facultyTab-feedback').focus();});
    if(view==='feedback'&&document.getElementById('feedbackFilters')){
      const focusComments=()=>{const count=document.getElementById('feedbackCount');count.focus({preventScroll:true});count.scrollIntoView({block:'center'});};
      document.querySelectorAll('[data-feedback-cloud-word]').forEach(button=>button.onclick=()=>{
        const group=window.FeedbackView.cloudData(model,F.select(model,state),feedbackState,F).find(g=>g.question===button.dataset.feedbackCloudQuestion),term=group?.terms.find(t=>t.word===button.dataset.feedbackCloudWord);if(!term)return;
        feedbackState.entryIds=term.ids;feedbackState.cloudWord=term.word;feedbackState.cloudQuestion=group.question;feedbackState.themeLabel=group.label+' · '+term.word;feedbackState.question=group.question;feedbackState.page=1;render();focusComments();
      });
      document.querySelectorAll('[data-feedback-cloud-all]').forEach(button=>button.onclick=()=>{feedbackState.entryIds=null;feedbackState.themeLabel=null;feedbackState.cloudWord=null;feedbackState.cloudQuestion=null;feedbackState.question=button.dataset.feedbackCloudAll;feedbackState.page=1;render();focusComments();});

      document.getElementById('feedbackFilters').onsubmit=e=>e.preventDefault();
      for(const [id,key] of [['feedbackFaculty','faculty'],['feedbackCourse','course'],['feedbackSection','section'],['feedbackQuestion','question'],['feedbackPageSize','pageSize']]){
        const control=document.getElementById(id);control.value=String(feedbackState[key]);
        control.onchange=e=>{feedbackState[key]=key==='pageSize'?Number(e.target.value):e.target.value;if(['faculty','course','section'].includes(key)||key==='question'&&feedbackState.cloudWord){feedbackState.entryIds=null;feedbackState.themeLabel=null;feedbackState.cloudWord=null;feedbackState.cloudQuestion=null;}if(key==='faculty'){feedbackState.course='all';feedbackState.section='all';if(feedbackState.faculty!=='all')selected=feedbackState.faculty;}if(key==='course')feedbackState.section='all';feedbackState.page=1;render();document.getElementById(id).focus();};
      }
      document.getElementById('feedbackSearch').oninput=e=>{const at=e.target.selectionStart;feedbackState.query=e.target.value;if(feedbackState.cloudWord){feedbackState.entryIds=null;feedbackState.themeLabel=null;feedbackState.cloudWord=null;feedbackState.cloudQuestion=null;}feedbackState.page=1;render();const input=document.getElementById('feedbackSearch');input.focus();try{input.setSelectionRange(at,at);}catch{}};
      document.getElementById('feedbackReset').onclick=()=>{feedbackState={faculty:feedbackState.faculty,course:'all',section:'all',question:'all',query:'',page:1,pageSize:10};render();document.getElementById('feedbackFaculty').focus();};
      document.getElementById('feedbackPrevious').onclick=()=>{feedbackState.page=Math.max(1,feedbackState.page-1);render();document.getElementById('feedbackCount').scrollIntoView({block:'center'});};
      document.getElementById('feedbackNext').onclick=()=>{feedbackState.page++;render();document.getElementById('feedbackCount').scrollIntoView({block:'center'});};
    }
    document.querySelectorAll('[data-review-feedback]').forEach(b=>b.onclick=()=>{feedbackReturnView=view==='comparison'?'comparison':'directory';if(b.dataset.reviewSection!=='all'&&!F.select(model,state).sections.some(s=>F.sectionKey(b.dataset.reviewSection)===s.key)){state.query='';state.coverage='all';}feedbackState={faculty:b.dataset.reviewFaculty,course:'all',section:b.dataset.reviewSection,question:b.dataset.reviewFeedback,query:'',page:1,pageSize:10};view='feedback';render();document.getElementById('facultyTab-feedback').focus();});
    document.querySelectorAll('[data-review-compare]').forEach(b=>b.onclick=()=>{chartState.course=b.dataset.reviewCompare;chartState.mode='course';chartState.activeAssignment=null;render();document.querySelector('.faculty-viz')?.scrollIntoView({block:'start'});});
    const activeChartState=view==='comparison'?comparisonState:chartState;
    document.querySelectorAll('[data-viz-category]').forEach(input=>input.onchange=e=>{
      const metrics=[...document.querySelectorAll('[data-viz-category]:checked')].map(n=>n.dataset.vizCategory);
      if(!metrics.length){e.target.checked=true;document.getElementById('vizCategoryHint').textContent='Keep at least one category selected.';return;}
      activeChartState.metrics=metrics;activeChartState.metric=e.target.checked?input.dataset.vizCategory:metrics[0];activeChartState.activeAssignment=null;render();[...document.querySelectorAll('[data-viz-category]')].find(n=>n.dataset.vizCategory===input.dataset.vizCategory)?.focus({preventScroll:true});
    });
    if(document.getElementById('vizSelectAllCategories'))document.getElementById('vizSelectAllCategories').onclick=()=>{activeChartState.metrics=F.categories.map(c=>c[0]);render();document.getElementById('vizSelectAllCategories').focus({preventScroll:true});};
    document.querySelectorAll('[data-viz-instructor]').forEach(input=>input.onchange=e=>{const ids=[...document.querySelectorAll('[data-viz-instructor]:checked')].map(n=>n.dataset.vizInstructor);if(!ids.length){e.target.checked=true;document.getElementById('vizInstructorHint').textContent='Keep at least one instructor selected.';return;}activeChartState.compareFaculty=ids;activeChartState.activeAssignment=null;render();[...document.querySelectorAll('[data-viz-instructor]')].find(n=>n.dataset.vizInstructor===input.dataset.vizInstructor)?.focus({preventScroll:true});});
    for(const [id,key] of [['vizCourse','course'],['vizMode','mode']])if(document.getElementById(id)){document.getElementById(id).value=activeChartState[key];document.getElementById(id).onchange=e=>{activeChartState[key]=e.target.value;if(key==='course'||key==='mode')activeChartState.compareFaculty=null;activeChartState.activeAssignment=null;render();document.getElementById(id).focus();};}
    document.querySelectorAll('[data-viz-assignment]').forEach(b=>b.onclick=()=>{const scoreRow=b.classList.contains('viz-score-button'),bar=b.classList.contains('viz-bar');activeChartState.activeAssignment=b.dataset.vizAssignment;activeChartState.metric=b.dataset.vizMetric;activeChartState.metrics=[...new Set([...(activeChartState.metrics||[]),b.dataset.vizMetric])];render();[...document.querySelectorAll(scoreRow?'.viz-score-button':bar?'.viz-bar':'.viz-dot')].find(n=>n.dataset.vizAssignment===activeChartState.activeAssignment&&n.dataset.vizMetric===activeChartState.metric)?.focus();});
    document.querySelectorAll('[data-viz-theme]').forEach(b=>b.onclick=()=>{feedbackReturnView='directory';const person=F.select(model,state).profiles.find(p=>p.faculty_id===selected),group=window.FacultyVisuals.themeGroups(model,person,chartState).find(g=>g.id===b.dataset.vizGroup),topic=group?.topics.find(t=>t.key===b.dataset.vizTheme);if(!topic)return;feedbackState={faculty:selected,course:chartState.course,section:'all',question:'all',query:'',page:1,pageSize:10,entryIds:topic.ids,themeLabel:chartState.course+' · '+group.label+' · '+topic.name};view='feedback';render();document.getElementById('facultyTab-feedback').focus();});
    if(document.getElementById('feedbackClearTheme'))document.getElementById('feedbackClearTheme').onclick=()=>{feedbackState.entryIds=null;feedbackState.themeLabel=null;feedbackState.cloudWord=null;feedbackState.cloudQuestion=null;feedbackState.page=1;render();};
    document.querySelectorAll('[data-teaching-load-export]').forEach(button=>button.onclick=()=>{
      const person=model.profiles.find(p=>p.faculty_id===button.dataset.teachingLoadExport);if(!person)return;
      const rows=window.FacultyReview.teachingLoadRows(model,person,F),url=URL.createObjectURL(new Blob([F.csv(rows)],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='IYA-Teaching-Units-'+person.faculty_id+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    document.getElementById('facultyAAR').onclick=()=>{
      const selection=F.select(model,state),rows=window.FacultyReview.aarRows(model,selection.sections,F),url=URL.createObjectURL(new Blob([F.csv(rows)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='IYA-AAR-Faculty-Course-Ratings-'+academic().label.replace(/ /g,'-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    document.getElementById('facultyExport').onclick=()=>{
      const rows=F.select(model,state).sections;
      const text=F.csv([['Term','Course','Section','Faculty (overlapping assignments)','Course enrollments','Capacity','Evaluation record','Reported credit hours','Units status'],...rows.map(s=>[F.sectionKey(s.key).split(':')[0],s.course,s.section,s.teaching.map(a=>name(a.faculty)).join('; '),s.enrolled,s.capacity,s.hasEvaluation?'Available':'Unavailable',s.reportedCredits==null?'':s.enrolled*s.reportedCredits,s.reportedCredits==null?'Unverified':'Reported'])]);
      const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='IYA-'+academic().label.replace(/ /g,'-')+'-section-coverage.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
  }
  lock('Ready to connect.');
  document.addEventListener('faculty:identity-login',()=>{if(!model)connect(false);});
  document.addEventListener('faculty:identity-logout',()=>{if(config?.mode==='netlify')lock('Signed out.');});
  document.addEventListener('faculty:open',()=>{if(!model)connect(false);});
  window.addEventListener('pagehide',()=>{lock('Ready to reconnect.');});
})();
