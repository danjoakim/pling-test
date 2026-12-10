//# Brukernavn (Dan 10. des 2026): skjermbildet «Velg brukernavn», feltet med ledig-sjekk og forslag, og siden under Meg. Reglene og forslagene ligger i
//# src/username.ts (PrekUsername); om navnet er ledig avgjør alltid serveren (usernames_free og set_username). (Linjer som starter med //# bygges ikke inn.)
const {normalizeUsername,usernameFormatOk,parseLookup,suggestUsernames,numberedVariants}=PrekUsername;

/* Felt med @ foran, ledig-sjekk mens du skriver (venter 350 ms) og forslag når navnet er tatt. o: {current, seed(), onState(ok), onEnter()} */
function unameBox(o){
  const inp=el("input",{type:"text",class:"uni",id:o.id||"un",maxlength:"20",autocomplete:"off",autocapitalize:"off",autocorrect:"off",spellcheck:"false","aria-label":tr("un.title"),placeholder:tr("un.placeholder")});
  const field=el("div",{class:"unf"},el("span",{class:"una","aria-hidden":"true"},"@"),inp,el("span",{class:"unm","aria-hidden":"true"}));
  const st=el("div",{class:"unst",role:"status"}),chips=el("div",{class:"unchips",hidden:true});
  const root=el("div",{class:"unbox"},field,st,chips);
  let seq=0,timer=0,last="";
  const set=(kind,txt)=>{field.dataset.s=kind;st.dataset.s=kind;st.textContent=txt||"";if(o.onState)o.onState(kind==="ok")};
  const freeOf=async names=>(await q(api.usernamesFree(names),tr("ctx.checkUsername")))||[];
  const offer=async base=>{ // forslag: først rene navn, så navn med tall; bare de som er ledige
    const plain=suggestUsernames(base.name||base.value||"",base.email,6);
    const cand=[...plain];for(const c of numberedVariants(plain[0]||base.value||"bruker",3))if(!cand.includes(c))cand.push(c);
    const ok=await freeOf(cand.slice(0,10));return cand.filter(c=>ok.includes(c)).slice(0,3)};
  const paintChips=list=>{chips.textContent="";chips.hidden=!list.length;if(!list.length)return;
    chips.append(el("span",{class:"unh"},tr("un.try")));
    for(const s of list)chips.append(el("button",{type:"button",class:"unchip",onclick:()=>{inp.value=s;touch()}},"@"+s))};
  const run=async()=>{
    const v=normalizeUsername(inp.value),me=++seq;last=v;
    if(!v){set("",tr("un.rules"));paintChips([]);return}
    if(!usernameFormatOk(v)){set("bad",tr("un.rules"));paintChips([]);return}
    if(o.current&&v===o.current){set("same",tr("un.same"));paintChips([]);return}
    set("wait",tr("un.checking"));
    try{
      const ok=await freeOf([v]);if(me!==seq)return;
      if(ok.includes(v)){set("ok",tr("un.free"));paintChips([])}
      else{set("taken",tr("un.taken"));const l=await offer({value:v});if(me===seq)paintChips(l)}
    }catch(e){if(me===seq){set("bad",String(e.message||e).replace(/^[^:]*:\s*/,""));paintChips([])}}
  };
  const touch=()=>{clearTimeout(timer);const v=normalizeUsername(inp.value);if(usernameFormatOk(v)&&!(o.current&&v===o.current))set("wait",tr("un.checking"));timer=setTimeout(run,350)};
  inp.addEventListener("input",touch);
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(timer);run().then(()=>{if(o.onEnter)o.onEnter()})}});
  set("",tr("un.rules"));
  return{root,input:inp,value:()=>normalizeUsername(inp.value),
    /* Fyller feltet med første ledige forslag fra navnet (og e-posten) brukeren har skrevet. */
    async seed(name,email){try{const l=await offer({name,email});if(l.length&&!inp.value){inp.value=l[0];await run()}else if(!inp.value)set("",tr("un.rules"))}catch(e){}},
    focus:()=>inp.focus(),check:run};
}

