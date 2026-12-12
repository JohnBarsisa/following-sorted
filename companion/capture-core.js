(()=>{
  const reserved=new Set(['accounts','explore','direct','reels','stories','p','reel','about','legal','privacy','challenge','web','developer','directory','emails','api']);
  function accountFromLink(href,text){
    try{const u=new URL(href,'https://www.instagram.com/');if(u.hostname!=='www.instagram.com'&&u.hostname!=='instagram.com')return null;
      const parts=u.pathname.split('/').filter(Boolean);if(parts.length!==1)return null;
      const name=parts[0].toLowerCase();if(!/^[a-z0-9._]{1,30}$/.test(name)||reserved.has(name))return null;
      return String(text||'').trim().replace(/^@/,'').toLowerCase()===name?name:null;
    }catch{return null}
  }
  function isBlocked(text){return /try again later|we restrict certain activity|confirm you.re human|suspicious activity|temporarily blocked|automated (behavior|behaviour)|unusual activity/i.test(text)}
  globalThis.FollowingCapture={accountFromLink,isBlocked};
})();
