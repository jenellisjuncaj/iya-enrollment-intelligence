const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
require('esbuild').buildSync({absWorkingDir:root,tsconfigRaw:{},entryPoints:['./faculty-identity-entry.js'],bundle:true,platform:'browser',format:'iife',outfile:path.join(root,'dist/faculty-identity.js'),minify:true});
const data=JSON.parse(fs.readFileSync(path.join(root,'data.json'),'utf8'));
fs.writeFileSync(path.join(root,'data.js'),'window.PLANNER_DATA='+JSON.stringify(data).replace(/</g,'\\u003c')+';');
// Publish an explicit allowlist. No private faculty source, scripts or config secrets.
const publish=['faculty-identity.js','index.html','styles.css','data.js','core.js','app.js','forecast-core.js','forecast-ui.js','review-graphs.js','minor-programs.json','minor-participation.json','designing-products.pdf','digital-experiences.pdf','disruptive-innovation.pdf','health-innovation.pdf','xr-design-development.pdf','faculty-core.js','feedback-view.js','faculty-review.js','faculty-viz.js','faculty-ui.js','faculty.css','auth-redirect.html'];
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
// Remove only stale files inside the verified output folder, never source files.
for(const entry of fs.readdirSync(path.join(root,'dist'),{withFileTypes:true})){
  if(entry.isFile()&&!publish.includes(entry.name)&&entry.name!=='msal-browser.min.js')fs.unlinkSync(path.join(root,'dist',entry.name));
  if(entry.isDirectory())throw Error('Unexpected directory in dist: '+entry.name+'; inspect manually before publishing');
}
for(const file of publish.filter(f=>f!=='faculty-identity.js'))fs.copyFileSync(path.join(root,file),path.join(root,'dist',file));
const msal=path.join(root,'node_modules/@azure/msal-browser/lib/msal-browser.min.js');
if(fs.existsSync(msal))fs.copyFileSync(msal,path.join(root,'dist/msal-browser.min.js'));
else console.log('MSAL dependency not installed: enrollment and private local preview work; production sign-in requires npm ci then build.');
console.log('Built browser data for',data.records.length,'sections; public files written to dist.');
