const $ = id => document.getElementById(id);
const KEY='kintai_records_v1', SETTINGS='kintai_settings_v1';
let records = load(KEY, []);
let settings = load(SETTINGS, {salary:370000,dailyHours:8});
function load(k, fallback){try{return JSON.parse(localStorage.getItem(k)) ?? fallback}catch{return fallback}}
function persist(){localStorage.setItem(KEY,JSON.stringify(records));localStorage.setItem(SETTINGS,JSON.stringify(settings))}
function pad(n){return String(n).padStart(2,'0')}
function localDate(){const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
function minutes(t){if(!t)return null;const [h,m]=t.split(':').map(Number);return h*60+m}
function calc(r){let a=minutes(r.start),b=minutes(r.end);if(a===null||b===null||a===b)return 0;if(b<a)b+=1440;return Math.max(0,b-a-Math.max(0,Number(r.breakMin)||0))}
function fmt(m){return `${Math.floor(m/60)}時間${pad(m%60)}分`}
function yen(n){return Number(n||0).toLocaleString('ja-JP')+'円'}
function selected(){return $('month').value}
function refreshPreview(){let r={start:$('start').value,end:$('end').value,breakMin:$('breakMin').value};$('preview').textContent=fmt(calc(r))}
function render(){
 const month=selected(), list=records.filter(r=>r.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date));
 const total=list.reduce((s,r)=>s+calc(r),0), standard=Math.max(1,Number(settings.dailyHours)||8)*60;
 const ot=list.reduce((s,r)=>s+Math.max(0,calc(r)-standard),0);
 $('days').textContent=list.length+'日';$('total').textContent=fmt(total);$('overtime').textContent=fmt(ot);
 $('salaryView').textContent=yen(settings.salary);$('recordCount').textContent=list.length+'件';
 $('salary').value=settings.salary;$('dailyHours').value=settings.dailyHours;
 $('records').innerHTML='';
 if(!list.length){$('records').textContent='この月の記録はありません。';return}
 list.forEach(r=>{
  const div=document.createElement('div');div.className='entry';
  const top=document.createElement('div');top.className='entrytop';
  const strong=document.createElement('strong');strong.textContent=r.date;
  const pill=document.createElement('span');pill.className='pill';pill.textContent=fmt(calc(r));
  top.append(strong,pill);
  const meta=document.createElement('div');meta.className='muted';meta.textContent=`${r.start}〜${r.end} ／ 休憩 ${r.breakMin}分${r.note?' ／ '+r.note:''}`;
  const del=document.createElement('button');del.className='danger';del.textContent='削除';del.style.marginTop='8px';
  del.addEventListener('click',()=>{if(confirm(`${r.date}の記録を削除しますか？`)){records=records.filter(x=>x.date!==r.date);persist();render()}});
  div.append(top,meta,del);$('records').append(div);
 });
}
$('workDate').value=localDate();$('month').value=localDate().slice(0,7);
$('save').addEventListener('click',()=>{
 const date=$('workDate').value,start=$('start').value,end=$('end').value,breakMin=Number($('breakMin').value);
 if(!date||!start||!end||start===end||!Number.isFinite(breakMin)||breakMin<0){alert('日付・出退勤時刻・休憩時間を確認してください。');return}
 const item={date,start,end,breakMin,note:$('note').value.trim()};
 records=records.filter(r=>r.date!==date);records.push(item);persist();$('month').value=date.slice(0,7);render();alert('勤務記録を保存しました。');
});
['start','end','breakMin'].forEach(id=>$(id).addEventListener('input',refreshPreview));
$('month').addEventListener('change',render);
['salary','dailyHours'].forEach(id=>$(id).addEventListener('change',()=>{settings.salary=Math.max(0,Number($('salary').value)||0);settings.dailyHours=Math.max(1,Number($('dailyHours').value)||8);persist();render()}));
function download(name,content,type){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('csv').addEventListener('click',()=>{
 const rows=[['日付','出勤','退勤','休憩(分)','実働(分)','備考'],...records.sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.date,r.start,r.end,r.breakMin,calc(r),r.note||''])];
 const csv='\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
 download('勤怠記録.csv',csv,'text/csv;charset=utf-8');
});
$('json').addEventListener('click',()=>download('勤怠バックアップ.json',JSON.stringify({records,settings},null,2),'application/json'));
$('restore').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 try{const data=JSON.parse(await file.text());if(!Array.isArray(data.records))throw Error();if(!confirm('現在の記録をバックアップ内容で置き換えますか？'))return;records=data.records;settings=data.settings||settings;persist();render();alert('復元しました。')}catch{alert('バックアップファイルを読み込めませんでした。')}
 e.target.value='';
});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
refreshPreview();render();