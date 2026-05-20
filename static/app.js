// ====== State ======
const state = {
  rooms: [],
  cabinets: [],
  currentCabinet: null,
  currentSlots: [],
  selectedRoomId: null,
  _serverCache: null
}

const COLORS = ['#6366f1','#8b5cf6','#10b981','#f59e0b','#ef4444','#06b6d4','#ec4899','#84cc16']

// ====== API ======
const BASE = '/api'
async function api(method, path, body) {
  const opt = { method, headers: {'Content-Type':'application/json'} }
  if (body) opt.body = JSON.stringify(body)
  const r = await fetch(BASE + path, opt)
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || '请求失败')
  return data
}

const API = {
  rooms: { list: () => api('GET','/rooms'), create: (d) => api('POST','/rooms',d), update: (id,d) => api('PUT','/rooms/'+id,d), del: (id) => api('DELETE','/rooms/'+id) },
  cabinets: { list: (rid) => api('GET','/cabinets'+(rid?'?room_id='+rid:'')), create: (d) => api('POST','/cabinets',d), update: (id,d) => api('PUT','/cabinets/'+id,d), del: (id) => api('DELETE','/cabinets/'+id) },
  servers: { list: (cid) => api('GET','/servers'+(cid?'?cabinet_id='+cid:'')), create: (d) => api('POST','/servers',d), update: (id,d) => api('PUT','/servers/'+id,d), del: (id) => api('DELETE','/servers/'+id), move: (id,d) => api('PUT','/servers/'+id+'/move',d) },
  ips: { list: (sid) => api('GET','/ip-addresses'+(sid?'?server_id='+sid:'')), create: (d) => api('POST','/ip-addresses',d), update: (id,d) => api('PUT','/ip-addresses/'+id,d), del: (id) => api('DELETE','/ip-addresses/'+id) },
  search: (q) => api('GET','/search?q='+encodeURIComponent(q)),
  rack: (cid) => api('GET','/rack/'+cid)
}

// ====== Toast ======
function toast(msg, type='success') {
  const el = document.createElement('div')
  el.className = 'toast toast-'+type
  el.innerHTML = msg
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 3000)
}

// ====== Modal ======
function openModal(html) { document.getElementById('modalContent').innerHTML = html; document.getElementById('modalOverlay').classList.remove('hidden') }
function closeModal() { document.getElementById('modalOverlay').classList.add('hidden') }

// ====== Router ======
function navigate(hash) { window.location.hash = hash }
function parseHash() {
  const h = window.location.hash.slice(1) || 'rooms'
  const [view, qs] = h.split('?')
  const params = {}
  if (qs) qs.split('&').forEach(p => { const [k,v] = p.split('='); params[k] = decodeURIComponent(v||'') })
  return {view, params}
}

function highlightNav(view) {
  document.querySelectorAll('.nav-item').forEach(a => a.classList.remove('active'))
  const el = document.querySelector(`.nav-item[data-view="${view}"]`)
  if (el) el.classList.add('active')
}

function router() {
  const {view, params} = parseHash()
  highlightNav(view)
  const app = document.getElementById('app')
  if (view === 'rooms') renderRooms(app)
  else if (view === 'cabinets') renderCabinets(app, params)
  else if (view === 'rack') renderRackView(app, params)
  else if (view === 'server') renderServerDetail(app, params)
  else if (view === 'search') renderSearch(app, params)
  else renderRooms(app)
}

window.addEventListener('hashchange', router)
window.addEventListener('DOMContentLoaded', router)

// ====== Room Views ======
async function renderRooms(app) {
  try {
    state.rooms = await API.rooms.list()
    state.cabinets = await API.cabinets.list()
  } catch(e) { toast(e.message,'error') }

  // Count stats
  const totalRooms = state.rooms.length
  const totalCabs = state.cabinets.length
  let totalServers = 0, totalIPs = 0
  try { const svrs = await API.servers.list(); totalServers = svrs.length } catch(e) {}
  try { const allIPs = await API.ips.list(); totalIPs = allIPs.length } catch(e) {}

  const roomCabCounts = {}
  state.cabinets.forEach(c => { roomCabCounts[c.room_id] = (roomCabCounts[c.room_id] || 0) + 1 })

  let html = `<div class="page-header"><h2>机房管理</h2><button class="btn btn-primary" onclick="showAddRoomModal()"><i class="fas fa-plus"></i> 添加机房</button></div>`

  // Dashboard stats
  html += `<div class="dashboard-stats">
    <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-building"></i></div><div class="stat-info"><div class="stat-value">${totalRooms}</div><div class="stat-label">机房总数</div></div></div>
    <div class="stat-card"><div class="stat-icon cyan"><i class="fas fa-server"></i></div><div class="stat-info"><div class="stat-value">${totalCabs}</div><div class="stat-label">机柜总数</div></div></div>
    <div class="stat-card"><div class="stat-icon green"><i class="fas fa-microchip"></i></div><div class="stat-info"><div class="stat-value">${totalServers}</div><div class="stat-label">服务器总数</div></div></div>
    <div class="stat-card"><div class="stat-icon amber"><i class="fas fa-network-wired"></i></div><div class="stat-info"><div class="stat-value">${totalIPs}</div><div class="stat-label">IP 地址</div></div></div>
  </div>`

  if (!state.rooms.length) {
    html += '<div class="empty-state"><div class="empty-icon"><i class="fas fa-building"></i></div><p>暂无机房，点击右上角添加第一个机房</p></div>'
  } else {
    html += '<h3 style="font-size:16px;font-weight:700;margin-bottom:14px;color:var(--text-secondary)"><i class="fas fa-list" style="margin-right:6px"></i>机房列表</h3>'
    html += '<div class="card-grid">'
    state.rooms.forEach(r => {
      const cabCount = roomCabCounts[r.id] || 0
      html += `<div class="card-item" onclick="navigate('cabinets?room_id=${r.id}')">
        <div class="card-top">
          <div class="card-name"><i class="fas fa-building" style="color:var(--primary);margin-right:6px"></i>${esc(r.name)}</div>
          <div class="card-actions">
            <button class="card-action-btn" onclick="event.stopPropagation();showEditRoomModal(${r.id})" title="编辑"><i class="fas fa-pen"></i></button>
            <button class="card-action-btn danger" onclick="event.stopPropagation();deleteRoom(${r.id})" title="删除"><i class="fas fa-trash-can"></i></button>
          </div>
        </div>
        <div class="card-meta"><i class="fas fa-server"></i> ${cabCount} 个机柜</div>
      </div>`
    })
    html += '</div>'
  }
  app.innerHTML = html
}

