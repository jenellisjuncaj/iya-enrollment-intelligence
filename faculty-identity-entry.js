import {getUser,login,logout,handleAuthCallback,acceptInvite,updateUser,requestPasswordRecovery,onAuthChange} from '@netlify/identity';

let pending=null;
const dialog=document.createElement('dialog');
dialog.className='faculty-login-dialog';
dialog.innerHTML='<form id="facultyIdentityForm"><h2 id="facultyIdentityTitle">Sign in to Faculty & Teaching</h2><p>For invited reviewers only. Use your dashboard password.</p><label id="facultyIdentityEmailLabel">Email<input id="facultyIdentityEmail" type="email" autocomplete="username" required></label><label>Password<input id="facultyIdentityPassword" type="password" autocomplete="current-password" required></label><label id="facultyIdentityConfirmLabel" hidden>Confirm password<input id="facultyIdentityConfirm" type="password" autocomplete="new-password"></label><p id="facultyIdentityMessage" role="status" aria-live="polite"></p><div class="faculty-login-actions"><button class="btn primary" id="facultyIdentitySubmit">Sign in</button><button class="btn" type="button" id="facultyIdentityCancel">Cancel</button><button class="text-btn" type="button" id="facultyIdentityRecover">Forgot password?</button></div></form>';
document.body.append(dialog);
const el=id=>document.getElementById(id);
function open(){
  const setting=!!pending;
  el('facultyIdentityTitle').textContent=setting?'Set your dashboard password':'Sign in to Faculty & Teaching';
  el('facultyIdentityEmailLabel').hidden=setting;el('facultyIdentityEmail').required=!setting;
  el('facultyIdentityConfirmLabel').hidden=!setting;el('facultyIdentityConfirm').required=setting;
  el('facultyIdentityPassword').autocomplete=setting?'new-password':'current-password';
  el('facultyIdentityPassword').minLength=setting?12:1;
  el('facultyIdentitySubmit').textContent=setting?'Save password and continue':'Sign in';
  el('facultyIdentityRecover').hidden=setting;
  el('facultyIdentityMessage').textContent='';
  if(!dialog.open)dialog.showModal();
  el(setting?'facultyIdentityPassword':'facultyIdentityEmail').focus();
}
function clearPasswords(){el('facultyIdentityPassword').value='';el('facultyIdentityConfirm').value='';}
el('facultyIdentityCancel').onclick=()=>{clearPasswords();dialog.close();};
dialog.addEventListener('close',clearPasswords);
el('facultyIdentityForm').onsubmit=async event=>{
  event.preventDefault();const submit=el('facultyIdentitySubmit');submit.disabled=true;
  try{
    const password=el('facultyIdentityPassword').value;
    if(pending&&password!==el('facultyIdentityConfirm').value)throw Error('The passwords do not match.');
    if(pending?.type==='invite')await acceptInvite(pending.token,password);
    else if(pending?.type==='recovery')await updateUser({password});
    else await login(el('facultyIdentityEmail').value.trim(),password);
    pending=null;clearPasswords();dialog.close();
    document.querySelector('[data-page="evaluations"]')?.click();
    document.dispatchEvent(new Event('faculty:identity-login'));
  }catch(error){el('facultyIdentityMessage').textContent=error.message||'Sign-in failed. Please try again.';clearPasswords();}
  finally{submit.disabled=false;}
};
el('facultyIdentityRecover').onclick=async()=>{
  const email=el('facultyIdentityEmail');if(!email.reportValidity())return;
  const button=el('facultyIdentityRecover');button.disabled=true;
  try{await requestPasswordRecovery(email.value.trim());el('facultyIdentityMessage').textContent='If the account is eligible, a password reset email will arrive shortly.';}
  catch{el('facultyIdentityMessage').textContent='The reset email could not be requested. Please try again.';}
  finally{button.disabled=false;}
};
onAuthChange(event=>{if(event==='logout')document.dispatchEvent(new Event('faculty:identity-logout'));});
window.FacultyIdentity={getUser,logout,open};
// Invitation emails return to the site root. Process callbacks even before the faculty tab opens.
if(/(?:^#|&)(?:invite_token|recovery_token|confirmation_token|access_token|email_change_token)=/.test(location.hash)){
  handleAuthCallback().then(result=>{
    document.querySelector('[data-page="evaluations"]')?.click();
    if(result?.type==='invite'||result?.type==='recovery'){pending=result;open();}
    else if(result?.user)document.dispatchEvent(new Event('faculty:identity-login'));
  }).catch(()=>{open();el('facultyIdentityMessage').textContent='This invitation or reset link could not be verified. Request a new link.';});
}
