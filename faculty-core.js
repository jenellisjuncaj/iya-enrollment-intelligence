(function(root){
  'use strict';
  const categories=[['course.design.avg','Course design'],['instruction.practice.avg','Instruction'],['inclusion.practice.avg','Inclusion'],['assessment.practice.avg','Assessment'],['course.impact.avg','Course impact']];
  const feedbackQuestions=[['most_valuable','Most valuable aspects'],['least_valuable','Least valuable aspects'],['improvements','Suggested improvements'],['additional','Additional feedback']];
  function normalizeEvaluationHistory(source,faculty){
    if(source==null)return [];
    if(!Array.isArray(source)||source.length>2000)throw Error('Invalid evaluation history');
    const people=new Set(faculty.map(p=>p.faculty_id)),keys=new Set();
    return source.map(r=>{
      if(!people.has(r.faculty_id)||typeof r.course!=='string'||!r.course||!/^20\d{2}[123]$/.test(r.term_code)||!categories.some(c=>c[0]===r.category)||typeof r.instrument_key!=='string'||!r.instrument_key||typeof r.series_id!=='string'||!r.series_id||typeof r.source_label!=='string'||!r.source_label)throw Error('Evaluation history needs faculty, course, term, instrument, series and source references');
      if(!Number.isFinite(r.reported_mean)||!Number.isFinite(r.scale_min)||!Number.isFinite(r.scale_max)||r.scale_max<=r.scale_min||r.reported_mean<r.scale_min||r.reported_mean>r.scale_max)throw Error('Evaluation history score is outside its stated scale');
      const key=[r.faculty_id,r.course,r.term_code,r.category,r.series_id,r.instrument_key].join('|');if(keys.has(key))throw Error('Duplicate evaluation history point');keys.add(key);
      return {faculty_id:r.faculty_id,course:r.course,term_code:r.term_code,category:r.category,instrument_key:r.instrument_key,series_id:r.series_id,source_label:r.source_label,reported_mean:r.reported_mean,scale_min:r.scale_min,scale_max:r.scale_max,verified_comparable:r.verified_comparable===true};
    });
  }
  function normalizeFeedback(source,assignmentRows){
    if(source==null)return [];
    if(!Array.isArray(source)||source.length>10000)throw Error('Invalid student feedback collection');
    const assignments=new Map(assignmentRows.map(a=>[a.assignment_id,a])),seen=new Set(),questions=new Set(feedbackQuestions.map(q=>q[0]));
    return source.map(r=>{
      const assignment=assignments.get(r.assignment_id);
      if(typeof r.id!=='string'||!r.id||r.id.length>80||seen.has(r.id))throw Error('Invalid or duplicate feedback identifier');
      seen.add(r.id);
      if(!assignment||assignment.faculty_id!==r.faculty_id||assignment.section_id!==r.section_id)throw Error('Orphan student feedback record');
      if(!questions.has(r.question)||typeof r.text!=='string'||!r.text.trim()||r.text.length>20000)throw Error('Invalid student feedback text or question');
      if(!Number.isInteger(r.redaction_count)||r.redaction_count<0)throw Error('Invalid feedback masking count');
      return {id:r.id,assignment_id:r.assignment_id,section_id:r.section_id,faculty_id:r.faculty_id,question:r.question,scope:r.question==='additional'?'attribution_unverified':'course',text:r.text,redaction_count:r.redaction_count,review_status:'automated_only',source_row:Number.isInteger(r.source_row)&&r.source_row>=2?r.source_row:null,source_field:typeof r.source_field==='string'?r.source_field:null};
    });
  }
  function sectionKey(value,term='20253'){
    const s=String(value??'').trim();
    if(/^\d{5}$/.test(s))return term+':'+s;
    if(/^\d{5}-\d{5}$/.test(s)){const [section,t]=s.split('-');return t+':'+section;}
    if(/^\d{5}:\d{5}$/.test(s))return s;
    throw Error('Invalid term-section key');
  }
  function unique(rows,key,label){const m=new Map();for(const row of rows){const k=key(row);if(m.has(k))throw Error('Duplicate '+label+': '+k);m.set(k,row);}return m;}
  function nullableNumber(v){if(v===null||v===undefined||v==='')return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Invalid numeric source value');return v;}
  function isExcludedCourse(value){return /^ACAD[\s-]*419$/i.test(String(value??'').trim());}
  function excludeCourses(source,enrollment){
    if(!source||!Array.isArray(source.sections))return source;
    const excluded=new Set(source.sections.filter(s=>isExcludedCourse(s.course_id_source)).map(s=>sectionKey(s.section_id)));
    if(enrollment&&source.termCode){const academic=period(source.termCode);for(const row of enrollment.records.filter(r=>r.year===academic.year&&r.term===academic.term&&isExcludedCourse(r.course)))excluded.add(sectionKey(row.section,source.termCode));}
    if(!excluded.size&&!source.evaluationHistory?.some(r=>isExcludedCourse(r.course)))return source;
    const keep=row=>!row.section_id||!excluded.has(sectionKey(row.section_id)),result={...source};
    for(const key of ['sections','assignments','evaluations','feedback','issues'])if(Array.isArray(source[key]))result[key]=source[key].filter(keep);
    if(Array.isArray(source.evaluationHistory))result.evaluationHistory=source.evaluationHistory.filter(r=>!isExcludedCourse(r.course));
    const remaining=new Set((result.assignments||[]).map(a=>a.faculty_id)),removed=new Set((source.assignments||[]).filter(a=>!keep(a)).map(a=>a.faculty_id));
    if(Array.isArray(source.faculty))result.faculty=source.faculty.filter(p=>!removed.has(p.faculty_id)||remaining.has(p.faculty_id));
    if(result.feedbackMeta&&Array.isArray(result.feedback))result.feedbackMeta={...result.feedbackMeta,entryCount:result.feedback.length,questionCounts:Object.fromEntries(feedbackQuestions.map(([q])=>[q,result.feedback.filter(r=>r.question===q).length]))};
    return result;
  }
  function excludeCourseAssistants(source){
    if(source?.termCode!=='20253')return source;
    const excluded=new Set(['barriaga','skshastr']);
    const result={...source};
    for(const key of ['faculty','assignments','evaluations','issues','feedback','evaluationHistory'])if(Array.isArray(source[key]))result[key]=source[key].filter(r=>!excluded.has(r.faculty_id));
    if(result.feedbackMeta&&Array.isArray(result.feedback))result.feedbackMeta={...result.feedbackMeta,entryCount:result.feedback.length,questionCounts:Object.fromEntries(feedbackQuestions.map(([q])=>[q,result.feedback.filter(r=>r.question===q).length]))};
    return result;
  }
  function period(termCode='20253'){
    if(typeof termCode!=='string'||!/^20\d{2}[123]$/.test(termCode))throw Error('Invalid academic term');
    const calendar=Number(termCode.slice(0,4)),season={1:'spring',2:'summer',3:'fall'}[termCode.slice(-1)],start=season==='fall'?calendar:calendar-1;
    return {termCode,term:season,label:season[0].toUpperCase()+season.slice(1)+' '+calendar,year:start+'-'+String(start+1).slice(-2),academicYear:start+'–'+String(start+1).slice(-2)};
  }
  function unpack(source){
    const terms=source?.schemaVersion===2?source.terms:[source];
    if(!Array.isArray(terms)||!terms.length||terms.length>60)throw Error('Invalid faculty semester collection');
    const seen=new Set();
    for(const t of terms){if(t?.schemaVersion!==1||typeof t.termCode!=='string')throw Error('Invalid faculty semester');period(t.termCode);if(seen.has(t.termCode))throw Error('Duplicate faculty semester');seen.add(t.termCode);}
    return [...terms].sort((a,b)=>b.termCode.localeCompare(a.termCode));
  }
  function build(payload,enrollment){
    payload=excludeCourses(excludeCourseAssistants(payload),enrollment);
    if(payload?.schemaVersion!==1||!/^20\d{2}[123]$/.test(payload.termCode)||!Array.isArray(payload.faculty)||!Array.isArray(payload.assignments)||!Array.isArray(payload.evaluations)||!Array.isArray(payload.sections))throw Error('Invalid faculty dataset schema');
    const academic=period(payload.termCode);
    if(payload.sections.some(r=>!sectionKey(r.section_id).startsWith(payload.termCode+':')))throw Error('Cross-term faculty section');
    const people=unique(payload.faculty,r=>r.faculty_id,'faculty');
    const covered=unique(payload.sections,r=>sectionKey(r.section_id),'evaluation section');
    const sourceRows=enrollment.records.filter(r=>r.year===academic.year&&r.term===academic.term&&!isExcludedCourse(r.course));
    const sectionMap=unique(sourceRows,r=>sectionKey(r.section,payload.termCode),'enrollment section');
    const assignments=unique(payload.assignments,r=>r.assignment_id,'assignment');
    const evaluations=unique(payload.evaluations,r=>r.assignment_id,'evaluation');
    for(const a of assignments.values()){
      if(!people.has(a.faculty_id)||!covered.has(sectionKey(a.section_id)))throw Error('Orphan teaching assignment');
      if(a.assignment_id!==a.section_id+':'+a.faculty_id)throw Error('Inconsistent assignment key');
    }
    for(const e of evaluations.values()){
      const a=assignments.get(e.assignment_id);
      if(!a||a.faculty_id!==e.faculty_id||a.section_id!==e.section_id)throw Error('Orphan evaluation');
      nullableNumber(e.invited);nullableNumber(e.responded);
      if(e.responded!==null&&e.invited!==null&&e.responded>e.invited)throw Error('Response count exceeds invitations');
    }
    const feedback=normalizeFeedback(payload.feedback,payload.assignments);
    const sections=[...sectionMap.entries()].map(([key,row])=>{
      nullableNumber(row.enrolled);nullableNumber(row.capacity);
      const teaching=[...assignments.values()].filter(a=>sectionKey(a.section_id)===key).map(a=>({...a,faculty:people.get(a.faculty_id),evaluation:evaluations.get(a.assignment_id)??null}));
      const evaluation=covered.get(key)??null;
      const scheduled=evaluation?.schedule_units_verified===true;
      if(scheduled)nullableNumber(evaluation.schedule_reported_units);
      return {...row,key,teaching,evaluation,coTaught:teaching.length>1,hasEvaluation:teaching.some(a=>a.evaluation!==null),reportedCredits:scheduled?evaluation.schedule_reported_units:row.unitsAssumed?null:row.credits??null,...(scheduled?{unitsAssumed:false,unitType:evaluation.schedule_reported_units===null?'Variable':null,unitsSource:evaluation.schedule_units_source}:{})};
    });
    const profiles=[...people.values()].map(p=>{
      const assigned=sections.filter(s=>s.teaching.some(a=>a.faculty_id===p.faculty_id));
      return {...p,sections:assigned,unmatchedAssignments:[...assignments.values()].filter(a=>a.faculty_id===p.faculty_id&&!sectionMap.has(sectionKey(a.section_id)))};
    }).sort((a,b)=>a.last_name.localeCompare(b.last_name)||a.first_name.localeCompare(b.first_name));
    return {payload,period:academic,sections,profiles,feedback,unmatched:[...covered.keys()].filter(k=>!sectionMap.has(k)),source:enrollment.sources.find(s=>s.year===academic.year&&s.term===academic.term)};
  }
  function academicYears(terms){
    const groups=new Map();
    for(const t of unpack({schemaVersion:2,terms})){const p=period(t.termCode);if(!groups.has(p.year))groups.set(p.year,{year:p.year,label:'AY '+p.academicYear,terms:[]});groups.get(p.year).terms.push(p);}
    return [...groups.values()].sort((a,b)=>b.year.localeCompare(a.year)).map(g=>({...g,terms:g.terms.sort((a,b)=>a.termCode.localeCompare(b.termCode))}));
  }
  function combine(terms,enrollment){
    const ordered=unpack({schemaVersion:2,terms}).reverse(),models=ordered.map(t=>build(t,enrollment));
    if(models.length===1)return models[0];
    const years=new Set(models.map(m=>m.period.year));
    const sections=models.flatMap(m=>m.sections),people=new Map();
    for(const m of models)for(const p of m.profiles)people.set(p.faculty_id,p);
    const profiles=[...people.values()].map(p=>({...p,sections:sections.filter(s=>s.teaching.some(a=>a.faculty_id===p.faculty_id)),unmatchedAssignments:models.flatMap(m=>m.profiles.find(q=>q.faculty_id===p.faculty_id)?.unmatchedAssignments||[])})).sort((a,b)=>a.last_name.localeCompare(b.last_name)||a.first_name.localeCompare(b.first_name));
    const policies=models.map(m=>m.payload.policy),first=policies[0],sameScale=!!first?.scale&&policies.every(p=>p?.scaleVerified&&p.scale?.min===first.scale.min&&p.scale?.max===first.scale.max);
    const policy=sameScale?{...first}:{approved:false,scaleVerified:false,scale:null};
    return {combined:true,models,period:{...models[0].period,termCode:null,term:null,year:years.size===1?models[0].period.year:null,academicYear:years.size===1?models[0].period.academicYear:null,label:years.size===1?'Academic year '+models[0].period.academicYear:years.size+' academic years · '+models.length+' semesters'},
      payload:{schemaVersion:2,termCode:null,preparedAt:models.map(m=>m.payload.preparedAt||'').sort().at(-1),policy,
        provenance:{sourceFiles:models.flatMap(m=>m.payload.provenance?.sourceFiles||[])},issues:models.flatMap(m=>m.payload.issues||[]),
        feedbackMeta:{available:models.some(m=>m.payload.feedbackMeta?.available),sourceFilename:'Multiple semester sources; see each entry'},
        evaluationHistory:models.flatMap(m=>m.payload.evaluationHistory||[])},
      sections,profiles,feedback:models.flatMap(m=>m.feedback),unmatched:models.flatMap(m=>m.unmatched),source:null};
  }
  function semesterFor(model,section){const code=sectionKey(typeof section==='string'?section:section.key).split(':')[0];return model.combined?model.models.find(m=>m.payload.termCode===code):model;}
  function selectFeedback(model,{sectionKeys=null,entryIds=null,faculty='all',course='all',section='all',question='all',query='',page=1,pageSize=20}={}){
    const keys=sectionKeys?new Set(sectionKeys):null;
    const sections=new Map(model.sections.filter(s=>!keys||keys.has(s.key)).map(s=>[s.key,s]));
    const people=new Map(model.profiles.map(p=>[p.faculty_id,p]));
    const q=query.trim().toLowerCase(),entriesAllowed=entryIds?new Set(entryIds):null;
    const entries=model.feedback.filter(r=>{
      const s=sections.get(sectionKey(r.section_id));
      return s&&(!entriesAllowed||entriesAllowed.has(r.id))&&(faculty==='all'||r.faculty_id===faculty)&&(course==='all'||s.course===course)&&(section==='all'||r.section_id===section)&&(question==='all'||r.question===question)&&(!q||r.text.toLowerCase().includes(q));
    }).map(r=>({...r,course:sections.get(sectionKey(r.section_id)).course,title:sections.get(sectionKey(r.section_id)).title,faculty:people.get(r.faculty_id)}));
    const pages=Math.max(1,Math.ceil(entries.length/pageSize)),current=Math.max(1,Math.min(pages,page));
    return {entries:entries.slice((current-1)*pageSize,current*pageSize),total:entries.length,page:current,pages,masked:entries.filter(r=>r.redaction_count>0).length};
  }
  function teachingUnits(section,facultyId){
    const ids=new Set((section.teaching||[]).map(a=>a.faculty_id)),variable=/variable|range/i.test(section.unitType||'');
    const courseUnits=!section.unitsAssumed&&!variable&&Number.isFinite(section.reportedCredits)&&section.reportedCredits>=0?section.reportedCredits:null;
    const instructorCount=ids.size,assigned=ids.has(facultyId),allocatedUnits=courseUnits!==null&&assigned&&instructorCount>0?courseUnits/instructorCount:null;
    return {courseUnits,instructorCount,allocatedUnits,status:courseUnits===null?'Units missing or unverified':!assigned?'Instructor assignment unavailable':instructorCount>1?'Equal split across '+instructorCount+' listed instructors':'Single listed instructor'};
  }
  function teachingLoad(model,person){
    const full=model.profiles.find(p=>p.faculty_id===person.faculty_id)||person,sections=[...new Map(full.sections.map(s=>[s.key,s])).values()],models=model.combined?model.models:[model];
    // Keep assigned IR sections missing from the enrollment snapshot in the load
    // audit as unknown units; do not invent enrollment records for them.
    for(const m of models){for(const a of m.payload.assignments||[]){
      if(a.faculty_id!==person.faculty_id||sections.some(s=>s.key===sectionKey(a.section_id)))continue;
      const source=m.payload.sections.find(s=>s.section_id===a.section_id);
      if(!source||isExcludedCourse(source.course_id_source))continue;
      const teaching=m.payload.assignments.filter(r=>r.section_id===a.section_id);
      sections.push({key:sectionKey(a.section_id),section:a.section_id.split('-')[0],course:String(source.course_id_source).replace('-',' '),teaching,reportedCredits:source.schedule_units_verified?nullableNumber(source.schedule_reported_units):null,unitType:source.schedule_reported_units==null?'Unknown':null,unmatchedEnrollment:true});
    }}
    const summarizeLoad=rows=>({sections:rows.length,knownCourseUnits:rows.reduce((n,r)=>n+(r.courseUnits??0),0),knownTeachingUnits:rows.reduce((n,r)=>n+(r.allocatedUnits??0),0),unknownUnits:rows.filter(r=>r.courseUnits===null).length,unknownAllocation:rows.filter(r=>r.courseUnits!==null&&r.allocatedUnits===null).length,coTaught:rows.filter(r=>r.instructorCount>1).length});
    return academicYears(models.map(m=>m.payload)).map(year=>{
      const terms=year.terms.map(term=>{const rows=sections.filter(s=>s.key.startsWith(term.termCode+':')).map(section=>({section,...teachingUnits(section,person.faculty_id)}));return {...term,rows,...summarizeLoad(rows)};});
      return {...year,terms,...summarizeLoad(terms.flatMap(t=>t.rows))};
    });
  }
  function summary(sections){return sections.reduce((s,r)=>{s.sections++;s.enrollment+=r.enrolled??0;if(r.enrolled==null)s.missingEnrollment++;if(r.hasEvaluation)s.evaluated++;if(r.coTaught)s.coTaught++;if(r.reportedCredits==null){s.unknownUnitSections++;s.unknownUnitEnrollment+=r.enrolled??0;}else s.knownSch+=(r.enrolled??0)*r.reportedCredits;return s;},{sections:0,enrollment:0,missingEnrollment:0,evaluated:0,coTaught:0,knownSch:0,unknownUnitSections:0,unknownUnitEnrollment:0});}
  function select(model,{program='all',query='',coverage='all'}={}){
    const q=query.trim().toLowerCase();
    const sections=model.sections.filter(s=>(program==='all'||s.prefix===program)&&(coverage==='all'||coverage==='evaluated'&&s.hasEvaluation||coverage==='missing'&&!s.hasEvaluation||coverage==='coTaught'&&s.coTaught)&&(!q||[s.course,s.title,s.section,...s.teaching.map(a=>a.faculty.first_name+' '+a.faculty.last_name)].join(' ').toLowerCase().includes(q)));
    const keys=new Set(sections.map(s=>s.key));
    const profiles=model.profiles.map(p=>({...p,sections:p.sections.filter(s=>keys.has(s.key))})).filter(p=>p.sections.length);
    return {sections,profiles,summary:summary(sections)};
  }
  function responseRate(e){return !e||e.invited==null||e.invited===0||e.responded==null?null:e.responded/e.invited;}
  function csv(rows){return '\ufeff'+rows.map(row=>row.map(v=>{let text=String(v??'');if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');}
  function openLocalFile(text,enrollment){
    if(typeof text!=='string'||text.length>2000000)throw Error('Choose a prepared faculty JSON file smaller than 2 MB.');
    let source;try{source=JSON.parse(text.replace(/^\ufeff/,''));}catch{throw Error('This is not a valid faculty JSON file. Choose the prepared dashboard data file.');}
    if(source?.schemaVersion!==1||!/^20\d{2}[123]$/.test(source.termCode)||!['faculty','sections','assignments','evaluations','issues'].every(k=>Array.isArray(source[k])))throw Error('Choose a prepared faculty semester file, not a raw CSV or another dashboard file.');
    if(!source.provenance||!Array.isArray(source.provenance.sourceFiles)||source.faculty.some(p=>typeof p.first_name!=='string'||typeof p.last_name!=='string'))throw Error('The faculty file is missing its names or source information.');
    source=excludeCourseAssistants(source);
    const pick=(r,keys)=>Object.fromEntries(keys.map(k=>[k,r[k]??null]));
    const payload={schemaVersion:1,termCode:source.termCode,preparedAt:source.preparedAt,provenance:{evaluationExportDate:source.provenance.evaluationExportDate,scheduleLabel:source.provenance.scheduleLabel,sourceFiles:source.provenance.sourceFiles.map(r=>pick(r,['filename','sha256']))},policy:{approved:false,sourceValues:true,minimumResponses:null,scale:null},
      faculty:source.faculty.map(r=>pick(r,['faculty_id','first_name','last_name','email','appointment_type','fte'])),
      sections:source.sections.map(r=>pick(r,['section_id','course_id_source','session_source','modality_source','september_schedule_student_count','evaluation_invited_min','evaluation_invited_max'])),
      assignments:source.assignments.map(r=>pick(r,['assignment_id','section_id','faculty_id','role_source','evaluation_ta_flag_source','in_september_schedule','teaching_share'])),
      evaluations:source.evaluations.map(r=>{
        for(const [key] of categories)nullableNumber(r[key]);
        return {...pick(r,['assignment_id','section_id','faculty_id','invited','responded','response_rate_source','raw_included_submitted_records','raw_responded_difference','export_date_from_filename',...categories.map(c=>c[0])]),ratingStatus:'Reported source means; rating scale not verified'};
      }),
      issues:source.issues.map(r=>pick(r,['section_id','faculty_id','issue','detail'])),
      feedback:normalizeFeedback(source.feedback,source.assignments),
      feedbackMeta:source.feedbackMeta?pick(source.feedbackMeta,['available','sourceFilename','sourceSha256','preparedAt','entryCount','reviewStatus','originalsIncluded']):null,
      evaluationHistory:normalizeEvaluationHistory(source.evaluationHistory,source.faculty)};
    return build(payload,enrollment);
  }
  const api={teachingUnits,teachingLoad,isExcludedCourse,excludeCourses,period,unpack,academicYears,combine,semesterFor,excludeCourseAssistants,sectionKey,build,summary,select,responseRate,csv,categories,openLocalFile,feedbackQuestions,normalizeFeedback,selectFeedback,normalizeEvaluationHistory};
  if(typeof module!=='undefined')module.exports=api;else root.FacultyEngine=api;
})(typeof window==='undefined'?globalThis:window);