function showAddRoomModal() {
  openModal(`<h3><i class="fas fa-building" style="color:var(--primary);margin-right:8px"></i>添加机房</h3>
    <div class="form-group"><label>机房名称</label><div class="input-wrap"><i class="fas fa-tag"></i><input id="roomName" placeholder="例如：主机房、云上VPC"></div></div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="submitRoom()"><i class="fas fa-check"></i> 确认添加</button></div>`)
  setTimeout(() => document.getElementById('roomName')?.focus(), 100)
}
async function submitRoom(id) {
  const name = document.getElementById('roomName').value.trim()
  if (!name) { toast('<i class="fas fa-exclamation-circle"></i> 请输入机房名称','error'); return }
  try {
    if (id) { await API.rooms.update(id,{name}); toast('<i class="fas fa-check-circle"></i> 已更新') }
    else { await API.rooms.create({name}); toast('<i class="fas fa-check-circle"></i> 已添加') }
    closeModal(); router()
  } catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
}
function showEditRoomModal(id) {
  const room = state.rooms.find(r => r.id === id)
  openModal(`<h3><i class="fas fa-pen" style="color:var(--primary);margin-right:8px"></i>编辑机房</h3>
    <div class="form-group"><label>机房名称</label><div class="input-wrap"><i class="fas fa-tag"></i><input id="roomName" value="${esc(room.name)}"></div></div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="submitRoom(${id})"><i class="fas fa-save"></i> 保存</button></div>`)
}
async function deleteRoom(id) {
  showConfirm('确定删除该机房？此操作不会删除机柜。', async () => {
    try { await API.rooms.del(id); toast('<i class="fas fa-check-circle"></i> 已删除'); router() }
    catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
  })
}

// ====== Cabinet Views ======
async function renderCabinets(app, params) {
  const rid = params.room_id ? parseInt(params.room_id) : null
  state.selectedRoomId = rid
  try {
    state.cabinets = await API.cabinets.list(rid)
    state.rooms = await API.rooms.list()
  } catch(e) { toast(e.message,'error') }

  const room = state.rooms.find(r => r.id === rid)
  let html = `<div class="breadcrumb"><a href="#rooms">机房管理</a> <span class="sep">/</span> ${room ? esc(room.name) : '全部机柜'}</div>
    <div class="page-header"><h2>机柜管理 ${room ? '<span class="sub">'+esc(room.name)+'</span>' : ''}</h2>
    <button class="btn btn-primary" onclick="showAddCabinetModal()"><i class="fas fa-plus"></i> 添加机柜</button></div>`

  // Tab filter
  const filters = state.rooms.map(r => `<a href="#cabinets?room_id=${r.id}" class="tab ${r.id===rid?'active':''}">${esc(r.name)}</a>`).join('')
  html += `<div class="tab-filter">${filters}</div>`

  // Fetch server counts per cabinet for utilization
  let serverCounts = {}
  try {
    const allSvrs = await API.servers.list()
    serverCounts = {}
    allSvrs.forEach(s => {
      serverCounts[s.cabinet_id] = (serverCounts[s.cabinet_id] || 0) + 1
    })
  } catch(e) {}

  const filtered = rid ? state.cabinets.filter(c => c.room_id === rid) : state.cabinets
  if (!filtered.length) {
    html += '<div class="empty-state"><div class="empty-icon"><i class="fas fa-server"></i></div><p>暂无机柜，请添加</p></div>'
  } else {
    html += '<div class="card-grid">'
    filtered.forEach(c => {
      const dir = c.u_direction === 'bottom_to_top' ? '从下到上' : '从上到下'
      const svrCount = serverCounts[c.id] || 0
      const utilPct = c.total_u > 0 ? Math.min(100, Math.round((svrCount / c.total_u) * 100)) : 0
      html += `<div class="card-item" onclick="navigate('rack?cabinet_id=${c.id}')">
        <div class="card-top">
          <div class="card-name"><i class="fas fa-server" style="color:var(--primary);margin-right:6px"></i>${esc(c.cabinet_no)} <span class="card-tag">${c.total_u}U · ${dir}</span></div>
          <div class="card-actions">
            <button class="card-action-btn" onclick="event.stopPropagation();showEditCabinetModal(${c.id})" title="编辑"><i class="fas fa-pen"></i></button>
            <button class="card-action-btn danger" onclick="event.stopPropagation();deleteCabinet(${c.id})" title="删除"><i class="fas fa-trash-can"></i></button>
          </div>
        </div>
        <div class="card-meta"><i class="fas fa-building"></i> ${c.room ? esc(c.room.name) : '-'}</div>
        <div class="util-bar">
          <div class="util-track"><div class="util-fill" style="width:${utilPct}%"></div></div>
          <span class="util-label">${utilPct}% · ${svrCount} 台</span>
        </div>
      </div>`
    })
    html += '</div>'
  }
  app.innerHTML = html
}

