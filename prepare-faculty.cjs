// Local-only import. Never invoked by the public build or enrollment refresh.
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const input=process.argv[2];
if(!input)throw Error('Supply the private Faculty_Fall_2025_Starter folder path.');
const base=path.resolve(input);
const source=JSON.parse(fs.readFileSync(path.join(base,'faculty_data.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json'),'utf8'));
// Read this narrow CSV without bringing raw response text into the application.
function csv(text){const rows=[];let row=[],value='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(value);value='';}else if((c==='\r'||c==='\n')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);if(row.some(Boolean))rows.push(row);row=[];value='';}else value+=c;}if(value||row.length){row.push(value);rows.push(row);}const headers=rows.shift().map(x=>x.replace(/^\ufeff/,''));return rows.map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]||null])));}
const excluded=new Set(['barriaga','skshastr',...Object.keys(manifest.reporting_exclusions||{})]);
const include=r=>!excluded.has(r.faculty_id);
const payload={schemaVersion:1,termCode:'20253',preparedAt:new Date().toISOString(),provenance:{evaluationExportDate:'2026-01-21',scheduleLabel:'September 17; year not explicit in filename (Fall 2025 term)',sourceFiles:manifest.sources,reportingNote:excluded.size+' course assistant excluded from faculty reporting per verified user correction'},faculty:source.faculty.filter(include),sections:source.sections,assignments:source.teaching_assignments.filter(include),evaluations:source.evaluation_summary.filter(include),issues:csv(fs.readFileSync(path.join(base,'reconciliation_issues.csv'),'utf8')).filter(include)};
const out=path.join(root,'.private');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'fall-2025.json'),JSON.stringify(payload,null,2));
console.log('Prepared private data:',payload.faculty.length,'faculty,',payload.sections.length,'evaluation-covered sections. File: .private/fall-2025.json (do not commit).');
