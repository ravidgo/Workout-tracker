/**
 * SET private backup v1.7. Standalone Apps Script with Sheets API and drive.file scope.
 * Copy the provided manifest and this code, then run initializeSET.
 */
const SET_CONFIG='SET_CONFIG_V1', SET_META='SET_META_V1';
const SET_A='_SET_Backup_A',SET_B='_SET_Backup_B',SET_VIEW='SET Workouts';
const MAX_RAW=1500000;
// Create a new standalone Apps Script project with the provided appsscript.json.
// Only drive.file scope is used. This script never accepts a spreadsheet ID from a request.
function makeKey_(){return (Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'').toLowerCase()}
function initializeSET(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const p=PropertiesService.getScriptProperties();
    if(p.getProperty(SET_CONFIG))throw Error('Already initialized. Use rotateSETKey to replace the key.');
    const ss=Sheets.Spreadsheets.create({properties:{title:'SET — Private workout backup'},sheets:[
      {properties:{sheetId:10,title:SET_VIEW,gridProperties:{rowCount:1000,columnCount:7,frozenRowCount:1}}},
      {properties:{sheetId:11,title:SET_A,hidden:true,gridProperties:{rowCount:100,columnCount:1}}},
      {properties:{sheetId:12,title:SET_B,hidden:true,gridProperties:{rowCount:100,columnCount:1}}}
    ]});
    const key=makeKey_();
    p.setProperty(SET_CONFIG,JSON.stringify({sheetId:ss.spreadsheetId,keyHash:hash_(key),enabled:true}));
    writeRows_(ss.spreadsheetId,SET_VIEW,[['Date','Workout','Exercise','Weight kg','Set','Reps','Status']],7);
    console.log('Private spreadsheet: '+ss.spreadsheetUrl);
    console.log('SET private connection key (save privately; displayed once): '+key);
  }finally{lock.releaseLock()}
}
function rotateSETKey(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty(SET_CONFIG)||'null');
    if(!cfg||!cfg.keyHash)throw Error('Initialize a new v1.7 project first.');
    const key=makeKey_();cfg.keyHash=hash_(key);cfg.enabled=true;
    delete cfg.secret;p.setProperty(SET_CONFIG,JSON.stringify(cfg));
    console.log('New private key (save privately; previous key revoked): '+key);
  }finally{lock.releaseLock()}
}
function disableSET(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty(SET_CONFIG)||'null');
    if(cfg){cfg.enabled=false;p.setProperty(SET_CONFIG,JSON.stringify(cfg))}
  }finally{lock.releaseLock()}
}
function json_(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON)}
function doGet(){return ContentService.createTextOutput('SET backup endpoint. Use the app to connect.')}
function eq_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('')}
function meta_(p){return JSON.parse(p.getProperty(SET_META)||'null')||{revision:0,slot:null,op:null,hash:null,savedAt:null}}
function safeCell_(v){if(typeof v==='number')return v;if(v==null)return '';const s=String(v).slice(0,1000);return s}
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
const TAB_IDS={'SET Workouts':10,'_SET_Backup_A':11,'_SET_Backup_B':12};
function tabRange_(tab){if(!Object.prototype.hasOwnProperty.call(TAB_IDS,tab))throw Error('tab');return "'"+tab+"'!A1:"+(tab===SET_VIEW?'G':'A')}
function writeRows_(id,tab,rows,cols){
  if(!Object.prototype.hasOwnProperty.call(TAB_IDS,tab))throw Error('tab');
  const sheets=Sheets.Spreadsheets.get(id,{fields:'sheets(properties(sheetId,gridProperties(rowCount)))'}).sheets;
  const sheet=sheets.find(x=>x.properties.sheetId===TAB_IDS[tab]);if(!sheet)throw Error('missing tab');
  const count=sheet.properties.gridProperties.rowCount;
  const req=[];
  if(count<rows.length)req.push({appendDimension:{sheetId:TAB_IDS[tab],dimension:'ROWS',length:rows.length-count}});
  // UpdateCells with an explicit range clears stale cells atomically. Use literal strings, not formulas.
  req.push({updateCells:{range:{sheetId:TAB_IDS[tab],startRowIndex:0,endRowIndex:Math.max(count,rows.length),startColumnIndex:0,endColumnIndex:cols},rows:rows.map(row=>({values:row.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:String(v??'')}}))})),fields:'userEnteredValue'}});
  Sheets.Spreadsheets.batchUpdate({requests:req},id);
}
function writeBackup_(id,slot,raw){
  const encoded=Utilities.base64Encode(raw,Utilities.Charset.UTF_8);
  const chunks=[];for(let i=0;i<encoded.length;i+=30000)chunks.push(['b64:'+encoded.slice(i,i+30000)]);
  writeRows_(id,slot,chunks,1);
}
function readBackup_(id,meta){
  if(!meta.revision)return null;
  if(meta.slot!==SET_A&&meta.slot!==SET_B)throw Error('slot');
  const encoded=(Sheets.Spreadsheets.Values.get(id,tabRange_(meta.slot)).values||[]).map(r=>{if(typeof r[0]!=='string'||!r[0].startsWith('b64:'))throw Error('chunk');return r[0].slice(4)}).join('');
  const raw=Utilities.newBlob(Utilities.base64Decode(encoded)).getDataAsString('UTF-8');
  if(hash_(raw)!==meta.hash)throw Error('integrity');
  return raw;
}
function doPost(e){
  let b,nonce=null;
  try{const raw=e&&e.postData&&e.postData.contents;if(!raw||raw.length>MAX_RAW*2+20000)return json_({ok:false,error:'SIZE',nonce:null});b=JSON.parse(raw);nonce=typeof b.nonce==='string'?b.nonce.slice(0,80):null}catch{return json_({ok:false,error:'FORMAT',nonce:null})}
  const respond=v=>json_(Object.assign({nonce},v));
  const props=PropertiesService.getScriptProperties();
  const authenticate=()=>{const cfg=JSON.parse(props.getProperty(SET_CONFIG)||'null');return cfg&&cfg.enabled===true&&/^[a-f0-9]{64}$/.test(b.secret||'')&&eq_(hash_(b.secret),cfg.keyHash)?cfg:null};
  if(!authenticate())return respond({ok:false,error:'AUTH'});
  if(!['ping','push','pull'].includes(b.action))return respond({ok:false,error:'ACTION'});
  const lock=LockService.getScriptLock();if(!lock.tryLock(15000))return respond({ok:false,error:'BUSY'});
  try{
    const cfg=authenticate();if(!cfg)return respond({ok:false,error:'AUTH'});
    const meta=meta_(props);
    if(b.action==='ping')return respond({ok:true,revision:meta.revision,savedAt:meta.savedAt,protocol:17});
    const ss=cfg.sheetId;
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
    writeRows_(ss,SET_VIEW,rows_(v),7);
    props.setProperty(SET_META,JSON.stringify(next));
    return respond(Object.assign({ok:true},next));
  }catch(err){console.error('SET backup operation failed');return respond({ok:false,error:'SERVER'})}finally{lock.releaseLock()}
}