function showAddCabinetModal() {
  const roomOpts = state.rooms.map(r => `<option value="${r.id}" ${r.id===state.selectedRoomId?'selected':''}>${esc(r.name)}</option>`).join('')
  openModal(`<h3><i class="fas fa-server" style="color:var(--primary);margin-right:8px"></i>添加机柜</h3>
    <div class="form-group"><label>所属机房</label><div class="input-wrap"><i class="fas fa-building"></i><select id="cabRoomId">${roomOpts}</select></div></div>
    <div class="form-row">
      <div class="form-group"><label>机柜编号</label><div class="input-wrap"><i class="fas fa-hashtag"></i><input id="cabNo" placeholder="例如：A-01"></div></div>
      <div class="form-group"><label>总 U 数</label><div class="input-wrap"><i class="fas fa-ruler-vertical"></i><input id="cabTotalU" type="number" value="42"></div></div>
    </div>
    <div class="form-group"><label>U 位方向</label><select id="cabDirection"><option value="bottom_to_top">从下到上（1U 在底部）</option><option value="top_to_bottom">从上到下（1U 在顶部）</option></select></div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="submitCabinet()"><i class="fas fa-check"></i> 确认添加</button></div>`)
}
async function submitCabinet(id) {
  const d = {
    room_id: parseInt(document.getElementById('cabRoomId').value),
    cabinet_no: document.getElementById('cabNo').value.trim(),
    total_u: parseInt(document.getElementById('cabTotalU').value) || 42,
    u_direction: document.getElementById('cabDirection').value
  }
  if (!d.cabinet_no) { toast('<i class="fas fa-exclamation-circle"></i> 请输入机柜编号','error'); return }
  try {
    if (id) { await API.cabinets.update(id,d); toast('<i class="fas fa-check-circle"></i> 已更新') }
    else { await API.cabinets.create(d); toast('<i class="fas fa-check-circle"></i> 已添加') }
    closeModal(); router()
  } catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
}
function showEditCabinetModal(id) {
  const cab = state.cabinets.find(c => c.id === id)
  const roomOpts = state.rooms.map(r => `<option value="${r.id}" ${r.id===cab.room_id?'selected':''}>${esc(r.name)}</option>`).join('')
  openModal(`<h3><i class="fas fa-pen" style="color:var(--primary);margin-right:8px"></i>编辑机柜</h3>
    <div class="form-group"><label>所属机房</label><div class="input-wrap"><i class="fas fa-building"></i><select id="cabRoomId">${roomOpts}</select></div></div>
    <div class="form-row">
      <div class="form-group"><label>机柜编号</label><div class="input-wrap"><i class="fas fa-hashtag"></i><input id="cabNo" value="${esc(cab.cabinet_no)}"></div></div>
      <div class="form-group"><label>总 U 数</label><div class="input-wrap"><i class="fas fa-ruler-vertical"></i><input id="cabTotalU" type="number" value="${cab.total_u}"></div></div>
    </div>
    <div class="form-group"><label>U 位方向</label><select id="cabDirection"><option value="bottom_to_top" ${cab.u_direction==='bottom_to_top'?'selected':''}>从下到上</option><option value="top_to_bottom" ${cab.u_direction==='top_to_bottom'?'selected':''}>从上到下</option></select></div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="submitCabinet(${id})"><i class="fas fa-save"></i> 保存</button></div>`)
}
async function deleteCabinet(id) {
  showConfirm('确定删除该机柜？所有服务器将一并移除。', async () => {
    try { await API.cabinets.del(id); toast('<i class="fas fa-check-circle"></i> 已删除'); router() }
    catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
  })
}

// ====== Rack View ⭐ ======
async function renderRackView(app, params) {
  const cid = parseInt(params.cabinet_id)
  if (!cid) { navigate('cabinets'); return }
  try {
    const data = await API.rack(cid)
    state.currentCabinet = data.cabinet
    state.currentSlots = data.slots
    state.selectedRoomId = data.cabinet.room_id
  } catch(e) { toast(e.message,'error'); navigate('cabinets'); return }
  renderRackHTML(app)
}

function getStatusLED(status) {
  if (status === '在用') return 'active'
  if (status === '闲置') return 'idle'
  if (status === '维修') return 'maintenance'
  return 'idle'
}

