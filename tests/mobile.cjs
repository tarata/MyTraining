
const { chromium, webkit } = require('playwright');
const { strict: assert } = require('node:assert');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
(async()=>{
 const engines = process.argv.includes('--webkit') ? [webkit] : [chromium, webkit];
 const path = 'app/src/main/assets/index.html';
 for(const engine of engines){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({viewport:{width:360,height:780},timezoneId:'Europe/Rome'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(resolve(path)).href);
   await page.evaluate(()=>{
    window.calls=[];
    window.Android=new Proxy({}, {get:(_,key)=>(...args)=>window.calls.push([key,...args])});
   });
   const click=async text=>{try{await page.getByRole('button',{name:text,exact:true}).click({timeout:8000})}catch(e){console.error('UI failure',text,await page.evaluate(()=>({body:document.body.className,main:document.querySelector('#main')?.innerText,dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.innerText),errors:document.querySelector('#status')?.textContent})),errors);throw e}};
   const menu=async text=>{const target={Storico:'H',Progressi:'P',Schede:'S'}[text];await page.locator('#bottomNav button[data-view="'+target+'"]').click();await page.waitForFunction(v=>view===v,target);await page.locator('#main h2').waitFor({state:'visible'});assert.match(await page.locator('#main h2').innerText(),new RegExp(text));};
   assert(await page.locator('#startWorkout').isDisabled());assert.match(await page.locator('#guide').innerText(),/Seleziona/);for(const day of ['A','B','C']){await page.locator('#nav button').nth(['A','B','C'].indexOf(day)).click();assert(!(await page.locator('#startWorkout').isDisabled()));assert.match(await page.locator('#guide').innerText(),/Inizia/);}
   await menu('Schede');await click('Gestisci Schede');
   await click('Scarica Template');
   await page.evaluate(()=>importPlan(calls.at(-1)[3]));
   assert.equal(await page.locator('#messageTitle').innerText(),'Scheda importata');
   await click('Chiudi');
   await click('+ Esercizio');
   await page.locator('#exerciseName').fill('Rematore test');
   await click('Salva');
   assert.equal(await page.locator('#editorStatus').innerText(),'Schede salvate.');
   await click('Condividi');
   assert.equal(await page.evaluate(()=>JSON.parse(calls.at(-1)[3]).plans.A.at(-1)[0]),'Rematore test');
   await page.reload();
   assert(await page.locator('#startWorkout').isDisabled());await page.locator('#nav button').first().click();
   assert(await page.evaluate(()=>plans.A.some(x=>x[0]==='Rematore test')));
   assert.equal(await page.locator('article[data-exercise] h3').filter({hasText:'Rematore test'}).count(),1);
   await menu('Schede');await click('Gestisci Schede');await click('Reset');await click('Salva');
   await page.locator('#nav button').first().click();
   assert(await page.evaluate(()=>!plans.A.some(x=>x[0]==='Rematore test')));
   assert.equal(await page.locator('article[data-exercise] h3').filter({hasText:'Rematore test'}).count(),0);
   for(const [width,height] of [[320,568],[393,852],[844,390]]){
     await page.setViewportSize({width,height});
     const rect=await page.locator('#toolsMenu summary').boundingBox();
     assert(rect.height>=48 && rect.width>=48 && rect.x>=0 && rect.x+rect.width<=width);
     const logo=await page.locator('.brandbar h1').boundingBox();
     assert(logo.x+logo.width<=rect.x, 'Il menu deve stare a destra del logo, senza sovrapporsi');
     await page.locator('#toolsMenu summary').click();
     const dropdown=await page.locator('.menuItems').boundingBox();
     assert(dropdown.x>=0 && dropdown.x+dropdown.width<=width && dropdown.y>=logo.y+logo.height);
     await page.locator('#toolsMenu summary').click();
     await menu('Storico');
     await page.locator('#nav button').first().click();
   }
   await page.setViewportSize({width:360,height:780});
   const feedback=await page.evaluate(()=>{
     let tones=0;
     const play=playStartTone;
     playStartTone=()=>{tones++;play()};
     const button=el('startWorkout');
     (el('landingStartButton')||button).click();
     const timestamp=s.started;
     for(let i=0;i<200;i++)button.click();
     return {tones,started:timestamp===s.started && timestamp>0,label:button.textContent,disabled:button.disabled,status:el('status').textContent};
   });
   assert.deepEqual(feedback,{tones:1,started:true,label:'In corso',disabled:true,status:'SESSIONE IN CORSO · A'});
   const warmup=page.locator('.warmup');
   assert(await warmup.isVisible());
   const card=page.locator('article[data-exercise]').first();
   assert.notEqual(await warmup.evaluate(e=>getComputedStyle(e).backgroundColor),
                   await card.evaluate(e=>getComputedStyle(e).backgroundColor));
   const demo=page.getByRole('dialog',{name:'Trazione libera'});
   const demoButton=card.getByRole('button',{name:'Guarda esecuzione'});
   assert.equal(await page.evaluate(()=>el('exerciseDemoPlayer').hasAttribute('src')),false);
   const demos=await page.evaluate(()=>Object.values(originalPlans).flat().map(([name])=>exerciseDemos.get(name)));
   assert(demos.every(Boolean));
   assert.equal(new Set(demos).size,27);
   const savedBeforeDemo=await page.evaluate(()=>localStorage.getItem('training'));
   await demoButton.click();
   assert(await demo.isVisible());
   const video=demo.locator('video');
   assert.match(await video.getAttribute('src'),/exercise-videos[\/]RUOSS-Trazione-libera\.mp4$/);
   const canPlayMp4=await video.evaluate(e=>Boolean(e.canPlayType('video/mp4; codecs="avc1.64001f"')));
   if(canPlayMp4){
     await page.waitForFunction(()=>el('exerciseDemoPlayer').readyState>=1);
     assert((await video.evaluate(e=>e.duration))>5);
   }
   await click('Chiudi video');
   await page.waitForFunction(()=>!el('exerciseDemoPlayer').hasAttribute('src'));
   assert.equal(await page.evaluate(()=>localStorage.getItem('training')),savedBeforeDemo);
   await page.waitForFunction(()=>el('clock').textContent!=='00:00:00');
   await page.reload();
   assert(await page.locator('#startWorkout').isDisabled());
   await click('Termina');await click('Salva sessione');
   await menu('Storico');
   assert.equal(await page.locator('.historyHead').count(),1);
   await menu('Progressi');await menu('Storico');
   await click('Questa settimana');assert.equal(await page.locator('.historyHead').count(),1);await click('Elimina allenamento');await click('Elimina');
   assert.equal(await page.locator('.historyHead').count(),0);
   await page.reload();
   assert.equal(await page.evaluate(()=>s.started),0);
   assert.equal(await page.evaluate(()=>s.history.length),0);
   await page.locator('#nav button').first().click();await page.locator('#landingStartButton').click();
   await page.locator('#jumpExercise').selectOption('3');
   assert.equal(await page.locator('article[data-exercise]:visible').count(),1);
   await menu('Progressi');
   await page.getByRole('button',{name:'Home',exact:true}).click();
   assert.equal(await page.locator('#jumpExercise').inputValue(),'3');
   await page.reload();
   assert.equal(await page.locator('#jumpExercise').inputValue(),'3');
   await page.locator('#jumpExercise').selectOption('-1');
   await page.reload();
   assert.equal(await page.locator('#jumpExercise').inputValue(),'-1');
   await page.locator('#jumpExercise').selectOption('3');
   const sets=await page.evaluate(()=>plans.A[3][1]);
   for(let j=0;j<sets;j++){
     await page.locator('#rp3_'+j).fill('8');
     await page.locator('[data-exercise="3"] .setrow').nth(j).getByRole('button').click();
   }
   assert.equal(await page.locator('[data-exercise="3"] .exerciseCheck').count(),1);
   assert.match(await page.locator('#jumpExercise option[value="3"]').textContent(),/✓/);
   await page.locator('#jumpExercise').selectOption('0');
   await page.locator('#rp0_0').fill('9');
   await page.reload();
   assert.equal(await page.evaluate(()=>s.draft[plans.A[3][0]].filter(x=>x?.done).length),sets);
   assert.equal(await page.locator('#rp0_0').inputValue(),'9');
   await page.locator('#jumpExercise').selectOption('3');
   const lastSet=page.locator('[data-exercise="3"] .setrow').last().getByRole('button');
   await lastSet.click();
   assert.equal(await page.locator('[data-exercise="3"] .exerciseCheck').count(),0);
   await lastSet.click();
   assert.equal(await page.locator('[data-exercise="3"] .exerciseCheck').count(),1);
   await page.evaluate(()=>rest(plans.A[3][0],3600));
   for(const [width,height] of [[568,320],[844,390],[360,780]]){
     await page.setViewportSize({width,height});
     assert(await page.locator('#rest').evaluate(timer=>{
       const range=document.createRange();
       range.selectNodeContents(timer);
       const text=range.getBoundingClientRect();
       const frame=timer.parentElement.getBoundingClientRect();
       return text.left>=frame.left&&text.right<=frame.right&&text.top>=frame.top
         &&text.bottom<=frame.bottom&&document.documentElement.scrollWidth<=innerWidth;
     }));
   }
   const failed=await page.evaluate(()=>{
     const before=localStorage.getItem('training');
     const active=s;
     const write=Storage.prototype.setItem;
     let cancellations=0;
     window.Android={cancelRest:()=>cancellations++};
     Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')};
     try{saveFinish()}finally{Storage.prototype.setItem=write}
     return s===active&&s.started>0&&s.end>Date.now()&&focusIndex===3
       &&localStorage.getItem('training')===before&&cancellations===0;
   });
   assert(failed);
   assert.equal(await page.locator('#messageTitle').textContent(),'Salvataggio non riuscito');
   await click('Chiudi');
   await click('Termina');await click('Salva sessione');
   await page.evaluate(()=>{for(let i=0;i<200;i++)saveFinish()});
   await page.reload();
   assert.deepEqual(await page.evaluate(()=>[s.started,s.end,s.history.length]),[0,0,1]);
   assert.equal(await page.evaluate(()=>s.history[0].data[plans.A[3][0]].filter(x=>x.done).length),sets);
   await menu('Storico');
   assert.equal(await page.locator('.historyHead').count(),1);
   await page.locator('#toolsMenu summary').click();
   assert.deepEqual(await page.locator('#toolsMenu button').allTextContents(),['Allenamento','Offrimi un caffè','Consiglia App']);
   await page.locator('#toolsMenu summary').click();
   await page.getByRole('button',{name:'Home',exact:true}).click();
   for(const [day,color] of [['A','rgb(23, 104, 207)'],['B','rgb(23, 109, 53)'],['C','rgb(152, 80, 12)']]){
     const sheet=page.getByRole('button',{name:'Scheda '+day,exact:true});
     await sheet.click();
     assert.equal(await sheet.getAttribute('aria-pressed'),'true');
     assert.equal(await sheet.evaluate(button=>getComputedStyle(button).backgroundColor),color);
   }
   await click('Inizia Allenamento ▶');await click('5 min');
   assert.equal(await page.evaluate(()=>s.restName),'Riscaldamento');
   await click('+15 s');
   assert(await page.evaluate(()=>s.end-Date.now()>300000));
   await click('Termina');await click('Non salvare');await click('Annulla');
   assert(await page.evaluate(()=>s.started>0));
   await click('Non salvare');await click('Scarta sessione');
   await page.reload();
   assert.deepEqual(await page.evaluate(()=>[s.started,s.end,s.history.length,Object.keys(s.drafts.C).length]),[0,0,1,0]);
   await menu('Storico');
   for(const label of ['Settimana scorsa','Questo mese','Mese scorso','Questa settimana'])await click(label);
   await page.evaluate(()=>{
     window.calls=[];window.Android={saveFile:(...args)=>calls.push(args)};
     for(let i=0;i<5000;i++)s.history.push({date:new Date(2021,0,1).toISOString(),day:'A',duration:60,data:{Test:[{kg:20,rep:10,done:true}]}});
     save();showHistory();
   });
   assert.equal(await page.locator('.historyHead').count(),1);
   await menu('Progressi');await click('Esporta');
   assert.equal(await page.evaluate(()=>calls.at(-1)[2].split('\r\n').length),5001+sets);
   const result=await page.evaluate(()=>{const csv=calls.at(-1)[2];const before=s.history.length;importProgress(csv);const unchanged=s.history.length===before;const success=el('messageTitle').textContent==='Importazione completata';el('message').close();return unchanged&&success;});assert(result,'CSV reimport must not duplicate sessions');
   assert(await page.evaluate(()=>{
    const max={}; for(const d of ['A','B','C'])max[d]=Array.from({length:50},(_,i)=>['E'+i,30,'6–8',3600,'',0]);
    validate(max);max.C[0][2]='xx';try{validate(max);return false}catch{}
    const [a,b]=periodBounds(1,new Date(2026,0,1));
    return a.getDate()===22&&b.getDate()===29&&a.getMonth()===11&&document.documentElement.scrollWidth<=innerWidth;
   }));
   assert.deepEqual(errors,[]);await page.close();
   console.log(engine.name()+' passed: editor, history, CSV, 5000 sessions and 150 exercises');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
