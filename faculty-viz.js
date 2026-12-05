(function(root){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const colors=['#2469a2','#8c5ba9','#16847e','#a57426','#516a91','#ad657d'];
  const topics=[
    ['clarity','Assignment clarity',/\b(rubric\w*|clarity|instructions?|expectations?|unclear|clearer|explain\w*)\b/i],
    ['assessment','Feedback & assessment',/\b(feedback|grad(?:e[sd]?|ing)|assess\w*|criti(?:que\w*|cism)|evaluat\w*)\b/i],
    ['practice','Practical application',/\b(real.world|industry|practical|hands.on|career\w*|applicable|application\w*|project\w*)\b/i],
    ['collaboration','Collaboration',/\b(group\w*|team\w*|collaborat\w*|peer\w*)\b/i],
    ['instruction','Teaching approach',/\b(examples?|lectur\w*|demonstrat\w*|concept\w*|teach\w*|learn\w*|discuss\w*)\b/i],
    ['support','Support & interaction',/\b(office.hours?|support\w*|approachab\w*|encourag\w*|availab\w*|interaction\w*|helpful)\b/i],
    ['pace','Workload & pace',/\b(workload|pace|pacing|rushed|deadline\w*|time.consum\w*|too.fast|too.slow|overwhelm\w*)\b/i]
  ];
  const format=v=>v==null?'Unavailable':Number(v).toFixed(2);
  const termLabel=s=>({fall:'Fall',spring:'Spring',summer:'Summer'}[s.term]+' '+(s.term==='fall'?s.year.slice(0,4):String(Number(s.year.slice(0,4))+1)));
  function series(model,p,state){
    const sections=(state.mode==='course'?model.sections:p.sections).filter(s=>s.course===state.course);
    return sections.flatMap(s=>s.teaching.filter(a=>state.mode==='course'||a.faculty_id===p.faculty_id).map(a=>({section:s,assignment:a,label:termLabel(s)+' · '+s.section+' · '+a.faculty.first_name+' '+a.faculty.last_name})));
  }
  function axis(model,F){
    const verified=(model.payload.policy?.scaleVerified||model.payload.policy?.approved)&&model.payload.policy.scale?.max>0;
    const observed=model.sections.flatMap(s=>s.teaching.flatMap(a=>F.categories.map(([k])=>a.evaluation?.[k]).filter(v=>typeof v==='number'&&Number.isFinite(v))));
    return {max:verified?model.payload.policy.scale.max:Math.max(1,Math.ceil(Math.max(0,...observed))),verified};
  }
  function themeGroups(model,p,state){
    const ids=new Set(p.sections.filter(s=>s.course===state.course).flatMap(s=>s.teaching.filter(a=>a.faculty_id===p.faculty_id).map(a=>a.assignment_id)));
    const rows=model.feedback.filter(r=>ids.has(r.assignment_id));
    return [['valued','What students valued',['most_valuable']],['explore','Questions to explore',['improvements','least_valuable']]].map(([id,label,questions])=>{
      const entries=rows.filter(r=>questions.includes(r.question));
      const classified=topics.map(([key,name,pattern])=>({key,name,ids:entries.filter(r=>pattern.test(r.text)).map(r=>r.id)}));
      const other=entries.filter(r=>!topics.some(t=>t[2].test(r.text))).map(r=>r.id);
      return {id,label,entries,topics:[...classified,{key:'other',name:'Other / uncategorized',ids:other}].filter(t=>t.ids.length).sort((a,b)=>a.key==='other'?1:b.key==='other'?-1:b.ids.length-a.ids.length||a.name.localeCompare(b.name))};
    });
  }
  function renderTrend(model,rows,state){
    const faculty=new Set(rows.map(r=>r.assignment.faculty_id)),groups=new Map();
    const history=(model.payload.evaluationHistory||[]).filter(r=>r.verified_comparable&&faculty.has(r.faculty_id)&&r.course===state.course&&r.category===state.metric);
    for(const r of history){const key=[r.faculty_id,r.series_id,r.instrument_key,r.scale_min,r.scale_max].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
    const eligible=[...groups.values()].filter(g=>new Set(g.map(r=>r.term_code)).size>=2);
    const ordinal=t=>Number(t.slice(0,4))*3+Number(t.slice(-1))-1;
    const label=t=>({1:'Spring',2:'Summer',3:'Fall'}[t.slice(-1)]+' '+t.slice(0,4));
    if(!eligible.length)return '<p>Only one verified semester or no comparable evaluation history is available for this selection. A line chart needs at least two comparable semesters for the same faculty, course, category, instrument and reporting series. Enrollment history cannot supply evaluation trends.</p><p class="fine">Load verified evaluationHistory records in a prepared data file to enable the chart. Current selected-semester values remain in the chart data table above.</p>';
    return eligible.map(g=>{
      g.sort((a,b)=>ordinal(a.term_code)-ordinal(b.term_code));const first=g[0],last=g.at(-1),left=58,right=550,top=20,bottom=150,span=ordinal(last.term_code)-ordinal(first.term_code),x=r=>left+(right-left)*(ordinal(r.term_code)-ordinal(first.term_code))/span,y=r=>bottom-(bottom-top)*(r.reported_mean-r.scale_min)/(r.scale_max-r.scale_min);
      return '<figure class="viz-history-chart"><figcaption>'+esc(first.faculty_id)+' · '+esc(first.course)+' · '+esc(first.series_id)+'</figcaption><div class="table-wrap"><svg viewBox="0 0 610 205" role="img" aria-label="Verified evaluation means across semesters"><line x1="58" x2="550" y1="150" y2="150" stroke="#afc0ce"/>'+[0,1,2,3,4].map(n=>{const yy=bottom-(bottom-top)*n/4;return '<line x1="58" x2="550" y1="'+yy+'" y2="'+yy+'" stroke="#e0e8ef"/><text x="48" y="'+(yy+4)+'" text-anchor="end">'+Number((first.scale_min+(first.scale_max-first.scale_min)*n/4).toFixed(2))+'</text>';}).join('')+g.map((r,i)=>{const prior=g[i-1];return (prior&&ordinal(r.term_code)-ordinal(prior.term_code)===1?'<line x1="'+x(prior)+'" y1="'+y(prior)+'" x2="'+x(r)+'" y2="'+y(r)+'" stroke="#2469a2" stroke-width="2.5"/>':'')+'<circle cx="'+x(r)+'" cy="'+y(r)+'" r="5" fill="#2469a2"><title>'+esc(label(r.term_code))+': '+format(r.reported_mean)+'</title></circle><text x="'+x(r)+'" y="175" text-anchor="middle">'+esc(label(r.term_code))+'</text>';}).join('')+'</svg></div><p class="fine">Instrument '+esc(first.instrument_key)+' · verified scale '+first.scale_min+'–'+first.scale_max+'. Missing terms are gaps, not zero values; no section means are averaged.</p><details><summary>View trend data table</summary><div class="table-wrap"><table><thead><tr><th>Semester</th><th>Reported mean</th><th>Source</th></tr></thead><tbody>'+g.map(r=>'<tr><td>'+esc(label(r.term_code))+'</td><td>'+format(r.reported_mean)+'</td><td>'+esc(r.source_label)+'</td></tr>').join('')+'</tbody></table></div></details></figure>';
    }).join('');
  }
  function scoreOverview(rows,scale,F,state){
    return '<div class="viz-score-overview">'+rows.map((r,i)=>{
      const e=r.assignment.evaluation;
      return '<section class="viz-score-card"><div class="viz-score-heading"><strong>'+esc(r.assignment.faculty.first_name+' '+r.assignment.faculty.last_name)+'</strong><span>'+esc(termLabel(r.section))+' · Section '+esc(r.section.section)+'</span></div><p class="viz-score-response">'+(e?.responded==null?'Survey responses unavailable':e.responded+' / '+(e.invited??'unavailable')+' survey responses / invited')+' · '+(e?.invited>0&&e.responded!=null?(100*e.responded/e.invited).toFixed(1)+'% response rate':'Response rate unavailable')+'</p>'+F.categories.map(([key,label])=>{
        const v=e?.[key];
        return '<button type="button" class="viz-score-button '+(key===state.metric?'viz-score-active':'')+'" data-viz-assignment="'+esc(r.assignment.assignment_id)+'" data-viz-metric="'+esc(key)+'" aria-label="'+esc(label)+' '+format(v)+' for '+esc(r.label)+'; show evidence"><span class="viz-score-label">'+esc(label)+'</span><span class="viz-score-track" aria-hidden="true">'+(v==null?'':'<i style="width:'+Math.max(0,Math.min(100,100*v/scale.max))+'%;background:'+colors[i%colors.length]+'"></i>')+'</span><strong class="'+(v==null?'viz-score-unavailable':'')+'">'+format(v)+'</strong></button>';
      }).join('')+'</section>';
    }).join('')+'</div>';
  }
  function renderCharts(model,p,F,state){
    const courses=[...new Set(p.sections.map(s=>s.course))];
    if(!courses.includes(state.course))state.course=courses[0];
    if(!F.categories.some(c=>c[0]===state.metric))state.metric=F.categories[0][0];
    const rows=series(model,p,state),scale=axis(model,F),metricLabel=F.categories.find(c=>c[0]===state.metric)[1];
    const ticks=[0,1,2,3,4].map(n=>({x:n*25,value:scale.max*n/4}));
    const axisHTML='<div class="viz-axis" aria-hidden="true">'+ticks.map(t=>'<span style="left:'+t.x+'%">'+Number(t.value.toFixed(2))+'</span>').join('')+'</div>';
    const selected=rows.find(r=>r.assignment.assignment_id===state.activeAssignment);
    return '<section class="faculty-viz" aria-label="Evaluation charts"><div class="eyebrow">EXPLORE THE EVIDENCE</div><h4>Evaluation patterns</h4>'+ (model.payload.policy?.scaleVerified?'<p class="viz-policy-status"><strong>Confirmed scale: '+esc(model.payload.policy.scale.min)+'–'+esc(model.payload.policy.scale.max)+' · '+esc(model.payload.policy.scale.max)+' is highest.</strong> '+esc(model.payload.policy.scoreStatus)+'</p>':'')+'<p class="fine">Choose a course and category. Compare the selected professor’s sections or all loaded sections of that exact course.</p><div class="viz-controls"><label>Course<select id="vizCourse">'+courses.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'</select></label><label>Evaluation category<select id="vizMetric">'+F.categories.map(([k,l])=>'<option value="'+esc(k)+'">'+esc(l)+'</option>').join('')+'</select></label><label>Compare sections<select id="vizMode"><option value="own">Selected professor</option><option value="course">All same-course sections</option></select></label></div><div class="viz-legend">'+rows.map((r,i)=>'<span><i style="background:'+colors[i%colors.length]+'"></i>'+esc(r.label)+'</span>').join('')+'</div><figure class="viz-figure"><figcaption>Category score overview <small>Exact scores are shown at the right. Click a row to inspect the evidence.</small></figcaption>'+scoreOverview(rows,scale,F,state)+'</figure><details class="viz-comparison-details" '+(rows.length>1?'open':'')+'><summary>Compare the selected category across sections</summary><figure class="viz-figure"><figcaption>'+esc(metricLabel)+' · section comparison</figcaption>'+rows.map((r,i)=>{const e=r.assignment.evaluation,v=e?.[state.metric];return '<div class="viz-bar-row"><div><strong>'+esc(r.label)+'</strong><span>'+(e?.responded==null?'Responses unavailable':e.responded+' / '+(e.invited??'unavailable')+' responses / invited')+' · '+(e?.invited>0&&e.responded!=null?(100*e.responded/e.invited).toFixed(1)+'% response rate':'Rate unavailable')+'</span></div>'+(v==null?'<p class="fine">Score unavailable or withheld</p>':'<button type="button" class="viz-bar" data-viz-assignment="'+esc(r.assignment.assignment_id)+'" data-viz-metric="'+esc(state.metric)+'" aria-label="'+esc(r.label)+' '+esc(metricLabel)+' '+format(v)+'; show evidence"><span style="width:'+Math.max(0,Math.min(100,100*v/scale.max))+'%;background:'+colors[i%colors.length]+'"></span><b>'+format(v)+'</b></button>')+'</div>';}).join('')+'<div class="viz-bar-axis">'+axisHTML+'</div></figure></details><p class="fine viz-scale">Chart axis: 0–'+scale.max+'. '+(scale.verified?'Confirmed instrument scale: '+model.payload.policy.scale.min+'–'+model.payload.policy.scale.max+'.':'Display extent is based on the largest loaded mean, rounded up; it is not a verified questionnaire maximum.')+' The axis stays consistent across loaded courses. Colors identify sections, not performance. Missing values are omitted, not zero.</p>'+(selected?'<div class="viz-evidence" role="status"><strong>'+esc(selected.label)+' · '+esc(metricLabel)+': '+format(selected.assignment.evaluation?.[state.metric])+'</strong><p>'+selected.section.enrolled+' course enrollments · '+(selected.assignment.evaluation?.responded??'unavailable')+' survey responses. Source: the loaded faculty evaluation export.</p><button type="button" class="btn" data-review-feedback="all" data-review-faculty="'+esc(selected.assignment.faculty_id)+'" data-review-section="'+esc(selected.assignment.section_id)+'">Read supporting student feedback</button></div>':'')+'<details class="viz-table"><summary>View chart data table</summary><div class="table-wrap"><table><thead><tr><th>Section / professor</th><th>Responses / invited</th>'+F.categories.map(c=>'<th>'+esc(c[1])+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+esc(r.label)+'</th><td>'+(r.assignment.evaluation?.responded??'Unavailable')+' / '+(r.assignment.evaluation?.invited??'Unavailable')+'</td>'+F.categories.map(([k])=>'<td>'+format(r.assignment.evaluation?.[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details><details class="viz-trend"><summary>View semester trends</summary>'+renderTrend(model,rows,state)+'</details></section>';
  }
  function renderThemes(model,p,F,state){
    if(!model.payload.feedbackMeta?.available)return '<p class="fine">Open the feedback-enabled faculty JSON to explore student feedback topics.</p>';
    const groups=themeGroups(model,p,state);
    return '<div class="viz-theme-intro"><strong>'+esc(state.course)+' · feedback topics for '+esc(p.first_name+' '+p.last_name)+'</strong><p>'+esc(model.period?.label)+' · Suggested keyword groupings, not AI-written findings. A comment may appear in several topics. Counts are comment entries, not unique students. Click a bar to read the matching evidence.</p></div><div class="viz-theme-grid">'+groups.map(g=>{
      const max=Math.max(1,...g.topics.map(t=>t.ids.length));
      return '<article class="viz-theme-panel"><h5>'+g.label+'</h5><p class="fine">'+g.entries.length+' entries · '+(g.id==='valued'?'Most valuable aspects question':'Improvement and least valuable aspects questions')+'</p>'+g.topics.map(t=>'<button type="button" class="viz-theme-bar" data-viz-theme="'+t.key+'" data-viz-group="'+g.id+'" aria-label="Read '+t.ids.length+' '+esc(t.name)+' entries"><span>'+esc(t.name)+'</span><i><em style="width:'+(100*t.ids.length/max)+'%"></em></i><b>'+t.ids.length+'</b></button>').join('')+(!g.topics.length?'<p class="fine">No entries match these source questions in this course.</p>':'')+'</article>';
    }).join('')+'</div><details class="viz-topic-method"><summary>How suggested topics are grouped</summary><p>Local keyword rules match assignment clarity, feedback/assessment, practical application, collaboration, teaching approach, support/interaction, and workload/pace. Unmatched comments appear as Other / uncategorized. Rules do not infer sentiment, teaching quality or causal effects.</p></details>';
  }
  function decorate(html,model,p,F,state){
    if(state.faculty!==p.faculty_id){state.faculty=p.faculty_id;state.course=p.sections[0]?.course;state.mode='own';state.activeAssignment=null;}
    const charts=renderCharts(model,p,F,state),themes=renderThemes(model,p,F,state);
    return html.replace('<section class="review-focus">',charts+'<section class="review-focus">').replace(/<div class="review-prompts">[\s\S]*?<\/article><\/div>/,()=>themes);
  }
  const api={series,axis,themeGroups,renderCharts,renderThemes,decorate,topics,renderTrend,scoreOverview};if(typeof module!=='undefined')module.exports=api;else root.FacultyVisuals=api;
})(typeof window==='undefined'?globalThis:window);
