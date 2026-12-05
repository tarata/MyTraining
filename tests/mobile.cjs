
const { chromium, webkit } = require('playwright');
const { strict: assert } = require('node:assert');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
(async()=>{
 for(const [engine,path] of [[chromium,'app/src/main/assets/index.html'],[webkit,'ios/RUOSS/index.html']]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({viewport:{width:360,height:780},timezoneId:'Europe/Rome'});
   const errors=[];
   const guided=path.startsWith('app/');
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(resolve(path)).href);
   await page.evaluate(()=>{
    window.calls=[];
    window.Android=new Proxy({}, {get:(_,key)=>(...args)=>window.calls.push([key,...args])});
   });
   const click=async text=>{try{await page.getByRole('button',{name:text,exact:true}).click({timeout:8000})}catch(e){console.error('UI failure',text,await page.evaluate(()=>({body:document.body.className,main:document.querySelector('#main')?.innerText,dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.innerText),errors:document.querySelector('#status')?.textContent})),errors);throw e}};
   const menu=async text=>{if(guided){const target={Storico:'H',Progressi:'P',Schede:'S'}[text];await page.locator('#bottomNav button[data-view="'+target+'"]').click();await page.waitForFunction(v=>view===v,target);await page.locator('#main h2').waitFor({state:'visible'});assert.match(await page.locator('#main h2').innerText(),new RegExp(text));}else{await page.locator('#toolsMenu summary').click();await click(text)}};
   if(guided){assert(await page.locator('#startWorkout').isDisabled());assert.match(await page.locator('#guide').innerText(),/Seleziona/);for(const day of ['A','B','C']){await page.locator('#nav button').nth(['A','B','C'].indexOf(day)).click();assert(!(await page.locator('#startWorkout').isDisabled()));assert.match(await page.locator('#guide').innerText(),/Inizia/);}}
   await menu('Schede');if(guided)await click('Gestisci Schede');
   await click('Scarica Template');
   await page.evaluate(()=>importPlan(calls.at(-1)[3]));
   if(guided)assert.equal(await page.locator('#messageTitle').innerText(),'Scheda importata');
   await click('Chiudi');
   await click('+ Esercizio');
   await page.locator('#exerciseName').fill('Rematore test');
   await click('Salva');
   assert.equal(await page.locator('#editorStatus').innerText(),'Schede salvate.');
   await click('Condividi');
   assert.equal(await page.evaluate(()=>JSON.parse(calls.at(-1)[3]).plans.A.at(-1)[0]),'Rematore test');
   await page.reload();
   if(guided){assert(await page.locator('#startWorkout').isDisabled());await page.locator('#nav button').first().click();}
   assert(await page.evaluate(()=>plans.A.some(x=>x[0]==='Rematore test')));
   assert.equal(await page.locator('article[data-exercise] h3').filter({hasText:'Rematore test'}).count(),1);
   await menu('Schede');if(guided)await click('Gestisci Schede');await click('Reset');await click('Salva');
   await page.locator('#nav button').first().click();
   assert(await page.evaluate(()=>!plans.A.some(x=>x[0]==='Rematore test')));
   assert.equal(await page.locator('article[data-exercise] h3').filter({hasText:'Rematore test'}).count(),0);
   for(const [width,height] of [[320,568],[393,852],[844,390]]){
     await page.setViewportSize({width,height});
     const rect=await page.locator('#toolsMenu summary').boundingBox();
     assert(rect.height>=48 && rect.width>=48 && rect.x>=0 && rect.x+rect.width<=width);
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
   await page.waitForFunction(()=>el('clock').textContent!=='00:00:00');
   await page.reload();
   assert(await page.locator('#startWorkout').isDisabled());
   await click('Termina');await click('Salva sessione');
   await menu('Storico');
   assert.equal(await page.locator('.historyHead').count(),1);
   if(guided){
     await menu('Progressi');await menu('Storico');
     await click('Questa settimana');assert.equal(await page.locator('.historyHead').count(),1);await click('Elimina allenamento');await click('Elimina');
     assert.equal(await page.locator('.historyHead').count(),0);
     await page.reload();
     assert.equal(await page.evaluate(()=>s.started),0);
     assert.equal(await page.evaluate(()=>s.history.length),0);
     await page.locator('#nav button').first().click();await page.locator('#landingStartButton').click();
     await page.locator('#jumpExercise').selectOption('3');
     assert.equal(await page.locator('article[data-exercise]:visible').count(),1);assert(await page.getByRole('button',{name:'5 min',exact:true}).isVisible());
     await click('Termina');await click('Salva sessione');await menu('Storico');
     assert.equal(await page.locator('.historyHead').count(),1);
   }
   if(guided){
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
   }
   for(const label of ['Settimana scorsa','Questo mese','Mese scorso','Questa settimana'])await click(label);
   await page.evaluate(()=>{
     window.calls=[];window.Android={saveFile:(...args)=>calls.push(args)};
     for(let i=0;i<5000;i++)s.history.push({date:new Date(2021,0,1).toISOString(),day:'A',duration:60,data:{Test:[{kg:20,rep:10,done:true}]}});
     save();showHistory();
   });
   assert.equal(await page.locator('.historyHead').count(),1);
   if(guided){await page.locator('#bottomNav button[data-view="P"]').click();assert.equal(await page.locator('#main h2').innerText(),'Progressi');await click('Esporta');}else{await menu('Progressi');await click('Esporta');}
   assert.equal(await page.evaluate(()=>calls.at(-1)[2].split('\r\n').length),5001);
   if(guided){const result=await page.evaluate(()=>{const csv=calls.at(-1)[2];const before=s.history.length;importProgress(csv);const unchanged=s.history.length===before;const success=el('messageTitle').textContent==='Importazione completata';el('message').close();return unchanged&&success;});assert(result,'CSV reimport must not duplicate sessions');}
   assert(await page.evaluate(()=>{
    const max={}; for(const d of ['A','B','C'])max[d]=Array.from({length:50},(_,i)=>['E'+i,30,'6–8',3600,'',0]);
    validate(max);max.C[0][2]='xx';try{validate(max);return false}catch{}
    const [a,b]=periodBounds(1,new Date(2026,0,1));
    return a.getDate()===22&&b.getDate()===29&&a.getMonth()===11&&document.documentElement.scrollWidth<=innerWidth;
   }));
   assert.deepEqual(errors,[]);await page.close();
   console.log(path+' passed: editor, history, CSV, 5000 sessions and 150 exercises');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
