import { facultyResponse } from '../lib/faculty-service.mjs';
export default async request=>facultyResponse(request,process.env);
