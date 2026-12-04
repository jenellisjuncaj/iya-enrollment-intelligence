import { configuration,responseHeaders } from '../lib/faculty-service.mjs';
export default async request=>request.method==='GET'
  ?new Response(JSON.stringify(configuration(process.env)),{headers:responseHeaders})
  :new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:{...responseHeaders,Allow:'GET'}});
