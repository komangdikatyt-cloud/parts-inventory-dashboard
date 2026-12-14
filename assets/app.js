let DATA=null, view='combined', visibleRows=[];
const $=id=>document.getElementById(id), fmt=n=>Number(n||0).toLocaleString('id-ID',{maximumFractionDigits:2});
function config(){return {url:$('apiUrl').value.trim(),pin:$('pin').value.trim()}}
function setStatus(t,ok=false){$('connection').textContent=t;$('connection').style.background=ok?'#e9f8f0':'#fff0e5';$('connection').style.color=ok?'#087443':'#a85400'}
function jsonp(url){return new Promise((resolve,reject)=>{const cb='__partsCb'+Date.now()+'_'+Math.random().toString(36).slice(2);const s=document.createElement('script');const timer=setTimeout(()=>{delete window[cb];s.remove();reject(new Error('Waktu koneksi habis.'))},30000);window[cb]=d=>{clearTimeout(timer);delete window[cb];s.remove();resolve(d)};s.src=url+(url.includes('?')?'&':'?')+'_='+Date.now()+'&callback='+cb;s.onerror=()=>{clearTimeout(timer);delete window[cb];s.remove();reject(new Error('Tidak dapat menghubungi Apps Script. Periksa URL, deployment, dan PIN.'))};document.body.appendChild(s)})}
async function loadData(expectedUpdatedAt=null){const c=config();if(!c.url||!c.pin)throw Error('Isi URL Apps Script dan PIN administrator.');let d,lastError;const attempts=expectedUpdatedAt?6:1;for(let i=0;i<attempts;i++){try{d=await jsonp(c.url+'?action=data&pin='+encodeURIComponent(c.pin));if(d.ok===false)throw Error(d.error||'Gagal membaca data.');const actual=d.updatedAt?Date.parse(d.updatedAt):0;const expected=expectedUpdatedAt?Date.parse(expectedUpdatedAt):0;if(!expected||actual>=expected)break;if(i===attempts-1)throw Error('Upload berhasil, tetapi data terbaru belum terbaca. Coba klik Hubungkan & Muat Data sekali lagi.');}catch(err){lastError=err;if(i===attempts-1)throw err;}await new Promise(resolve=>setTimeout(resolve,1000));}if(!d)throw lastError||Error('Data tidak berhasil dimuat.');DATA=d.empty?null:d;render();setStatus(DATA?'Terhubung · data tersedia':'Terhubung · belum ada data',true);$('updatedAt').textContent=DATA?'Update: '+new Date(DATA.updatedAt).toLocaleString('id-ID'):'Belum ada data aktif';}
function render(){if(!DATA){$('kpis').innerHTML='<div class="metric"><small>Status</small><b>Belum ada data</b></div>'; $('warehouses').innerHTML='';$('rows').innerHTML='<tr><td colspan="13">Silakan upload tiga laporan pertama.</td></tr>';return;}const s=DATA.summary,ws=['Mataram','Amman','Maluk'],rec=DATA.records.filter(x=>x.soq>0);const parts=ws.reduce((a,w)=>a+s[w].parts,0),soq=ws.reduce((a,w)=>a+s[w].soqTotal,0),trans=ws.reduce((a,w)=>a+s[w].transferCandidates,0),sales=ws.reduce((a,w)=>a+s[w].salesQty,0);$('kpis').innerHTML=[['Part perlu order',parts],['Total SOQ',soq],['Kandidat transfer',trans],['Sales Qty',sales]].map(x=>`<div class="metric"><small>${x[0]}</small><b>${fmt(x[1])}</b></div>`).join('');$('warehouses').innerHTML=ws.map(w=>`<div class="wh"><b>${w}</b><div><strong>${fmt(s[w].parts)}</strong><span>part perlu order</span></div><div><b>${fmt(s[w].soqTotal)}</b><span>total SOQ</span></div><small>${fmt(s[w].transferCandidates)} kandidat transfer · Sales ${fmt(s[w].salesQty)}</small></div>`).join('');renderRows();}
function renderRows(){if(!DATA)return;let rows=DATA.records.filter(x=>x.soq>0);if(view==='combined')rows=rows.filter(x=>['Mataram','Amman'].includes(x.warehouse));else if(view!=='all')rows=rows.filter(x=>x.warehouse===view);const q=$('search').value.toLowerCase().trim();if(q)rows=rows.filter(x=>x.part.toLowerCase().includes(q)||x.name.toLowerCase().includes(q));const tf=$('transferFilter').value;if(tf==='yes')rows=rows.filter(x=>x.transferCandidate);if(tf==='no')rows=rows.filter(x=>!x.transferCandidate);rows.sort((a,b)=>a.warehouse.localeCompare(b.warehouse)||b.soq-a.soq);visibleRows=rows;$('rows').innerHTML=rows.map(x=>`<tr><td>${x.warehouse}</td><td>${esc(x.part)}</td><td>${esc(x.name)}</td><td class="num">${fmt(x.ipOnHand)}</td><td class="num">${fmt(x.ipOnOrder)}</td><td class="num">${fmt(x.free)}</td><td class="num">${fmt(x.mip)}</td><td class="num"><b>${fmt(x.soq)}</b></td><td class="num">${fmt(x.salesQty)}</td><td class="num">${fmt(x.otherFreeByWarehouse.Mataram||0)}</td><td class="num">${fmt(x.otherFreeByWarehouse.Amman||0)}</td><td class="num">${fmt(x.otherFreeByWarehouse.Maluk||0)}</td><td>${x.transferCandidate?'<span class="pill">Ada Free di gudang lain</span>':'Order supplier'}</td></tr>`).join('')||'<tr><td colspan="13">Tidak ada data yang sesuai filter.</td></tr>';$('rowCount').textContent=`Menampilkan ${fmt(rows.length)} part rekomendasi.`;}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function file64(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(file)})}
async function upload(){
  const c=config();
  if(!c.url||!c.pin)throw Error('Isi URL Apps Script dan PIN administrator.');
  const specs=[['stock','stockFile'],['inventory','inventoryFile'],['sales','salesFile']];
  const files=[];
  for(const [key,id] of specs){
    const f=$(id).files[0];
    if(!f)throw Error('Ketiga laporan wajib dipilih.');
    files.push({key,name:f.name,mimeType:f.type||'application/vnd.ms-excel',base64:await file64(f)});
  }

  const payload=JSON.stringify({pin:c.pin,files});
  const form=$('uploadForm'), frame=$('uploadFrame'), button=$('upload');
  const previousUpdatedAt=DATA?.updatedAt||'';
  $('payload').value=payload;
  form.action=c.url;
  $('uploadStatus').textContent='Mengunggah dan memproses...';
  button.disabled=true;

  let messageReceived=false, finished=false;
  const finish=async(result)=>{
    if(finished)return;
    finished=true;
    window.removeEventListener('message',onMessage);
    frame.removeEventListener('load',onFrameLoad);
    button.disabled=false;
    if(result && result.ok===false){$('uploadStatus').textContent='Gagal: '+(result.error||'Proses upload gagal.');return;}
    $('uploadStatus').textContent='Upload selesai. Memuat data terbaru...';
    try{
      if(result?.updatedAt){
        await loadData(result.updatedAt);
      }else{
        // Fallback: iframe load means the POST response has returned. Verify that
        // the active dataset has changed instead of relying only on postMessage.
        let refreshed=false;
        for(let i=0;i<8;i++){
          await loadData();
          if(DATA && (!previousUpdatedAt || DATA.updatedAt!==previousUpdatedAt)){refreshed=true;break;}
          if(i<7)await new Promise(resolve=>setTimeout(resolve,1500));
        }
        if(!refreshed)throw Error('Respons upload diterima, tetapi data aktif belum berubah. Periksa Executions pada Apps Script untuk detail proses.');
      }
      $('uploadStatus').textContent='Update berhasil disimpan dan dashboard sudah diperbarui.';
    }catch(e){$('uploadStatus').textContent=e.message;}
  };
  const onMessage=(ev)=>{
    if(!ev.data||ev.data.type!=='PARTS_DASHBOARD_RESULT')return;
    messageReceived=true;
    finish(ev.data.payload);
  };
  const onFrameLoad=()=>{
    // Apps Script can complete the POST while its postMessage is blocked or lost.
    // Wait briefly for the normal message, then use the data API as fallback.
    setTimeout(()=>{if(!messageReceived&&!finished)finish(null);},700);
  };
  window.addEventListener('message',onMessage);
  frame.addEventListener('load',onFrameLoad,{once:true});
  form.submit();
}
function exportCsv(){const cols=['warehouse','part','name','ipOnHand','ipOnOrder','free','mip','soq','salesQty'];const csv=[cols.join(';'),...visibleRows.map(r=>cols.map(k=>'"'+String(r[k]??'').replaceAll('"','""')+'"').join(';'))].join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='Rekomendasi_Order_Parts.csv';a.click();URL.revokeObjectURL(a.href)}
$('connect').onclick=()=>loadData().catch(e=>{setStatus('Koneksi gagal');alert(e.message)});$('upload').onclick=()=>upload().catch(e=>{$('upload').disabled=false;alert(e.message)});$('search').oninput=renderRows;$('transferFilter').onchange=renderRows;$('export').onclick=exportCsv;document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));b.classList.add('active');view=b.dataset.view;renderRows()});
