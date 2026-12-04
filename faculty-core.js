(function(root){
  'use strict';
  const categories=[['course.design.avg','Course design'],['instruction.practice.avg','Instruction'],['inclusion.practice.avg','Inclusion'],['assessment.practice.avg','Assessment'],['course.impact.avg','Course impact']];
  function sectionKey(value,term='20253'){
    const s=String(value??'').trim();
    if(/^\d{5}$/.test(s))return term+':'+s;
    if(/^\d{5}-\d{5}$/.test(s)){const [section,t]=s.split('-');return t+':'+section;}
    if(/^\d{5}:\d{5}$/.test(s))return s;
    throw Error('Invalid term-section key');
  }
  function unique(rows,key,label){const m=new Map();for(const row of rows){const k=key(row);if(m.has(k))throw Error('Duplicate '+label+': '+k);m.set(k,row);}return m;}
  function nullableNumber(v){if(v===null||v===undefined||v==='')return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Invalid numeric source value');return v;}
  function build(payload,enrollment){
    if(payload?.schemaVersion!==1||payload.termCode!=='20253'||!Array.isArray(payload.faculty)||!Array.isArray(payload.assignments)||!Array.isArray(payload.evaluations)||!Array.isArray(payload.sections))throw Error('Invalid faculty dataset schema');
    const people=unique(payload.faculty,r=>r.faculty_id,'faculty');
    const covered=unique(payload.sections,r=>sectionKey(r.section_id),'evaluation section');
    const sourceRows=enrollment.records.filter(r=>r.year==='2025-26'&&r.term==='fall');
    const sectionMap=unique(sourceRows,r=>sectionKey(r.section),'enrollment section');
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
    const sections=[...sectionMap.entries()].map(([key,row])=>{
      nullableNumber(row.enrolled);nullableNumber(row.capacity);
      const teaching=[...assignments.values()].filter(a=>sectionKey(a.section_id)===key).map(a=>({...a,faculty:people.get(a.faculty_id),evaluation:evaluations.get(a.assignment_id)??null}));
      const evaluation=covered.get(key)??null;
      return {...row,key,teaching,evaluation,coTaught:teaching.length>1,hasEvaluation:teaching.some(a=>a.evaluation!==null),reportedCredits:row.unitsAssumed?null:row.credits??null};
    });
    const profiles=[...people.values()].map(p=>{
      const assigned=sections.filter(s=>s.teaching.some(a=>a.faculty_id===p.faculty_id));
      return {...p,sections:assigned,unmatchedAssignments:[...assignments.values()].filter(a=>a.faculty_id===p.faculty_id&&!sectionMap.has(sectionKey(a.section_id)))};
    }).sort((a,b)=>a.last_name.localeCompare(b.last_name)||a.first_name.localeCompare(b.first_name));
    return {payload,sections,profiles,unmatched:[...covered.keys()].filter(k=>!sectionMap.has(k)),source:enrollment.sources.find(s=>s.year==='2025-26'&&s.term==='fall')};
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
  const api={sectionKey,build,summary,select,responseRate,csv,categories};
  if(typeof module!=='undefined')module.exports=api;else root.FacultyEngine=api;
})(typeof window==='undefined'?globalThis:window);
