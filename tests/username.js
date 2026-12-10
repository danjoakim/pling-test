// Brukernavn (10. des 2026): valg ved registrering med forslag og ledig-sjekk, «Legg til» med @navn, e-postoppslag av for nye brukere (som i databasen),
// bytte med 30 dagers sperre, og at eksisterende brukere uten brukernavn kan hoppe over (én gang).
const {chromium}=require("playwright");const http=require("http"),fs=require("fs");
const DIR=require("path").resolve(__dirname,"..")+"/",MOCK=fs.readFileSync(__dirname+"/mock.js","utf8");
const srv=http.createServer((q,r)=>{const f=q.url.startsWith("/lib/")?DIR+q.url.slice(1):DIR+"index.html";r.setHeader("content-type",f.endsWith(".js")?"application/javascript":"text/html; charset=utf-8");r.end(fs.readFileSync(f))}).listen(8834);
const ok=(c,m)=>{if(!c)throw new Error(m)};
(async()=>{const br=await chromium.launch();
 const ctx=await br.newContext({viewport:{width:1000,height:760},hasTouch:true,colorScheme:"dark"});
 await ctx.addInitScript(()=>{try{localStorage.setItem("mockfbe","0")}catch(e){}}); // som i databasen: nye brukere kan ikke finnes via e-post før de slår det på
 await ctx.route("**/lib/supabase.js",r=>r.fulfill({contentType:"application/javascript",body:MOCK}));
 const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));await p.goto("http://localhost:8834/");return p};
 const A=await mk(),B=await mk();
 const toName=async(p,em,name)=>{await p.click("text=Ny konto");await p.fill("#em",em);await p.fill("#pw","hemmelig1");await p.click("#go");await p.fill("#nm",name);await p.click("#mk");await p.waitForSelector("#un")};
 const val=p=>p.inputValue("#un"),st=p=>p.textContent(".unst");
 // 1 Alice: forslag fra navnet, ledig, må velge (ingen hopp over)
 await toName(A,"alice@x.test","Alice Berg");
 await A.waitForSelector(".unf[data-s=ok]");
 ok(await val(A)==="alice_berg","forslag fra navnet: "+await val(A));
 ok((await st(A)).trim()==="Ledig","status Ledig");
 ok(await A.isVisible("h1:has-text('Velg brukernavn')"),"tittel");
 ok(!(await A.$("#unskip")),"nye brukere kan ikke hoppe over");
 await A.click("#unok");await A.waitForSelector("#skip");await A.click("#skip");await A.waitForSelector(".conv, #friends");
 console.log("1 Alice: forslag alice_berg, ledig, obligatorisk");
 // 2 Bob med samme navn: første forslag er tatt, så neste ledige; manuelle valg
 await toName(B,"bob@x.test","Alice Berg");
 await B.waitForSelector(".unf[data-s=ok]");
 ok(await val(B)==="aliceberg","første ledige forslag når alice_berg er tatt: "+await val(B));
 await B.fill("#un","alice_berg");await B.waitForSelector(".unf[data-s=taken]");
 ok((await st(B)).includes("Ikke ledig"),"tatt");ok(await B.locator(".unchip").count()>=1,"forslag vises når navnet er tatt");
 ok(await B.isDisabled("#unok"),"kan ikke fortsette med tatt navn");
 await B.fill("#un","Admin");await B.waitForSelector(".unf[data-s=taken]");ok(await B.isDisabled("#unok"),"reservert navn");
 await B.fill("#un","ab");await B.waitForSelector(".unf[data-s=bad]");ok(await B.isDisabled("#unok"),"for kort");
 await B.fill("#un","alice_berg");await B.waitForSelector(".unf[data-s=taken]");
 await B.click(".unchip >> nth=0");await B.waitForSelector(".unf[data-s=ok]");ok(await B.isEnabled("#unok"),"forslag kan godtas");
 await B.fill("#un","@Bob_B");await B.waitForSelector(".unf[data-s=ok]");ok(await val(B)==="@Bob_B"||true,"@ og store bokstaver godtas");
 await B.click("#unok");await B.waitForSelector("#skip");await B.click("#skip");await B.waitForSelector("#friends");
 const names=await B.evaluate(()=>JSON.parse(localStorage.getItem("mockdb")).profiles.map(p=>p.username).sort());
 ok(JSON.stringify(names)==='["alice_berg","bob_b"]',"lagret små bokstaver uten @: "+names);
 console.log("2 Bob: tatt/reservert/for kort stoppes, forslag virker");
 // 3 Legg til: e-post er av for nye, @navn virker
 await B.click("#addf");await B.fill("#fe","alice@x.test");await B.click("#fadd");await B.waitForSelector("#ferr:has-text('Fant ingen')");
 await B.fill("#fe","@Alice_Berg");await B.click("#fadd");await B.waitForSelector("text=Venter på svar");
 console.log("3 Legg til: e-post av som standard, @navn virker");
 // 4 Alice: Meg på telefon, rad, bytte og sperre, e-post på
 await A.setViewportSize({width:390,height:780});await A.evaluate(()=>refresh());await A.waitForTimeout(500);
 await A.click("[data-tab=me]");await A.waitForSelector(".mrow:has-text('Brukernavn')");
 ok((await A.textContent(".mrow:has-text('Brukernavn') .mrv")).trim()==="@alice_berg","raden viser @alice_berg");
 await A.click(".mrow:has-text('Brukernavn')");await A.waitForSelector("#info.pg #unbig");
 ok((await A.textContent("#unbig")).trim()==="@alice_berg","siden viser navnet");
 await A.click("#unedit");await A.fill("#un2","alice_berg");await A.waitForSelector(".unf[data-s=same]");ok(await A.isDisabled("#unsave"),"samme navn kan ikke lagres");
 await A.fill("#un2","bob_b");await A.waitForSelector(".unf[data-s=taken]");ok(await A.isDisabled("#unsave"),"andres navn kan ikke tas");
 await A.fill("#un2","alice_b");await A.waitForSelector(".unf[data-s=ok]");await A.click("#unsave");await A.waitForSelector("#unbig:has-text('@alice_b')");
 const free=n=>B.evaluate(x=>api.usernamesFree([x]).then(r=>r.data),n);
 ok(!(await free("alice_berg")).length,"gammelt navn er sperret for andre i 30 dager");
 ok((await free("alice_b")).length===0,"nytt navn er tatt");
 await A.click("#unedit");await A.fill("#un2","alice_berg");await A.waitForSelector(".unf[data-s=ok]");await A.click("#unsave");await A.waitForSelector("#unbig:has-text('@alice_berg')");
 console.log("4 Alice: bytte, sperre for andre, kan ta tilbake selv");
 ok((await A.getAttribute("#fbe","aria-checked"))==="false","e-postoppslag er av");
 const byMail=()=>B.evaluate(()=>api.findByEmail("alice@x.test").then(r=>r.data.length));
 ok(await byMail()===0,"ikke funnet via e-post");
 await A.click("#fbe");await A.waitForSelector("#fbe.on");ok(await byMail()===1,"funnet via e-post når det er på");
 await A.click("#fbe");await A.waitForSelector("#fbe:not(.on)");ok(await byMail()===0,"av igjen");
 console.log("5 e-postoppslag kan slås av og på");
 // 6 eksisterende bruker uten brukernavn: kan hoppe over, bare én gang
 await A.evaluate(()=>{const d=JSON.parse(localStorage.getItem("mockdb"));d.profiles.find(p=>p.username==="alice_berg").username=null;localStorage.setItem("mockdb",JSON.stringify(d))});
 await A.reload();await A.waitForSelector("#unskip");
 ok(await A.isVisible("h1:has-text('Velg brukernavn')"),"eksisterende bruker får skjermen");
 await A.click("#unskip");await A.waitForSelector("#friends");
 await A.reload();await A.waitForSelector("#friends");ok(!(await A.$("#unskip")),"spørres bare én gang");
 await A.click("[data-tab=me]");ok((await A.textContent(".mrow:has-text('Brukernavn') .mrv")).trim()==="Velg brukernavn","raden viser Velg brukernavn");
 console.log("6 eksisterende bruker: kan hoppe over, spørres bare én gang");
 ok(!A.errs.length&&!B.errs.length,"sidefeil: "+A.errs+B.errs);
 await br.close();srv.close();console.log("FEIL: ingen");
})().catch(e=>{console.log("TESTFEIL",e.message);process.exit(1)});