/* Skjermen «Velg brukernavn». opts: {name, email, required, commit(u), done()}. Nye brukere må velge; eksisterende kan hoppe over (én gang). */
function viewUsername(opts){
  const app=scrHost();
  const msg=el("div",{class:"fine err",id:"unerr",role:"status"});
  const go=el("button",{id:"unok",type:"button",disabled:true},tr("setup.continue"));
  const box=unameBox({id:"un",onState:ok=>{go.disabled=!ok},onEnter:()=>{if(!go.disabled)go.click()}});
  go.onclick=async()=>{
    const u=box.value();go.disabled=true;msg.textContent="";
    try{await opts.commit(u);opts.done()}
    catch(e){msg.textContent=String(e.message||e).replace(/^[^:]*:\s*/,"");await box.check()}
  };
  const kids=[el("h1",{},tr("un.title")),el("div",{class:"card"},el("p",{},tr("un.explain")),box.root,msg,el("p",{},go))];
  if(!opts.required)kids.push(el("button",{class:"llink",id:"unskip",type:"button",onclick:()=>{try{localStorage.setItem("pling_unskip_"+S.user.id,"1")}catch(e){}opts.done()}},tr("un.skip")));
  app.append(...kids);
  box.seed(opts.name||"",opts.email);
  if(!narrow())box.focus();
}

/* Siden «Brukernavn» under Meg (som N i mockupen): ditt navn med Kopier og Endre, og om du kan finnes via e-post. */
function pageUsername(){
  showPage(tr("un.rowLabel"),body=>{
    const mine=()=>S.profile.username||null;
    const nm=el("div",{class:"unbig",id:"unbig"}),cp=el("button",{class:"glass sm",type:"button",id:"uncopy"},tr("un.copy")),ed=el("button",{class:"glass sm",type:"button",id:"unedit"},tr("un.edit"));
    const top=el("div",{class:"unrow"},nm,cp,ed);
    const editor=el("div",{class:"uned",hidden:true});
    const msg=el("div",{class:"fine err",id:"unerr2",role:"status"});
    const paint=()=>{nm.textContent=mine()?"@"+mine():tr("un.none");cp.hidden=!mine();ed.textContent=mine()?tr("un.edit"):tr("un.none");ed.hidden=!editor.hidden};
    const shut=()=>{editor.hidden=true;editor.textContent="";paint()};
    ed.onclick=()=>{
      editor.textContent="";editor.hidden=false;ed.hidden=true;msg.textContent="";
      const save=el("button",{class:"glass sm",type:"button",id:"unsave",disabled:true},tr("un.save")),cancel=el("button",{class:"glass sm",type:"button",onclick:shut},tr("un.cancel"));
      const box=unameBox({id:"un2",current:mine(),onState:ok=>{save.disabled=!ok},onEnter:()=>{if(!save.disabled)save.click()}});
      save.onclick=async()=>{
        save.disabled=true;msg.textContent="";
        try{const r=await q(api.setUsername(box.value()));S.profile.username=r;toast(tr("un.saved"));shut();if(S.paintUser)S.paintUser()}
        catch(e){msg.textContent=String(e.message||e).replace(/^[^:]*:\s*/,"");box.check()}
      };
      editor.append(box.root,el("div",{class:"unbtns"},save,cancel));box.focus();
      if(!mine())box.seed(S.profile.name,S.user&&S.user.email);
    };
    cp.onclick=async()=>{try{await navigator.clipboard.writeText("@"+mine());toast(tr("un.copied"))}catch(e){toast("@"+mine())}};
    paint();
    // Finn meg med e-post
    const fb=el("button",{type:"button",class:"untog",id:"fbe",role:"switch"},el("span",{class:"untk"}));
    const fbt=el("div",{class:"unfbt"});
    const paintFb=()=>{const on=S.profile.find_by_email!==false;fb.setAttribute("aria-checked",String(on));fb.classList.toggle("on",on);fbt.textContent=on?tr("un.fbeOn"):tr("un.fbeOff")};
    fb.onclick=async()=>{
      const on=!(S.profile.find_by_email!==false);fb.disabled=true;
      try{await q(api.updateProfile(S.user.id,{find_by_email:on}),tr("ctx.setUsername"));S.profile.find_by_email=on;paintFb()}
      catch(e){fail(e)}
      fb.disabled=false;
    };
    paintFb();
    body.append(el("div",{class:"uncard"},top,editor,msg),el("p",{class:"unnote"},tr("un.shareHint")),
      el("div",{class:"uncard unfb"},el("div",{class:"unfl"},el("div",{class:"unft"},tr("un.fbeLabel")),fbt),fb),
      el("p",{class:"unnote"},tr("un.changeNote")));
  });
}
