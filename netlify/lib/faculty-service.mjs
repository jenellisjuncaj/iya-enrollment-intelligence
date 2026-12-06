import { createRemoteJWKSet, jwtVerify } from 'jose';
import FacultyEngine from '../../faculty-core.js';

// Text JSON stays below Netlify's 6 MB buffered response limit, including
// projection overhead. https://docs.netlify.com/build/functions/configuration/
// The source is read server-side. Browser responses are independently capped
// and large collections are delivered as authenticated semester pages.
export const MAX_FACULTY_SOURCE_BYTES=24_000_000;
export const MAX_FACULTY_RESPONSE_BYTES=5_500_000;
export const allowedRoles=['Faculty.Reviewer','Faculty.Dean','Faculty.Provost'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const scoreKeys=['course.design.avg','instruction.practice.avg','inclusion.practice.avg','assessment.practice.avg','course.impact.avg'];
function sourceConfigured(env){
  if((env.FACULTY_DATA_SOURCE||'sharepoint')==='sharepoint')return !!env.FACULTY_API_CLIENT_SECRET&&!!env.FACULTY_SHAREPOINT_DRIVE_ID&&!!env.FACULTY_SHAREPOINT_ITEM_ID;
  if(env.FACULTY_DATA_SOURCE!=='github')return false;
  const path=env.FACULTY_GITHUB_PATH||'';
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(env.FACULTY_GITHUB_REPO||'')&&!!env.FACULTY_GITHUB_TOKEN&&path.endsWith('.json')&&!path.startsWith('/')&&!path.includes('\\')&&path.split('/').every(s=>s&&s!=='.'&&s!=='..');
}
export function configuration(env){
  if(env.FACULTY_AUTH_PROVIDER==='netlify')return sourceConfigured(env)&&!!env.FACULTY_ALLOWED_EMAILS?.trim()?{mode:'netlify'}:{mode:'unconfigured'};
  const tenantId=env.FACULTY_ENTRA_TENANT_ID,clientId=env.FACULTY_SPA_CLIENT_ID,apiId=env.FACULTY_API_CLIENT_ID;
  const configured=[tenantId,clientId,apiId].every(v=>uuid.test(v||''))&&sourceConfigured(env);
  return configured?{mode:'entra',tenantId,clientId,apiId,scope:'api://'+apiId+'/access_as_user'}:{mode:'unconfigured'};
}
export function httpError(status,message){return Object.assign(new Error(message),{status});}
const jwksByTenant=new Map();
export async function authorize(header,env,{keySet,getIdentityUser,getIdentityProfile}={}){
  const c=configuration(env);
  if(c.mode==='netlify'){
    const user=await (getIdentityUser||(async()=> (await import('@netlify/identity')).getUser()))();
    if(!user?.id)throw httpError(401,'Sign in to your faculty workspace.');
    const emails=env.FACULTY_ALLOWED_EMAILS.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
    const email=String(user.email||'').trim().toLowerCase();
    if(!email||!emails.includes(email))throw httpError(403,'Your signed-in email is not on the faculty reviewer list. Ask the site owner to check FACULTY_ALLOWED_EMAILS.');
    // Verified JWT fallback sessions omit confirmedAt. Read the authoritative
    // account rather than treating an absent JWT field as an unconfirmed email.
    if(!user.confirmedAt){
      let profile;
      try{profile=await (getIdentityProfile||(async id=>(await import('@netlify/identity')).admin.getUser(id)))(user.id);}
      catch{throw httpError(503,'Your sign-in was recognized, but account confirmation could not be checked. Please try again.');}
      if(profile?.id!==user.id||String(profile.email||'').trim().toLowerCase()!==email||!profile.confirmedAt)throw httpError(403,'Your account email confirmation is incomplete. Please complete your invitation or contact the site owner.');
    }
    return {id:user.id,roles:['Faculty.Reviewer']};
  }
  if(c.mode!=='entra')throw httpError(503,'Faculty connection is not configured.');
  const match=/^Bearer ([A-Za-z0-9_.-]+)$/.exec(header||'');
  if(!match)throw httpError(401,'Sign in with an authorized USC account.');
  let payload;
  try{
    if(!keySet){if(!jwksByTenant.has(c.tenantId))jwksByTenant.set(c.tenantId,createRemoteJWKSet(new URL('https://login.microsoftonline.com/'+c.tenantId+'/discovery/v2.0/keys')));keySet=jwksByTenant.get(c.tenantId);}
    ({payload}=await jwtVerify(match[1],keySet,{issuer:'https://login.microsoftonline.com/'+c.tenantId+'/v2.0',audience:c.apiId,algorithms:['RS256'],requiredClaims:['exp','iat','sub','tid','oid','azp','scp']}));
  }catch{throw httpError(401,'Your session could not be verified. Sign in again.');}
  if(payload.tid!==c.tenantId||payload.ver!=='2.0'||payload.azp!==c.clientId)throw httpError(403,'This account or application is not authorized.');
  if(!String(payload.scp).split(' ').includes('access_as_user')||!Array.isArray(payload.roles)||!payload.roles.some(r=>allowedRoles.includes(r)))throw httpError(403,'Faculty reviewer access is required.');
  return {id:payload.oid,roles:payload.roles.filter(r=>allowedRoles.includes(r))};
}
export async function loadSharePoint(env,fetcher=fetch){
  const c=configuration(env);
  if(c.mode!=='entra')throw httpError(503,'Faculty connection is not configured.');
  const tokenResponse=await fetcher('https://login.microsoftonline.com/'+c.tenantId+'/oauth2/v2.0/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:c.apiId,client_secret:env.FACULTY_API_CLIENT_SECRET,scope:'https://graph.microsoft.com/.default',grant_type:'client_credentials'}),signal:AbortSignal.timeout(15000)});
  if(!tokenResponse.ok)throw httpError(502,'The restricted source could not be opened. Contact the data administrator.');
  const token=await tokenResponse.json();
  if(!token.access_token)throw httpError(502,'The restricted source did not authorize a connection.');
  // Drive and item are deployment configuration, never accepted from browser input.
  const url='https://graph.microsoft.com/v1.0/drives/'+encodeURIComponent(env.FACULTY_SHAREPOINT_DRIVE_ID)+'/items/'+encodeURIComponent(env.FACULTY_SHAREPOINT_ITEM_ID)+'/content';
  const response=await fetcher(url,{headers:{Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw httpError(502,'The restricted dataset is unavailable. No prior faculty data has been substituted.');
  const text=await response.text();
  if(Buffer.byteLength(text,'utf8')>MAX_FACULTY_SOURCE_BYTES)throw httpError(502,'The faculty dataset exceeds the supported size.');
  try{return JSON.parse(text);}catch{throw httpError(502,'The faculty source is not valid JSON.');}
}
export async function loadGitHub(env,fetcher=fetch){
  if(env.FACULTY_DATA_SOURCE!=='github'||!sourceConfigured(env))throw httpError(503,'The private GitHub source is not configured.');
  const repo=env.FACULTY_GITHUB_REPO.split('/').map(encodeURIComponent).join('/');
  const path=env.FACULTY_GITHUB_PATH.split('/').map(encodeURIComponent).join('/');
  const url=new URL('https://api.github.com/repos/'+repo+'/contents/'+path);
  if(env.FACULTY_GITHUB_REF)url.searchParams.set('ref',env.FACULTY_GITHUB_REF);
  const response=await fetcher(url.href,{headers:{Authorization:'Bearer '+env.FACULTY_GITHUB_TOKEN,Accept:'application/vnd.github.raw+json','X-GitHub-Api-Version':'2026-03-10'},redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw httpError(502,'The private GitHub dataset could not be read. Ask the administrator to check the file path and repository credential.');
  const text=await response.text();
  if(Buffer.byteLength(text,'utf8')>MAX_FACULTY_SOURCE_BYTES)throw httpError(502,'The faculty dataset exceeds the supported size.');
  try{return JSON.parse(text);}catch{throw httpError(502,'The private GitHub source is not valid JSON.');}
}
export function loadConnectedSource(env){return env.FACULTY_DATA_SOURCE==='github'?loadGitHub(env):loadSharePoint(env);}
function pick(row,keys){return Object.fromEntries(keys.map(k=>[k,row[k]??null]));}
export function projectDataset(source,env={}){
  if(source?.schemaVersion===2){let terms;try{terms=FacultyEngine.unpack(source);}catch{throw httpError(502,'The faculty semester collection is invalid.');}return {schemaVersion:2,preparedAt:source.preparedAt,terms:terms.map(t=>projectDataset(t,env))};}
  source=FacultyEngine.excludeCourseAssistants(source);
  if(source?.schemaVersion!==1||!/^20\d{2}[123]$/.test(source.termCode)||!['faculty','sections','assignments','evaluations','issues'].every(k=>Array.isArray(source[k])))throw httpError(502,'The faculty dataset has an unsupported schema.');
  if(source.sections.some(r=>!FacultyEngine.sectionKey(r.section_id).startsWith(source.termCode+':')))throw httpError(502,'A faculty section belongs to a different semester.');
  // Questionnaire uses the source-owner-confirmed 1–4 rating scale.
  const min=Number(env.FACULTY_MIN_RESPONSES),scaleMin=Number(env.FACULTY_SCALE_MIN??1),scaleMax=Number(env.FACULTY_SCALE_MAX??4);
  const scaleVerified=Number.isFinite(scaleMin)&&Number.isFinite(scaleMax)&&scaleMax>scaleMin;
  const minimumVerified=!!env.FACULTY_MIN_RESPONSES?.trim()&&Number.isInteger(min)&&min>0;
  const approved=env.FACULTY_EVALUATION_POLICY_APPROVED==='true'&&minimumVerified&&scaleVerified;
  const scoreStatus=!scaleVerified?'Evaluation scale settings need correction.':approved?'Reported source averages on the confirmed scale; the configured reporting minimum applies.':'Reported source averages for authorized internal review. Minimum-response reporting rule not confirmed; no assumed minimum is applied.';
  return {
    schemaVersion:1,termCode:source.termCode,preparedAt:source.preparedAt,
    provenance:source.provenance,
    policy:{approved,sourceValues:!approved,scaleVerified,scoreStatus,minimumResponses:minimumVerified?min:null,scale:scaleVerified?{min:scaleMin,max:scaleMax}:null},
    faculty:source.faculty.map(r=>pick(r,['faculty_id','first_name','last_name','email','appointment_type','fte'])),
    sections:source.sections.map(r=>({...pick(r,['section_id','course_id_source','session_source','modality_source','september_schedule_student_count','schedule_student_count','evaluation_invited_min','evaluation_invited_max']),...(r.schedule_units_verified===true?{schedule_units_verified:true,...pick(r,['schedule_reported_units','schedule_unit_values','schedule_units_source'])}:{})})),
    assignments:source.assignments.map(r=>pick(r,['assignment_id','section_id','faculty_id','role_source','evaluation_ta_flag_source','in_september_schedule','in_schedule','teaching_share'])),
    evaluations:source.evaluations.map(r=>{
      const eligible=!approved||(Number.isInteger(r.responded)&&r.responded>=min);
      const validScore=v=>v==null||(typeof v==='number'&&Number.isFinite(v)&&v>=scaleMin&&v<=scaleMax);
      const hasInvalid=scoreKeys.some(k=>!validScore(r[k]));
      return {...pick(r,['assignment_id','section_id','faculty_id','invited','responded','response_rate_source','raw_included_submitted_records','raw_responded_difference','export_date_from_filename']),...Object.fromEntries(scoreKeys.map(k=>[k,scaleVerified&&eligible&&validScore(r[k])?r[k]??null:null])),ratingStatus:!scaleVerified?scoreStatus:!eligible?'Below configured reporting minimum or response count unavailable':hasInvalid?'Out-of-range category values omitted. '+scoreStatus:scoreStatus};
    }),
    issues:source.issues.map(r=>pick(r,['section_id','faculty_id','issue','detail'])),
    feedback:FacultyEngine.normalizeFeedback(source.feedback,source.assignments),
    feedbackMeta:source.feedbackMeta?pick(source.feedbackMeta,['available','sourceFilename','sourceSha256','preparedAt','entryCount','reviewStatus','originalsIncluded']):null,
    evaluationHistory:FacultyEngine.normalizeEvaluationHistory(source.evaluationHistory,source.faculty)
  };
}
export const responseHeaders={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Netlify-CDN-Cache-Control':'no-store','Vary':'Authorization, Cookie','X-Content-Type-Options':'nosniff'};
export async function facultyResponse(request,env,dependencies={}){
  if(request.method!=='GET')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:{...responseHeaders,Allow:'GET'}});
  try{
    await authorize(request.headers.get('authorization'),env,dependencies);
    const source=await (dependencies.load||loadConnectedSource)(env);
    const url=new URL(request.url),term=url.searchParams.get('term');
    let payload;
    if(term===null&&url.searchParams.get('index')==='1'&&source.schemaVersion===2){
      payload={schemaVersion:3,delivery:'semester-pages',preparedAt:String(source.preparedAt||''),terms:FacultyEngine.unpack(source).map(t=>({termCode:t.termCode}))};
    }else if(term!==null){
      if(!/^20\d{2}[123]$/.test(term))throw httpError(400,'Choose a valid faculty semester.');
      const version=url.searchParams.get('version');
      if(version!==null&&version!==String(source.preparedAt||''))throw httpError(409,'Faculty data changed while loading. Refresh records to load a consistent version.');
      const selected=FacultyEngine.unpack(source).find(t=>t.termCode===term);
      if(!selected)throw httpError(404,'That faculty semester is not available.');
      payload={schemaVersion:2,preparedAt:source.preparedAt,terms:[projectDataset(selected,env)]};
    }else{
      payload=projectDataset(source,env);
      if(Buffer.byteLength(JSON.stringify(payload),'utf8')>MAX_FACULTY_RESPONSE_BYTES&&source.schemaVersion===2){
        // Refuse a collection containing an oversized individual term rather
        // than returning a manifest whose page could never be loaded.
        if(payload.terms.some(t=>Buffer.byteLength(JSON.stringify({schemaVersion:2,preparedAt:source.preparedAt,terms:[t]}),'utf8')>MAX_FACULTY_RESPONSE_BYTES))throw httpError(502,'The faculty response exceeds the supported size. Ask the administrator to split the affected semester.');
        payload={schemaVersion:3,delivery:'semester-pages',preparedAt:String(source.preparedAt||''),terms:payload.terms.map(t=>({termCode:t.termCode}))};
      }
    }
    const body=JSON.stringify(payload);
    if(Buffer.byteLength(body,'utf8')>MAX_FACULTY_RESPONSE_BYTES)throw httpError(502,'The faculty response exceeds the supported size. Ask the administrator to split the affected semester.');
    return new Response(body,{headers:responseHeaders});
  }catch(error){return new Response(JSON.stringify({error:error.status?error.message:'The faculty service is unavailable. Try again later.'}),{status:error.status||502,headers:responseHeaders});}
}
