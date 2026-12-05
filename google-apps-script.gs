/**
 * SET private Google Sheets backup.
 * Create a new private spreadsheet. Extensions > Apps Script; paste this file.
 * Run initializeSET once, then deploy Web app, Execute as Me, access Anyone.
 * Copy the generated private key from Execution log. Never share it.
 */
const SET_CONFIG='SET_CONFIG_V1', SET_META='SET_META_V1';
const SET_A='_SET_Backup_A',SET_B='_SET_Backup_B',SET_VIEW='SET Workouts';
const MAX_RAW=1500000;
function initializeSET(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const p=PropertiesService.getScriptProperties();
    let cfg=JSON.parse(p.getProperty(SET_CONFIG)||'null');
    if(!cfg){
      const ss=SpreadsheetApp.getActiveSpreadsheet();
      if(!ss)throw Error('Open Apps Script from a new Google spreadsheet.');
      [SET_A,SET_B,SET_VIEW].forEach(n=>{if(ss.getSheetByName(n))throw Error('Reserved sheet name exists. Use a new spreadsheet.')});
      ss.insertSheet(SET_VIEW).getRange(1,1,1,7).setValues([['Date','Workout','Exercise','Weight kg','Set','Reps','Status']]);
      ss.insertSheet(SET_A).hideSheet();ss.insertSheet(SET_B).hideSheet();
      cfg={sheetId:ss.getId(),secret:(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'').toLowerCase()};
      p.setProperty(SET_CONFIG,JSON.stringify(cfg));
    }
    console.log('SET private connection key (do not share): '+cfg.secret);
  }finally{lock.releaseLock()}
}
function json_(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON)}
function doGet(){return ContentService.createTextOutput('SET backup endpoint. Use the app to connect.')}
function eq_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('')}
function meta_(p){return JSON.parse(p.getProperty(SET_META)||'null')||{revision:0,slot:null,op:null,hash:null,savedAt:null}}
function safeCell_(v){if(typeof v==='number')return v;if(v==null)return '';const s=String(v).slice(0,1000);return /^[\s]*[=+@-]/.test(s)?"'"+s:s}
function validate_(v){
  if(!v||!Array.isArray(v.history)||!v.drafts||!v.ex||!v.plans||!v.plans[v.plan])throw Error('state');
  const validWeight=w=>w===null||typeof w==='number'&&isFinite(w)&&w>=0;
  const validReps=r=>Array.isArray(r)&&r.length<=100&&r.every(n=>n===null||Number.isInteger(n)&&n>=1&&n<=999);
  const validId=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(v.ex,id)&&Array.isArray(v.ex[id])&&typeof v.ex[id][0]==='string';
  v.history.forEach(h=>{if(!h||typeof h.plan!=='string'||!(h.date===null||typeof h.date==='string')||!Array.isArray(h.items))throw Error('history');h.items.forEach(x=>{if(!validId(x.id)||!validWeight(x.w)||!validReps(x.reps))throw Error('item')})});
  Object.keys(v.drafts).forEach(plan=>{const d=v.drafts[plan];if(!d||typeof d!=='object')throw Error('draft');Object.keys(d).forEach(id=>{const x=d[id];if(!validId(id)||!validWeight(x.w)||!validReps(x.reps)||!Array.isArray(x.done)||x.done.length!==x.reps.length||!x.done.every(b=>typeof b==='boolean'))throw Error('draft item')})});
  return v;
}
function rows_(v){
  const rows=[['Date','Workout','Exercise','Weight kg','Set','Reps','Status']];
  function add(date,plan,id,w,reps,kind){let count=0;reps.forEach((r,i)=>{if(r!==null){rows.push([date,plan,v.ex[id][0],w,i+1,r,kind].map(safeCell_));count++}});if(!count&&w!==null&&kind!=='Draft')rows.push([date,plan,v.ex[id][0],w,'','',kind].map(safeCell_))}
  v.history.forEach(h=>h.items.forEach(x=>add(h.date||'',h.plan,x.id,x.w,x.reps,h.date?'Completed':'Historical')));
  Object.keys(v.drafts).forEach(plan=>Object.keys(v.drafts[plan]).forEach(id=>{const x=v.drafts[plan][id];add('',plan,id,x.w,x.reps.map((r,i)=>x.done[i]?r:null),'Draft')}));
  return rows;
}
function writeRows_(sheet,rows,cols){if(sheet.getMaxRows()<rows.length)sheet.insertRowsAfter(sheet.getMaxRows(),rows.length-sheet.getMaxRows());sheet.clearContents();sheet.getRange(1,1,rows.length,cols).setValues(rows)}
function writeBackup_(ss,slot,raw){
  const sheet=ss.getSheetByName(slot);
  const encoded=Utilities.base64Encode(raw,Utilities.Charset.UTF_8);
  const chunks=[];for(let i=0;i<encoded.length;i+=30000)chunks.push(['b64:'+encoded.slice(i,i+30000)]);
  writeRows_(sheet,chunks,1);SpreadsheetApp.flush();
}
function readBackup_(ss,meta){
  if(!meta.revision)return null;
  const sheet=ss.getSheetByName(meta.slot);
  const encoded=sheet.getRange(1,1,sheet.getLastRow(),1).getValues().map(r=>{if(typeof r[0]!=='string'||!r[0].startsWith('b64:'))throw Error('chunk');return r[0].slice(4)}).join('');
  const raw=Utilities.newBlob(Utilities.base64Decode(encoded)).getDataAsString('UTF-8');
  if(hash_(raw)!==meta.hash)throw Error('integrity');
  return raw;
}
function doPost(e){
  let b,nonce=null;
  try{const raw=e&&e.postData&&e.postData.contents;if(!raw||raw.length>MAX_RAW*2+20000)return json_({ok:false,error:'SIZE',nonce:null});b=JSON.parse(raw);nonce=typeof b.nonce==='string'?b.nonce.slice(0,80):null}catch{return json_({ok:false,error:'FORMAT',nonce:null})}
  const respond=v=>json_(Object.assign({nonce},v));
  const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty(SET_CONFIG)||'null');
  if(!cfg||!eq_(String(b.secret||''),cfg.secret))return respond({ok:false,error:'AUTH'});
  if(!['ping','push','pull'].includes(b.action))return respond({ok:false,error:'ACTION'});
  const lock=LockService.getScriptLock();if(!lock.tryLock(15000))return respond({ok:false,error:'BUSY'});
  try{
    const meta=meta_(props);
    if(b.action==='ping')return respond({ok:true,revision:meta.revision,savedAt:meta.savedAt});
    const ss=SpreadsheetApp.openById(cfg.sheetId);
    if(b.action==='pull')return respond({ok:true,revision:meta.revision,raw:readBackup_(ss,meta),hash:meta.hash,savedAt:meta.savedAt});
    if(typeof b.op!=='string'||!/^[a-f0-9-]{36}$/i.test(b.op)||!Number.isInteger(b.revision)||b.revision<0||typeof b.raw!=='string'||b.raw.length>MAX_RAW||typeof b.hash!=='string')return respond({ok:false,error:'FORMAT'});
    if(b.op===meta.op&&b.hash===meta.hash&&b.revision+1===meta.revision)return respond(Object.assign({ok:true},meta));
    if(b.revision!==meta.revision)return respond({ok:false,error:'CONFLICT',revision:meta.revision});
    if(hash_(b.raw)!==b.hash)return respond({ok:false,error:'INTEGRITY'});
    let v;try{v=validate_(JSON.parse(b.raw))}catch{return respond({ok:false,error:'FORMAT'})}
    const slot=meta.slot===SET_A?SET_B:SET_A;
    writeBackup_(ss,slot,b.raw);
    const next={revision:meta.revision+1,slot,op:b.op,hash:b.hash,savedAt:new Date().toISOString()};
    if(readBackup_(ss,next)!==b.raw)throw Error('verify');
    writeRows_(ss.getSheetByName(SET_VIEW),rows_(v),7);SpreadsheetApp.flush();
    props.setProperty(SET_META,JSON.stringify(next));
    return respond(Object.assign({ok:true},next));
  }catch(err){console.error('SET backup operation failed');return respond({ok:false,error:'SERVER'})}finally{lock.releaseLock()}
}