function renderRackHTML(app) {
  const cab = state.currentCabinet
  const slots = state.currentSlots

  const occupied = slots.filter(s => s.occupied).length
  const total = cab.total_u
  const serverCount = slots.filter(s => s.server).length

  let html = `<div class="breadcrumb">
    <a href="#rooms">机房管理</a> <span class="sep">/</span>
    <a href="#cabinets?room_id=${cab.room_id}">${esc(cab.room?.name||'')}</a> <span class="sep">/</span>
    ${esc(cab.cabinet_no)}
  </div>
  <div class="page-header">
    <h2><i class="fas fa-server" style="color:var(--primary);margin-right:8px"></i>${esc(cab.cabinet_no)} <span class="sub">${total}U</span></h2>
    <button class="btn btn-outline btn-sm" onclick="navigate('cabinets?room_id=${cab.room_id}')"><i class="fas fa-arrow-left"></i> 返回</button>
  </div>
  <div class="summary-bar">
    <span><i class="fas fa-layer-group" style="margin-right:4px"></i>总 U 位：<strong>${total}</strong></span>
    <span><i class="fas fa-plug" style="margin-right:4px;color:var(--danger)"></i>已占用：<strong style="color:var(--danger)">${occupied}</strong></span>
    <span><i class="fas fa-square" style="margin-right:4px;color:var(--success)"></i>空闲：<strong style="color:var(--success)">${total - occupied}</strong></span>
    <span><i class="fas fa-microchip" style="margin-right:4px"></i>服务器：<strong>${serverCount}</strong> 台</span>
  </div>
  <div class="rack-container">
    <div class="rack-frame">
      <div class="rack-header">${esc(cab.cabinet_no)} <small>${cab.total_u}U</small></div>
      <div class="rack-slots" id="rackSlots">
        <div class="rail-holes"></div>`

  slots.forEach((slot, idx) => {
    const sv = slot.server
    let cls = slot.occupied ? '' : 'empty'
    let content = ''
    let draggable = ''
    let style = ''
    let extra = ''
    let led = ''

    if (sv) {
      const isStart = sv.start_u === slot.u_position
      if (isStart) {
        cls = sv.height_u > 1 ? 'occupied multi-u-start' : 'occupied'
        const ledCls = getStatusLED(sv.status)
        led = `<span class="status-led ${ledCls}"></span>`
        content = `${led}<span class="server-name">${esc(sv.name)}</span><span class="server-height">${sv.height_u}U</span>`
        draggable = 'draggable="true"'
        style = `background:${sv.color}`
        extra = `data-server-id="${sv.id}"`
      } else {
        const isEnd = slot.u_position === sv.start_u + sv.height_u - 1
        cls = isEnd ? 'occupied multi-u-end' : 'occupied multi-u-middle'
        style = `background:${sv.color}`
        content = '&nbsp;'
      }
    }

    html += `<div class="u-slot ${cls}" data-u="${slot.u_position}" ${extra}>
      <div class="u-number">${slot.u_position}</div>
      <div class="u-content ${cls}" ${style ? 'style="'+style+'"' : ''} ${draggable}
        onclick="${sv ? `showServerActions(${sv.id})` : `showAddServerModal(${slot.u_position})`}"
        ondragstart="${sv && sv.start_u === slot.u_position ? `onDragStart(event,${sv.id})` : ''}"
        ondragover="onDragOver(event)" ondrop="onDrop(event,${slot.u_position},${cab.id})" ondragleave="onDragLeave(event)">
        ${content}
      </div>
    </div>`
  })

  html += `</div>
      <div class="rack-legend">
        <span class="legend-item"><span class="legend-color" style="background:#1a1f30;border:1px dashed #1e293b"></span> 空闲</span>
        <span class="legend-item"><span class="status-led active" style="box-shadow:none;width:10px;height:10px"></span> 在用</span>
        <span class="legend-item"><span class="status-led idle" style="box-shadow:none;width:10px;height:10px"></span> 闲置</span>
        <span class="legend-item"><span class="status-led maintenance" style="box-shadow:none;width:10px;height:10px"></span> 维修</span>
      </div>
    </div>
    <div class="rack-panel" id="rackPanel">
      <div class="server-detail-card" id="rackServerPanel">
        <div class="panel-empty">
          <i class="fas fa-hand-pointer"></i>
          <p>点击 U 位添加服务器<br>拖拽可移动位置</p>
        </div>
      </div>
    </div>
  </div>`

  app.innerHTML = html
}

// ====== Drag & Drop ======
let dragServerId = null
function onDragStart(e, serverId) { dragServerId = serverId; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', serverId); setTimeout(() => e.target.classList.add('dragging'), 0) }
function onDragOver(e) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const t = e.currentTarget; if (t.classList.contains('empty')) t.classList.add('drag-over') }
function onDragLeave(e) { e.currentTarget.classList.remove('drag-over') }
async function onDrop(e, targetU, cabinetId) {
  e.preventDefault(); e.currentTarget.classList.remove('drag-over')
  const sid = parseInt(e.dataTransfer.getData('text/plain')) || dragServerId
  if (!sid) return
  try { await API.servers.move(sid, { cabinet_id: cabinetId, start_u: targetU }); toast('<i class="fas fa-check-circle"></i> 服务器已移动'); router() }
  catch(err) { toast('<i class="fas fa-exclamation-triangle"></i> '+err.message, 'error'); router() }
  dragServerId = null
}

