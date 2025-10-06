/* ------- Storage Abstraction (troque para fetch() ao integrar com backend) ------- */
const STORAGE_KEY = 'tickets_v1';
function loadTickets(){ try{ return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch(e){ return [] } }
function saveTickets(arr){ localStorage.setItem(STORAGE_KEY, JSON.stringify(arr)) }

/* ------- Helpers ------- */
function id(){ return 'T-' + Date.now().toString(36) + Math.random().toString(36).slice(2,6).toUpperCase() }
function formatDate(ts){ const d=new Date(ts); return d.toLocaleString(); }
function escapeHtml(s){ return String(s||'').replace(/[&<>\"']/g, c=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[c]); }

/* ------- App State ------- */
let tickets = loadTickets();
const form = document.getElementById('ticket-form');
const listEl = document.getElementById('tickets-list');
const jsonPreview = document.getElementById('json-preview');

function deleteTicket(ticketId) {
  if (!confirm("Tem certeza que deseja deletar este chamado?")) return;

  // Filtra todos os tickets exceto o que queremos deletar
  tickets = tickets.filter(t => t.id !== ticketId);

  // Salva o array atualizado
  saveTickets(tickets);

  // Re-renderiza a lista
  renderTickets();

  alert("Chamado deletado com sucesso!");
}


function renderTickets(){
  const filter = document.getElementById('filter-status').value;
  const q = document.getElementById('search').value.toLowerCase();
  listEl.innerHTML = '';
  const filtered = tickets.filter(t => {
    if(filter !== 'all' && t.status !== filter) return false;
    if(q && !t.title.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) return false;
    return true;
  }).sort((a,b)=>b.created - a.created);

  if(filtered.length === 0){ listEl.innerHTML = '<div style="padding:12px;color:var(--muted)">Nenhum chamado encontrado.</div>'; }

  filtered.forEach(t => {
    const el = document.createElement('div'); el.className = 'ticket';
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <strong>${escapeHtml(t.title)}</strong>
          <div class="meta">${t.category} · <span class="muted">${formatDate(t.created)}</span></div>
        </div>
        <div style="text-align:right">
          <div class="badge ${t.status==='open'?'status-open':t.status==='closed'?'status-closed':'status-pending'}">${t.status}</div>
          <div style="font-size:12px;color:var(--muted)">#${t.id}</div>
        </div>
      </div>
      <div style="margin-top:8px;color:var(--muted);font-size:14px">${escapeHtml(t.description.slice(0,220))}${t.description.length>220?'...':''}</div>
      <div style="margin-top:8px;display:flex;gap:8px;align-items:center">
        <button class="small" onclick="viewTicket('${t.id}')">Ver</button>
        <button class="small ghost" onclick="duplicateTicket('${t.id}')">Duplicar</button>
        <button class="small" onclick="deleteTicket('${t.id}')">Deletar</button>
      </div>
    `;
    listEl.appendChild(el);
  });

  if(jsonPreview) jsonPreview.textContent = JSON.stringify(tickets, null, 2);
}

/* ------- Form Submit ------- */
form.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const title = document.getElementById('title').value.trim();
  const description = document.getElementById('description').value.trim();
  const category = document.getElementById('category').value;
  const priority = document.getElementById('priority').value;
  const email = document.getElementById('email').value.trim();
  const fileInput = document.getElementById('attachment');

  if(!title || !description){ alert('Preencha título e descrição.'); return }

  let attachment = null;
  if(fileInput.files && fileInput.files[0]){
    try{
      attachment = await fileToBase64(fileInput.files[0]);
      attachment = { name: fileInput.files[0].name, data: attachment };
    }catch(err){ console.error(err) }
  }

  const ticket = { id: id(), title, description, category, priority, email, attachment, status:'open', created:Date.now(), replies:[] };
  tickets.push(ticket); saveTickets(tickets); renderTickets(); form.reset();
  alert('Chamado criado: ' + ticket.id);
});

document.getElementById('btn-reset').addEventListener('click', ()=>form.reset());

function fileToBase64(file){
  return new Promise((res, rej)=>{
    const fr = new FileReader();
    fr.onload = ()=>res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

/* ------- Ticket Actions ------- */
window.viewTicket = function(ticketId){
  const t = tickets.find(x=>x.id===ticketId); if(!t) return alert('Chamado não encontrado');
  const modal = document.getElementById('modal'); modal.style.display='flex';
  const adminLogin = document.getElementById('admin-login'); adminLogin.style.display='none';
  const adminPanel = document.getElementById('admin-panel'); adminPanel.style.display='none';

  const modalBox = document.querySelector('#modal .modal');
  let viewer = modalBox.querySelector('.ticket-viewer'); if(viewer) viewer.remove();
  viewer = document.createElement('div'); viewer.className='ticket-viewer';
  viewer.style.marginTop='12px';
  viewer.innerHTML = `
    <div><strong>${escapeHtml(t.title)}</strong> <span style="color:var(--muted);font-size:13px">#${t.id}</span></div>
    <div class="meta">${t.category} · ${t.priority} · ${formatDate(t.created)}</div>
    <div style="margin-top:8px">${escapeHtml(t.description)}</div>
    <div class="ticket-attachments">${t.attachment?`<a class='attachment' href='${t.attachment.data}' download='${t.attachment.name}'>📎 ${escapeHtml(t.attachment.name)}</a>`:''}</div>
    <div style="margin-top:8px;font-size:13px;color:var(--muted)">Status: <strong>${t.status}</strong></div>
    <div style="margin-top:8px">
      <strong>Respostas</strong>
      ${t.replies && t.replies.length? t.replies.map(r=>`<div style='margin-top:6px;padding:8px;border-radius:8px;background:#f8fafc'><div style="font-size:13px;color:var(--muted)">${r.by} • ${formatDate(r.at)}</div><div>${escapeHtml(r.msg)}</div></div>`).join('') : '<div style="color:var(--muted);margin-top:6px">Sem respostas</div>'}
    </div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button onclick="openAdminForTicket('${t.id}')" class="small">Editar (Admin)</button>
      <button onclick="closeModal()" class="small ghost">Fechar</button>
    </div>
  `;
  modalBox.appendChild(viewer);
}

function duplicateTicket(ticketId){
  const t = tickets.find(x=>x.id===ticketId); if(!t) return alert('Chamado não encontrado');
  const copy = {...t, id: id(), created: Date.now(), status:'open'}; tickets.push(copy); saveTickets(tickets); renderTickets();
  alert('Chamado duplicado: ' + copy.id);
}

function closeModal(){ const modal = document.getElementById('modal'); modal.style.display='none'; const v = document.querySelector('#modal .ticket-viewer'); if(v) v.remove(); }
document.getElementById('close-modal').addEventListener('click', closeModal);
document.getElementById('btn-cancel').addEventListener('click', closeModal);

/* ------- Admin ------- */

document.getElementById('btn-admin').addEventListener('click', ()=>{
  document.getElementById('modal').style.display='flex';
  document.getElementById('admin-login').style.display='block';
  document.getElementById('admin-panel').style.display='none';
});

// Lista de admins (exemplo)
const ADMINS = [
  { user: "Gabriel", pass: "sad@123" },
  { user: "Claudio", pass: "sad@123" }
];

document.getElementById('btn-login').addEventListener('click', ()=>{
  const user = document.getElementById('admin-user').value.trim();
  const pass = document.getElementById('admin-pass').value.trim();

  const found = ADMINS.find(a => a.user === user && a.pass === pass);
  if(found){
    document.getElementById('admin-login').style.display='none';
    document.getElementById('admin-panel').style.display='block';
    alert("Bem-vindo, " + found.user);
  } else {
    alert('Usuário ou senha incorretos (demo)');
  }
});

document.getElementById('btn-logout').addEventListener('click', ()=>{
  document.getElementById('admin-panel').style.display='none'; 
  document.getElementById('admin-login').style.display='block';
});
document.getElementById('btn-logout').addEventListener('click', ()=>{ document.getElementById('admin-panel').style.display='none'; document.getElementById('admin-login').style.display='block'; });

window.openAdminForTicket = function(ticketId){
  const t = tickets.find(x=>x.id===ticketId); if(!t) return alert('Chamado não encontrado');
  const modalBox = document.querySelector('#modal .modal');
  const existing = modalBox.querySelector('.ticket-editor'); if(existing) existing.remove();
  const editor = document.createElement('div'); editor.className='ticket-editor'; editor.style.marginTop='12px';
  editor.innerHTML = `
    <div><strong>Editar Chamado</strong> <span style="color:var(--muted)">#${t.id}</span></div>
    <div style="margin-top:8px">
      <label>Status</label>
      <select id="_admin_status" class="input small">
        <option value="open">open</option>
        <option value="pending">pending</option>
        <option value="closed">closed</option>
      </select>
    </div>
    <div style="margin-top:8px">
      <label>Responder</label>
      <textarea id="_admin_reply" class="input"></textarea>
    </div>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button id="_admin_save" class="small">Salvar</button>
      <button onclick="closeModal()" class="small ghost">Fechar</button>
    </div>
  `;
  modalBox.appendChild(editor);
  document.getElementById('_admin_status').value = t.status;
  document.getElementById('_admin_save').addEventListener('click', ()=>{
    const newStatus = document.getElementById('_admin_status').value;
    const reply = document.getElementById('_admin_reply').value.trim();
    t.status = newStatus;
    if(reply){ t.replies = t.replies || []; t.replies.push({ by: 'Admin', at: Date.now(), msg: reply }); }
    saveTickets(tickets); renderTickets(); alert('Alterações salvas.'); closeModal();
  });
}

/* ------- Export / Import JSON ------- */
document.getElementById('btn-export').addEventListener('click', ()=>{
  const data = JSON.stringify(tickets, null, 2);
  const blob = new Blob([data],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'chamados.json'; a.click(); URL.revokeObjectURL(url);
});

document.getElementById('btn-import').addEventListener('click', ()=>{
  const inp = document.createElement('input'); inp.type='file'; inp.accept='application/json';
  inp.onchange = e=>{
    const f = e.target.files[0]; if(!f) return; const fr=new FileReader(); fr.onload=()=>{
      try{ const data = JSON.parse(fr.result); if(Array.isArray(data)){ tickets = data; saveTickets(tickets); renderTickets(); alert('Importado com sucesso'); } else alert('JSON inválido'); }
      catch(err){ alert('Erro ao importar: ' + err.message) }
    }; fr.readAsText(f);
  }; inp.click();
});

/* ------- Search & Filter ------- */
document.getElementById('search').addEventListener('input', ()=>renderTickets());
document.getElementById('filter-status').addEventListener('change', ()=>renderTickets());

/* ------- Inicialização ------- */
renderTickets();