// ====== Server Actions Panel ======
async function showServerActions(serverId) {
  try {
    const servers = await API.servers.list()
    const sv = servers.find(s => s.id === serverId)
    if (!sv) { toast('<i class="fas fa-exclamation-circle"></i> 服务器不存在','error'); return }
    const loc = sv.cabinet?.room?.name && sv.cabinet?.cabinet_no
      ? `${sv.cabinet.room.name} → ${sv.cabinet.cabinet_no} → U${sv.start_u}`
      : '-'
    const ips = await API.ips.list(serverId)
    const avatarLetter = (sv.name || 'S')[0].toUpperCase()
    const statBadge = { '在用':'badge-green','闲置':'badge-gray','维修':'badge-red' }

    // IP rows
    let ipHtml = ''
    if (ips.length) {
      ipHtml = ''
      ips.forEach(ip => {
        const purposeTag = ip.purpose
          ? `<span class="badge badge-blue" style="font-size:10px;padding:1px 6px">${esc(ip.purpose)}</span>`
          : ''
        ipHtml += `<div class="ip-row">
          <span class="ir-addr"><i class="fas fa-globe" style="margin-right:3px;font-size:10px;color:var(--text-muted)"></i>${esc(ip.address)}</span>
          <span class="ir-meta">
            ${ip.mask ? `<span>/${esc(ip.mask)}</span><span class="ir-dot">·</span>` : ''}
            <span class="ir-nic">${esc(ip.nic_name||'未指定网卡')}</span>
            ${purposeTag ? `<span class="ir-dot">·</span>${purposeTag}` : ''}
          </span>
          <button class="ir-del" onclick="deleteIP(${ip.id},${serverId})" title="删除"><i class="fas fa-times"></i></button>
        </div>`
      })
    } else {
      ipHtml = '<div class="ip-empty"><i class="fas fa-plus-circle" style="margin-right:4px"></i>暂无 IP 地址</div>'
    }

    const panelHtml = `<div class="panel-banner" style="background:${sv.color}"></div>
    <div class="panel-header">
      <div class="ph-avatar" style="background:${sv.color}">${avatarLetter}</div>
      <div class="ph-info">
        <div class="ph-name">
          ${esc(sv.name)}
          <span class="badge ${statBadge[sv.status]||'badge-gray'}" style="font-size:11px;padding:1px 8px">${sv.status}</span>
        </div>
        <div class="ph-location"><i class="fas fa-location-dot"></i>${loc}</div>
      </div>
    </div>
    <div class="panel-grid">
      <div class="pg-item">
        <div class="pg-label"><i class="fas fa-barcode" style="margin-right:3px"></i>资产编号</div>
        <div class="pg-value">${esc(sv.asset_sn||'-')}</div>
      </div>
      <div class="pg-item">
        <div class="pg-label"><i class="fas fa-tag" style="margin-right:3px"></i>型号</div>
        <div class="pg-value">${esc(sv.model||'-')}</div>
      </div>
      <div class="pg-item">
        <div class="pg-label"><i class="fas fa-cube" style="margin-right:3px"></i>用途</div>
        <div class="pg-value">${esc(sv.purpose||'-')}</div>
      </div>
      <div class="pg-item">
        <div class="pg-label"><i class="fas fa-ruler-vertical" style="margin-right:3px"></i>占用 U 位</div>
        <div class="pg-value">U${sv.start_u} ~ U${sv.start_u+sv.height_u-1}（${sv.height_u}U）</div>
      </div>
    </div>
    <div class="panel-toolbar">
      <button class="toolbar-btn" onclick="showEditServerModal(${sv.id})"><i class="fas fa-pen"></i> 编辑</button>
      <span class="toolbar-sep"></span>
      <button class="toolbar-btn danger" onclick="deleteServerConfirm(${sv.id})"><i class="fas fa-trash-can"></i> 删除</button>
    </div>
    <div class="panel-ips">
      <div class="ips-head">
        <div class="ips-title"><i class="fas fa-network-wired"></i>IP 地址<small>${ips.length} 个</small></div>
        <button class="btn btn-sm btn-success" onclick="showAddIPModal(${serverId})"><i class="fas fa-plus"></i> 添加</button>
      </div>
      ${ipHtml}
    </div>`

    document.getElementById('rackServerPanel').innerHTML = panelHtml

    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
}

// ====== Server CRUD ======
function showAddServerModal(uPos) {
  const cab = state.currentCabinet
  const colorOpts = COLORS.map(c => `<span class="color-opt ${c===COLORS[0]?'selected':''}" style="background:${c}" onclick="selectColor(this,'${c}')"></span>`).join('')
  openModal(`<h3><i class="fas fa-plus-circle" style="color:var(--primary);margin-right:8px"></i>添加服务器 <span style="font-weight:400;color:var(--text-muted)">U${uPos}</span></h3>
    <input type="hidden" id="svCabinetId" value="${cab.id}">
    <input type="hidden" id="svStartU" value="${uPos}">
    <input type="hidden" id="svColor" value="${COLORS[0]}">
    <div class="form-group"><label>服务器名称</label><div class="input-wrap"><i class="fas fa-server"></i><input id="svName" placeholder="例如：DB-01"></div></div>
    <div class="form-row">
      <div class="form-group"><label>占用 U 数</label><select id="svHeight"><option value="1">1U</option><option value="2">2U</option><option value="4">4U</option></select></div>
      <div class="form-group"><label>状态</label><select id="svStatus"><option>在用</option><option>闲置</option><option>维修</option></select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>资产编号 / SN</label><div class="input-wrap"><i class="fas fa-barcode"></i><input id="svSn" placeholder="选填"></div></div>
      <div class="form-group"><label>型号</label><div class="input-wrap"><i class="fas fa-tag"></i><input id="svModel" placeholder="选填"></div></div>
    </div>
    <div class="form-group"><label>用途</label><div class="input-wrap"><i class="fas fa-cube"></i><input id="svPurpose" placeholder="例如：数据库、Web"></div></div>
    <div class="form-group"><label>颜色</label><div class="color-options">${colorOpts}</div></div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="submitServer()"><i class="fas fa-check"></i> 确认添加</button></div>`)
}
function selectColor(el, color) {
  document.querySelectorAll('.color-opt').forEach(c => c.classList.remove('selected'))
  el.classList.add('selected')
  const input = document.getElementById('svColor')
  if (input) input.value = color
}

async function submitServer(id) {
  const d = {
    cabinet_id: parseInt(document.getElementById('svCabinetId')?.value || state.currentCabinet?.id),
    name: (document.getElementById('svName')?.value || '').trim(),
    start_u: parseInt(document.getElementById('svStartU')?.value || 0),
    height_u: parseInt(document.getElementById('svHeight')?.value || 1),
    status: document.getElementById('svStatus')?.value || '在用',
    asset_sn: document.getElementById('svSn')?.value || '',
    model: document.getElementById('svModel')?.value || '',
    purpose: document.getElementById('svPurpose')?.value || '',
    color: document.getElementById('svColor')?.value || COLORS[0]
  }
  if (!d.name) { toast('<i class="fas fa-exclamation-circle"></i> 请输入服务器名称','error'); return }
  try {
    if (id) { await API.servers.update(id, d); toast('<i class="fas fa-check-circle"></i> 已更新') }
    else { await API.servers.create(d); toast('<i class="fas fa-check-circle"></i> 已添加') }
    closeModal(); router()
  } catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
}

async function showEditServerModal(serverId) {
  const servers = await API.servers.list()
  const sv = servers.find(s => s.id === serverId)
  if (!sv) return
  const colorOpts = COLORS.map(c => `<span class="color-opt ${c===sv.color?'selected':''}" style="background:${c}" onclick="selectColor(this,'${c}')"></span>`).join('')
  openModal(`<h3><i class="fas fa-pen" style="color:var(--primary);margin-right:8px"></i>编辑服务器 — ${esc(sv.name)}</h3>
    <input type="hidden" id="svCabinetId" value="${sv.cabinet_id}">
    <input type="hidden" id="svStartU" value="${sv.start_u}">
    <input type="hidden" id="svColor" value="${sv.color}">
    <div class="form-group"><label>服务器名称</label><div class="input-wrap"><i class="fas fa-server"></i><input id="svName" value="${esc(sv.name)}"></div></div>
    <div class="form-row">
      <div class="form-group"><label>占用 U 数</label><select id="svHeight"><option value="1" ${sv.height_u===1?'selected':''}>1U</option><option value="2" ${sv.height_u===2?'selected':''}>2U</option><option value="4" ${sv.height_u===4?'selected':''}>4U</option></select></div>
      <div class="form-group"><label>状态</label><select id="svStatus"><option ${sv.status==='在用'?'selected':''}>在用</option><option ${sv.status==='闲置'?'selected':''}>闲置</option><option ${sv.status==='维修'?'selected':''}>维修</option></select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>资产编号 / SN</label><div class="input-wrap"><i class="fas fa-barcode"></i><input id="svSn" value="${esc(sv.asset_sn||'')}"></div></div>
      <div class="form-group"><label>型号</label><div class="input-wrap"><i class="fas fa-tag"></i><input id="svModel" value="${esc(sv.model||'')}"></div></div>
    </div>
    <div class="form-group"><label>用途</label><div class="input-wrap"><i class="fas fa-cube"></i><input id="svPurpose" value="${esc(sv.purpose||'')}"></div></div>
    <div class="form-group"><label>颜色</label><div class="color-options">${colorOpts}</div></div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="submitServer(${serverId})"><i class="fas fa-save"></i> 保存</button></div>`)
}
async function deleteServerConfirm(serverId) {
  showConfirm('确定删除该服务器及其所有 IP 地址？此操作不可恢复。', async () => {
    try { await API.servers.del(serverId); toast('<i class="fas fa-check-circle"></i> 已删除'); router() }
    catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
  }, '确认删除')
}

// ====== IP Management ======
function showAddIPModal(serverId) {
  openModal(`<h3><i class="fas fa-plus-circle" style="color:var(--primary);margin-right:8px"></i>添加 IP 地址</h3>
    <input type="hidden" id="ipServerId" value="${serverId}">
    <div class="form-group"><label>IP 地址</label><div class="input-wrap"><i class="fas fa-globe"></i><input id="ipAddress" placeholder="例如：192.168.1.100 或 2001::1"></div></div>
    <div class="form-row">
      <div class="form-group"><label>子网掩码 / 前缀</label><div class="input-wrap"><i class="fas fa-slash"></i><input id="ipMask" placeholder="例如：255.255.255.0 或 64"></div></div>
      <div class="form-group"><label>网卡名称</label><div class="input-wrap"><i class="fas fa-network-wired"></i><input id="ipNic" placeholder="例如：eth0、管理口"></div></div>
    </div>
    <div class="form-group"><label>用途说明</label><div class="input-wrap"><i class="fas fa-tag"></i><input id="ipPurpose" placeholder="例如：业务IP、管理IP、备份IP"></div></div>
    <div class="modal-actions"><button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="submitIP(${serverId})"><i class="fas fa-check"></i> 确认添加</button></div>`)
  setTimeout(() => document.getElementById('ipAddress')?.focus(), 100)
}
async function submitIP(serverId) {
  const addr = document.getElementById('ipAddress').value.trim()
  if (!addr) { toast('<i class="fas fa-exclamation-circle"></i> 请输入 IP 地址','error'); return }
  try {
    await API.ips.create({
      server_id: serverId, address: addr,
      mask: document.getElementById('ipMask').value.trim(),
      nic_name: document.getElementById('ipNic').value.trim(),
      purpose: document.getElementById('ipPurpose').value.trim()
    })
    toast('<i class="fas fa-check-circle"></i> IP 已添加')
    closeModal()
    if (document.getElementById('rackServerPanel')) { showServerActions(serverId) } else { router() }
  } catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
}
async function deleteIP(ipId, serverId) {
  showConfirm('确定删除该 IP 地址？', async () => {
    try { await API.ips.del(ipId); toast('<i class="fas fa-check-circle"></i> 已删除'); showServerActions(serverId) }
    catch(e) { toast('<i class="fas fa-exclamation-triangle"></i> '+e.message,'error') }
  })
}

// ====== Server Detail View ======
async function renderServerDetail(app, params) {
  const sid = parseInt(params.id)
  if (!sid) { navigate('rooms'); return }
  try {
    const servers = await API.servers.list()
    const sv = servers.find(s => s.id === sid)
    if (!sv) { toast('服务器不存在','error'); navigate('rooms'); return }
    const ips = await API.ips.list(sid)
    const loc = sv.cabinet?.room?.name && sv.cabinet?.cabinet_no
      ? `${sv.cabinet.room.name} → ${sv.cabinet.cabinet_no} → U${sv.start_u}`
      : '-'
    const statBadge = { '在用':'badge-green','闲置':'badge-gray','维修':'badge-red' }

    let ipHtml = ''
    if (ips.length) {
      ipHtml = ''
      ips.forEach(ip => {
        const purposeTag = ip.purpose ? `<span class="badge badge-blue" style="font-size:10px;padding:1px 6px">${esc(ip.purpose)}</span>` : ''
        ipHtml += `<div class="ip-row">
          <span class="ir-addr"><i class="fas fa-globe" style="margin-right:3px;font-size:10px;color:var(--text-muted)"></i>${esc(ip.address)}</span>
          <span class="ir-meta">
            ${ip.mask ? `<span>/${esc(ip.mask)}</span><span class="ir-dot">·</span>` : ''}
            <span class="ir-nic">${esc(ip.nic_name||'未指定网卡')}</span>
            ${purposeTag ? `<span class="ir-dot">·</span>${purposeTag}` : ''}
          </span>
          <button class="ir-del" onclick="deleteIP(${ip.id},${sid})" title="删除"><i class="fas fa-times"></i></button>
        </div>`
      })
    } else {
      ipHtml = '<div class="ip-empty"><i class="fas fa-plus-circle" style="margin-right:4px"></i>暂无 IP 地址</div>'
    }

    app.innerHTML = `<div class="breadcrumb">
      <a href="#rooms">机房管理</a> <span class="sep">/</span>
      <a href="#rack?cabinet_id=${sv.cabinet_id}">${esc(sv.cabinet?.cabinet_no||'')}</a> <span class="sep">/</span> ${esc(sv.name)}
    </div>
    <div class="card">
      <div class="page-header">
        <h2><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${sv.color};margin-right:10px;vertical-align:middle"></span>${esc(sv.name)} <span class="badge ${statBadge[sv.status]||'badge-gray'}" style="margin-left:8px;vertical-align:middle">${sv.status}</span></h2>
        <div style="display:flex;gap:6px;align-items:center">
          <button class="btn-icon" onclick="showEditServerModal(${sv.id})" title="编辑"><i class="fas fa-pen"></i></button>
          <button class="btn-icon danger" onclick="deleteServerConfirm(${sv.id})" title="删除"><i class="fas fa-trash-can"></i></button>
          <button class="btn btn-outline btn-sm" onclick="navigate('rack?cabinet_id=${sv.cabinet_id}')"><i class="fas fa-server"></i> 查看机柜</button>
        </div>
      </div>
      <div class="panel-grid" style="margin-bottom:16px">
        <div class="pg-item">
          <div class="pg-label"><i class="fas fa-barcode" style="margin-right:3px"></i>资产编号</div>
          <div class="pg-value">${esc(sv.asset_sn||'-')}</div>
        </div>
        <div class="pg-item">
          <div class="pg-label"><i class="fas fa-tag" style="margin-right:3px"></i>型号</div>
          <div class="pg-value">${esc(sv.model||'-')}</div>
        </div>
        <div class="pg-item">
          <div class="pg-label"><i class="fas fa-cube" style="margin-right:3px"></i>用途</div>
          <div class="pg-value">${esc(sv.purpose||'-')}</div>
        </div>
        <div class="pg-item">
          <div class="pg-label"><i class="fas fa-location-dot" style="margin-right:3px"></i>位置</div>
          <div class="pg-value">${loc}</div>
        </div>
        <div class="pg-item">
          <div class="pg-label"><i class="fas fa-ruler-vertical" style="margin-right:3px"></i>占用 U 位</div>
          <div class="pg-value">U${sv.start_u} ~ U${sv.start_u+sv.height_u-1}（${sv.height_u}U）</div>
        </div>
      </div>
      <div class="panel-ips">
        <div class="ips-head">
          <div class="ips-title"><i class="fas fa-network-wired"></i>IP 地址<small>${ips.length} 个</small></div>
          <button class="btn btn-sm btn-success" onclick="showAddIPModal(${sid})"><i class="fas fa-plus"></i> 添加</button>
        </div>
        ${ipHtml}
      </div>
    </div>`
  } catch(e) { toast(e.message,'error'); navigate('rooms') }
}

// ====== Search ======
function doGlobalSearch() {
  const q = document.getElementById('globalSearchInput').value.trim()
  if (!q) return
  navigate('search?q='+encodeURIComponent(q))
}
async function renderSearch(app, params) {
  const q = params.q || ''
  if (!q) { app.innerHTML = '<div class="empty-state"><p>请输入搜索关键词</p></div>'; return }
  try {
    const data = await API.search(q)
    let html = `<div class="page-header"><h2><i class="fas fa-search" style="color:var(--primary);margin-right:8px"></i>搜索结果：${esc(q)}</h2>
      <button class="btn btn-outline btn-sm" onclick="navigate('rooms')"><i class="fas fa-arrow-left"></i> 返回</button></div>`

    html += '<h3 style="margin:20px 0 10px;font-size:16px;font-weight:700"><i class="fas fa-server" style="color:var(--primary);margin-right:6px"></i>服务器（'+(data.servers?.length||0)+'条）</h3>'
    if (data.servers && data.servers.length) {
      data.servers.forEach(sv => {
        const loc = sv.cabinet?.room?.name && sv.cabinet?.cabinet_no
          ? `${sv.cabinet.room.name} → ${sv.cabinet.cabinet_no} → U${sv.start_u}`
          : '-'
        html += `<div class="search-result-item" onclick="navigate('server?id=${sv.id}')">
          <div class="sr-title">${esc(sv.name)} <span style="font-size:12px;color:var(--text-muted);font-weight:400">${esc(sv.purpose||'')}</span></div>
          <div class="sr-desc"><i class="fas fa-location-dot"></i> ${loc}  ·  SN：${esc(sv.asset_sn||'-')}  ·  ${sv.status}</div>
        </div>`
      })
    } else {
      html += '<div style="color:var(--text-muted);font-size:14px;margin-bottom:20px;padding:12px 0">未找到匹配的服务器</div>'
    }

    html += '<h3 style="margin:20px 0 10px;font-size:16px;font-weight:700"><i class="fas fa-network-wired" style="color:var(--primary);margin-right:6px"></i>IP 地址（'+(data.ips?.length||0)+'条）</h3>'
    if (data.ips && data.ips.length) {
      data.ips.forEach(ip => {
        const sv = ip.server
        const loc = sv?.cabinet?.room?.name && sv?.cabinet?.cabinet_no
          ? `${sv.cabinet.room.name} → ${sv.cabinet.cabinet_no} → U${sv.start_u}`
          : '-'
        html += `<div class="search-result-item" onclick="navigate('server?id=${ip.server_id}')">
          <div class="sr-title"><code>${esc(ip.address)}</code> <span style="font-size:12px;color:var(--text-muted);font-weight:400">${esc(ip.purpose||'')}</span></div>
          <div class="sr-desc"><i class="fas fa-server"></i> ${sv ? esc(sv.name) : '-'}  ·  <i class="fas fa-location-dot"></i> ${loc}  ·  网卡：${esc(ip.nic_name||'-')}</div>
        </div>`
      })
    } else {
      html += '<div style="color:var(--text-muted);font-size:14px;padding:12px 0">未找到匹配的 IP 地址</div>'
    }
    app.innerHTML = html
  } catch(e) { toast(e.message,'error') }
}

// ====== Custom Confirm ======
function showConfirm(msg, onConfirm, btnText='确认删除') {
  openModal(`<div style="text-align:center;padding:8px 0">
    <div style="font-size:44px;color:var(--danger);margin-bottom:12px;opacity:.85"><i class="fas fa-exclamation-triangle"></i></div>
    <h3 style="margin-bottom:8px;font-size:17px">确认操作</h3>
    <p style="color:var(--text-secondary);margin-bottom:24px;font-size:14px;line-height:1.6">${esc(msg)}</p>
    <div class="modal-actions" style="justify-content:center">
      <button class="btn btn-outline" onclick="closeModal()">取消</button>
      <button class="btn btn-danger" id="confirmBtn"><i class="fas fa-trash-can"></i> ${btnText}</button>
    </div>
  </div>`)
  document.getElementById('confirmBtn').onclick = () => { closeModal(); onConfirm() }
}

// ====== Utils ======
function esc(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML }
function formatDate(d) { if (!d) return ''; const t = new Date(d); return t.toLocaleDateString('zh-CN') + ' ' + t.toLocaleTimeString('zh-CN', {hour:'2-digit',minute:'2-digit'}) }
