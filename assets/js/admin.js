/* Content Manager: edit showcase items and settings in the browser, then publish to GitHub Pages or download files. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const PLACEHOLDER = 'assets/img/placeholder.svg';
  const GH_KEY = 'jm_creations_gh';
  const isData = s => typeof s === 'string' && s.startsWith('data:');
  const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const svg = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    up: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'), down: svg('<path d="M12 5v14M5 12l7 7 7-7"/>'),
    eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: svg('<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.3"/>'),
    dup: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), del: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')
  };
  let live = clone(window.CATALOGUE || { settings: {}, categories: [], items: [] });
  let data, dirty = false, editIdx = -1, edImages = [], saveTimer;
  function toast(msg, type) { const t = $('#toast'); t.textContent = msg; t.className = 'toast show ' + (type || ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = 'toast', 2800); }
  function normalise(d) {
    d.settings = d.settings || {}; d.categories = d.categories || []; d.items = d.items || []; d.settings.faq = d.settings.faq || [];
    d.categories.forEach(c => c.highlights = c.highlights || []);
    d.items.forEach(i => { i.images = i.images || []; i.tags = i.tags || []; if (i.active === undefined) i.active = true; });
    return d;
  }
  function markDirty() {
    dirty = true; data._dirty = true; data.updatedAt = new Date().toISOString(); renderStatus();
    clearTimeout(saveTimer); saveTimer = setTimeout(() => SiteStore.set('draft', data).catch(e => toast('Could not save draft: ' + e.message, 'error')), 250);
  }
  function renderStatus() { const s = $('#status'); s.textContent = dirty ? 'Unpublished changes' : 'Live and up to date'; s.classList.toggle('dirty', dirty); $('#siteTitle').textContent = data.settings.businessName || 'My site'; }

  function renderItems() {
    const q = $('#iSearch').value.toLowerCase(), cat = $('#iCat').value, st = $('#iState').value;
    const catName = id => (data.categories.find(c => c.id === id) || {}).name || id || 'Uncategorised';
    $('#iCat').innerHTML = '<option value="">All categories</option>' + data.categories.map(c => `<option value="${esc(c.id)}"${c.id === cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    const rows = data.items.map((it, i) => ({ it, i })).filter(({ it }) =>
      (!q || [it.name, it.id, it.summary, ...(it.tags || [])].join(' ').toLowerCase().includes(q)) && (!cat || it.category === cat) &&
      (!st || (st === 'active' && it.active) || (st === 'hidden' && !it.active) || (st === 'featured' && it.featured)));
    $('#iCount').textContent = `${data.items.length} items, ${data.items.filter(i => i.active).length} visible on the website`;
    $('#itemRows').innerHTML = rows.length ? rows.map(({ it, i }) => `<div class="row" data-i="${i}">
        <img src="${esc(it.images[0] || PLACEHOLDER)}" alt="">
        <div><strong data-act="edit">${esc(it.name)}</strong><span class="muted">${esc(catName(it.category))} &middot; ${it.images.length} photo${it.images.length === 1 ? '' : 's'}</span></div>
        <div class="pg muted">${esc(it.priceGuide || '')}</div>
        <div class="tags">${it.active ? '<span class="tag on">Visible</span>' : '<span class="tag off">Hidden</span>'}${it.featured ? '<span class="tag feat">Featured</span>' : ''}${it.images.some(isData) ? '<span class="tag new">New photos</span>' : ''}</div>
        <div class="actions"><button data-act="up" title="Move up">${IC.up}</button><button data-act="down" title="Move down">${IC.down}</button><button data-act="toggle" title="${it.active ? 'Hide' : 'Show'}">${it.active ? IC.eye : IC.eyeOff}</button><button data-act="dup" title="Duplicate">${IC.dup}</button><button data-act="edit" title="Edit">${IC.edit}</button><button data-act="del" title="Delete">${IC.del}</button></div></div>`).join('')
      : '<div class="empty">No items found.</div>';
  }
  $('#itemRows').addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const i = +a.closest('.row').dataset.i, it = data.items[i];
    switch (a.dataset.act) {
      case 'edit': return openEditor(i);
      case 'up': if (i > 0) { data.items.splice(i - 1, 0, data.items.splice(i, 1)[0]); markDirty(); } break;
      case 'down': if (i < data.items.length - 1) { data.items.splice(i + 1, 0, data.items.splice(i, 1)[0]); markDirty(); } break;
      case 'toggle': it.active = !it.active; markDirty(); toast(it.active ? 'Item visible' : 'Item hidden'); break;
      case 'dup': { const c = clone(it); c.name += ' (copy)'; c.id = uniqueId(slug(c.name)); c.active = false; data.items.splice(i + 1, 0, c); markDirty(); toast('Duplicated (hidden until you edit it)'); break; }
      case 'del': if (confirm(`Delete "${it.name}"?`)) { data.items.splice(i, 1); markDirty(); toast('Item deleted'); } break;
    }
    renderItems();
  });
  ['iSearch', 'iCat', 'iState'].forEach(id => $('#' + id).addEventListener('input', renderItems));
  function uniqueId(base, skip = -1) { let id = base || 'item', n = 2; while (data.items.some((x, i) => x.id === id && i !== skip)) id = `${base}-${n++}`; return id; }

  const F = () => $('#iForm').elements;
  function openEditor(i) {
    editIdx = i;
    const it = i >= 0 ? data.items[i] : { name: '', id: '', category: (data.categories[0] || {}).id, summary: '', description: '', images: [], priceGuide: '', materials: '', leadTime: '', personalisable: false, featured: false, active: true, tags: [] };
    $('#edTitle').textContent = i >= 0 ? 'Edit item' : 'New item';
    const f = F();
    f.category.innerHTML = data.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    f.name.value = it.name; f.id.value = it.id; f.id.dataset.auto = i < 0 ? '1' : '';
    f.category.value = it.category || ''; f.summary.value = it.summary || ''; f.description.value = it.description || '';
    f.priceGuide.value = it.priceGuide || ''; f.materials.value = it.materials || ''; f.leadTime.value = it.leadTime || '';
    f.personalisable.checked = !!it.personalisable; f.active.checked = !!it.active; f.featured.checked = !!it.featured; f.tags.value = (it.tags || []).join(', ');
    edImages = [...(it.images || [])]; renderThumbs();
    $('#editor').showModal(); f.name.focus();
  }
  $('#addItem').onclick = () => { if (!data.categories.length) { toast('Add a category in Site settings first', 'error'); return; } openEditor(-1); };
  $('#edCancel').onclick = () => $('#editor').close();
  F().name.addEventListener('input', e => { if (F().id.dataset.auto) F().id.value = slug(e.target.value); });
  F().id.addEventListener('input', () => F().id.dataset.auto = '');
  $('#iForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = F(), old = editIdx >= 0 ? data.items[editIdx] : {};
    const it = { ...old, id: uniqueId(slug(f.id.value || f.name.value), editIdx), name: f.name.value.trim(), category: f.category.value,
      summary: f.summary.value.trim(), description: f.description.value.trim(), images: edImages.slice(),
      priceGuide: f.priceGuide.value.trim(), materials: f.materials.value.trim(), leadTime: f.leadTime.value.trim(),
      personalisable: f.personalisable.checked, featured: f.featured.checked, active: f.active.checked,
      tags: f.tags.value.split(',').map(t => t.trim()).filter(Boolean), createdAt: old.createdAt || new Date().toISOString().slice(0, 10) };
    if (editIdx >= 0) data.items[editIdx] = it; else data.items.unshift(it);
    markDirty(); renderItems(); $('#editor').close(); toast('Saved to draft. Publish when ready.');
  });

  /* Photos: same branded studio background as the rest of the site */
  function loadImg(file) { return new Promise((res, rej) => { const url = URL.createObjectURL(file), im = new Image(); im.onload = () => res({ im, url }); im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Unsupported image: ' + file.name)); }; im.src = url; }); }
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  async function fileToImage(file, studio) {
    const { im, url } = await loadImg(file); const c = document.createElement('canvas'), x = c.getContext('2d');
    if (!studio) {
      const s = Math.min(1, 1400 / Math.max(im.width, im.height)); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      x.drawImage(im, 0, 0, c.width, c.height);
    } else {
      const S = 1000, box = 880; c.width = c.height = S;
      const g = x.createRadialGradient(S / 2, S * 0.42, 0, S / 2, S * 0.42, S * 0.75); g.addColorStop(0, '#2e1e4e'); g.addColorStop(1, '#0a0811');
      x.fillStyle = g; x.fillRect(0, 0, S, S);
      const s = Math.min(box / im.width, box / im.height), w = Math.round(im.width * s), h = Math.round(im.height * s), px = (S - w) / 2, py = (S - h) / 2;
      x.save(); x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 40; x.shadowOffsetY = 18; rr(x, px, py, w, h, 22); x.fillStyle = '#000'; x.fill(); x.restore();
      x.save(); rr(x, px, py, w, h, 22); x.clip(); x.filter = 'contrast(1.05) saturate(1.06)'; x.drawImage(im, px, py, w, h); x.restore();
      rr(x, px, py, w, h, 22); x.lineWidth = 2; x.strokeStyle = '#7a4ec8'; x.stroke();
    }
    URL.revokeObjectURL(url); return c.toDataURL('image/jpeg', 0.85);
  }
  async function addFiles(files) {
    const studio = $('#studioToggle').checked;
    for (const f of [...files].filter(f => f.type.startsWith('image/'))) { try { edImages.push(await fileToImage(f, studio)); } catch (e) { toast(e.message, 'error'); } }
    renderThumbs();
  }
  let dragFrom = -1;
  function renderThumbs() { $('#thumbs').innerHTML = edImages.map((s, i) => `<div class="thumb" draggable="true" data-ti="${i}"><img src="${esc(s)}" alt="">${i === 0 ? '<span class="cover">Cover</span>' : ''}${isData(s) ? '<span class="new">New</span>' : ''}<button type="button" data-rmimg="${i}" title="Remove">&times;</button></div>`).join(''); }
  $('#thumbs').addEventListener('click', e => { const b = e.target.closest('[data-rmimg]'); if (b) { edImages.splice(+b.dataset.rmimg, 1); renderThumbs(); } });
  $('#thumbs').addEventListener('dragstart', e => { const t = e.target.closest('.thumb'); if (t) dragFrom = +t.dataset.ti; });
  $('#thumbs').addEventListener('dragover', e => e.preventDefault());
  $('#thumbs').addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); const t = e.target.closest('.thumb'); if (!t || dragFrom < 0) return; edImages.splice(+t.dataset.ti, 0, edImages.splice(dragFrom, 1)[0]); dragFrom = -1; renderThumbs(); });
  $('#pickImg').onclick = () => $('#imgInput').click();
  $('#imgInput').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, () => drop.classList.remove('over')));
  drop.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

  function renderSettings() {
    $$('[data-s]').forEach(el => { el.value = data.settings[el.dataset.s] ?? ''; });
    $('#catRows').innerHTML = data.categories.map((c, i) => `<div class="sub-row cat-row" data-ci="${i}">
      <label style="margin:0" title="Click to change image"><img src="${esc(c.image || PLACEHOLDER)}" alt=""><input type="file" accept="image/*" hidden data-cimg></label>
      <div class="fields"><input data-cf="name" value="${esc(c.name)}" placeholder="Name"><input data-cf="id" value="${esc(c.id)}" placeholder="id">
      <input class="full" data-cf="description" value="${esc(c.description || '')}" placeholder="Short description">
      <input class="full" data-cf="highlights" value="${esc((c.highlights || []).join(', '))}" placeholder="Highlights, comma separated"></div>
      <button type="button" class="x" data-cdel title="Remove">&times;</button></div>`).join('');
    $('#faqRows').innerHTML = data.settings.faq.map((f, i) => `<div class="sub-row faq-row" data-fi="${i}"><input data-ff="q" value="${esc(f.q)}" placeholder="Question"><textarea data-ff="a" rows="2" placeholder="Answer">${esc(f.a)}</textarea><button type="button" class="x" data-fdel>&times;</button></div>`).join('');
  }
  $$('[data-s]').forEach(el => el.addEventListener('input', () => { data.settings[el.dataset.s] = el.value; markDirty(); }));
  $('#catRows').addEventListener('input', e => {
    const r = e.target.closest('[data-ci]'), c = data.categories[+r.dataset.ci], k = e.target.dataset.cf; if (!k) return;
    if (k === 'id') { const nid = slug(e.target.value); data.items.forEach(it => { if (it.category === c.id) it.category = nid; }); c.id = nid; }
    else if (k === 'highlights') c.highlights = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
    else c[k] = e.target.value;
    markDirty();
  });
  $('#catRows').addEventListener('change', async e => {
    if (!e.target.matches('[data-cimg]') || !e.target.files[0]) return;
    data.categories[+e.target.closest('[data-ci]').dataset.ci].image = await fileToImage(e.target.files[0], true); markDirty(); renderSettings();
  });
  $('#catRows').addEventListener('click', e => {
    if (!e.target.closest('[data-cdel]')) return;
    const i = +e.target.closest('[data-ci]').dataset.ci, used = data.items.filter(it => it.category === data.categories[i].id).length;
    if (used) { toast(`${used} item(s) use this category. Move them first.`, 'error'); return; }
    data.categories.splice(i, 1); markDirty(); renderSettings();
  });
  $('#addCat').onclick = () => { data.categories.push({ id: 'new-category-' + (data.categories.length + 1), name: 'New category', description: '', image: '', highlights: [] }); markDirty(); renderSettings(); };
  $('#faqRows').addEventListener('input', e => { const r = e.target.closest('[data-fi]'); data.settings.faq[+r.dataset.fi][e.target.dataset.ff] = e.target.value; markDirty(); });
  $('#faqRows').addEventListener('click', e => { if (e.target.closest('[data-fdel]')) { data.settings.faq.splice(+e.target.closest('[data-fi]').dataset.fi, 1); markDirty(); renderSettings(); } });
  $('#addFaq').onclick = () => { data.settings.faq.push({ q: '', a: '' }); markDirty(); renderSettings(); };

  function showTab(t) { $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === t)); $$('.tab-panel').forEach(p => p.hidden = p.id !== 'tab-' + t); if (t === 'settings') renderSettings(); if (t === 'items') renderItems(); }
  $('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); };
  $('#quickPublish').onclick = () => { showTab('publish'); if (ghReady(true)) publish(); };

  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i += 7) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; return h.toString(36) + str.length.toString(36); }
  function prepare() {
    const out = clone(data); delete out._dirty; out.updatedAt = new Date().toISOString();
    const uploads = new Map();
    const swap = (src, prefix) => { if (!isData(src)) return src; const path = `assets/img/items/${prefix}-${hash(src)}.jpg`; uploads.set(path, src); return path; };
    out.items.forEach(it => it.images = it.images.map(s => swap(s, it.id)));
    out.categories.forEach(c => c.image = swap(c.image, 'category-' + c.id));
    return { out, uploads: [...uploads].map(([path, src]) => ({ path, src })) };
  }
  const serialise = out => `/* Generated by the Content Manager (admin.html) on ${new Date().toLocaleString('en-GB')}. */\nwindow.CATALOGUE = ${JSON.stringify(out, null, 2)};\n`;
  const parseCatalogue = t => JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
  function utf8b64(str) { const b = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(bin); }
  function download(name, href) { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  function gh() { return { owner: $('#ghOwner').value.trim(), repo: $('#ghRepo').value.trim(), branch: $('#ghBranch').value.trim() || 'main', base: $('#ghBase').value.trim().replace(/^\/|\/$/g, ''), token: $('#ghToken').value.trim() }; }
  function ghReady(quiet) { const g = gh(); if (!g.owner || !g.repo || !g.token) { toast(quiet ? 'Set up GitHub below to publish' : 'Fill in GitHub username, repository and token first', 'error'); return false; } return true; }
  function saveGh() { const g = gh(); sessionStorage.setItem(GH_KEY, JSON.stringify(g)); if ($('#ghRemember').checked) localStorage.setItem(GH_KEY, JSON.stringify(g)); else localStorage.removeItem(GH_KEY); }
  function loadGh() {
    const g = JSON.parse(localStorage.getItem(GH_KEY) || sessionStorage.getItem(GH_KEY) || 'null');
    if (!g) { const m = location.hostname.match(/^([^.]+)\.github\.io$/); if (m) { $('#ghOwner').value = m[1]; const seg = location.pathname.split('/').filter(Boolean)[0]; if (seg && !seg.endsWith('.html')) $('#ghRepo').value = seg; } return; }
    $('#ghOwner').value = g.owner || ''; $('#ghRepo').value = g.repo || ''; $('#ghBranch').value = g.branch || ''; $('#ghBase').value = g.base || ''; $('#ghToken').value = g.token || '';
    $('#ghRemember').checked = !!localStorage.getItem(GH_KEY);
  }
  ['ghOwner', 'ghRepo', 'ghBranch', 'ghBase', 'ghToken'].forEach(id => $('#' + id).addEventListener('change', saveGh));
  $('#ghRemember').addEventListener('change', saveGh);
  const repoPath = p => { const b = gh().base; return (b ? b + '/' : '') + p; };
  const encPath = p => p.split('/').map(encodeURIComponent).join('/');
  async function api(path, opts = {}, raw = false) {
    const g = gh();
    const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}${path}`, { ...opts, headers: { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: `Bearer ${g.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
    if (r.status === 404) return null;
    if (!r.ok) { let m = ''; try { m = (await r.json()).message; } catch (e) { } throw new Error(`GitHub ${r.status}: ${m || r.statusText}`); }
    return raw ? r.text() : r.json();
  }
  async function putFile(path, b64, message) {
    const g = gh(), full = repoPath(path);
    const cur = await api(`/contents/${encPath(full)}?ref=${encodeURIComponent(g.branch)}`);
    const sha = cur && !Array.isArray(cur) ? cur.sha : undefined;
    return api(`/contents/${encPath(full)}`, { method: 'PUT', body: JSON.stringify({ message, content: b64, branch: g.branch, ...(sha ? { sha } : {}) }) });
  }
  const log = m => { const l = $('#log'); l.hidden = false; l.textContent += m + '\n'; l.scrollTop = l.scrollHeight; };
  async function busy(btn, fn) { btn.disabled = true; try { await fn(); } catch (e) { log('ERROR: ' + e.message); toast(e.message, 'error'); } finally { btn.disabled = false; } }
  $('#ghTest').onclick = e => { if (!ghReady()) return; saveGh(); $('#log').textContent = ''; busy(e.target, async () => {
    const r = await api(''); if (!r) throw new Error('Repository not found, or the token cannot access it.');
    log(`Connected to ${r.full_name} (default branch: ${r.default_branch}).`);
    log(r.permissions && r.permissions.push ? 'Write access confirmed.' : 'Warning: token may not have write access (Contents: Read and write).');
    const f = await api(`/contents/${encPath(repoPath('data/catalogue.js'))}?ref=${encodeURIComponent(gh().branch)}`);
    log(f ? 'Found data/catalogue.js.' : 'data/catalogue.js not found. Check the branch and site folder.'); toast('Connection OK');
  }); };
  $('#ghPull').onclick = e => { if (!ghReady()) return; saveGh();
    if (dirty && !confirm('Replace your unpublished draft with the latest version from GitHub?')) return;
    $('#log').textContent = ''; busy(e.target, async () => {
      const txt = await api(`/contents/${encPath(repoPath('data/catalogue.js'))}?ref=${encodeURIComponent(gh().branch)}`, {}, true);
      if (!txt) throw new Error('data/catalogue.js not found');
      live = parseCatalogue(txt); data = normalise(clone(live)); dirty = false; await SiteStore.del('draft');
      renderStatus(); renderItems(); renderSettings(); log(`Loaded ${data.items.length} items from GitHub.`); toast('Pulled latest content');
    }); };
  async function publish() {
    saveGh(); $('#log').textContent = '';
    await busy($('#ghPublish'), async () => {
      const { out, uploads } = prepare();
      log(`Publishing ${out.items.length} items${uploads.length ? ` and ${uploads.length} new photo(s)` : ''}...`);
      for (const [i, u] of uploads.entries()) { log(`  [${i + 1}/${uploads.length}] Uploading ${u.path}`); await putFile(u.path, u.src.split(',')[1], `Add photo ${u.path.split('/').pop()}`); }
      log('  Updating data/catalogue.js');
      await putFile('data/catalogue.js', utf8b64(serialise(out)), `Update content (${out.items.length} items)`);
      live = clone(out); data = normalise(clone(out)); dirty = false; await SiteStore.del('draft');
      renderStatus(); renderItems(); log('Done. GitHub Pages usually refreshes within 1 to 2 minutes.'); toast('Published!');
    });
  }
  $('#ghPublish').onclick = () => { if (ghReady()) publish(); };
  $('#dlCatalogue').onclick = () => {
    const { out, uploads } = prepare();
    uploads.forEach((u, i) => setTimeout(() => download(u.path.split('/').pop(), u.src), i * 350));
    setTimeout(() => download('catalogue.js', URL.createObjectURL(new Blob([serialise(out)], { type: 'text/javascript' }))), uploads.length * 350);
    toast(uploads.length ? `Downloading catalogue.js + ${uploads.length} photo(s)` : 'Downloading catalogue.js');
  };
  $('#exportJson').onclick = () => download(`jm-creations-backup-${new Date().toISOString().slice(0, 10)}.json`, URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })));
  $('#importJson').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = normalise(JSON.parse(await f.text())); if (!Array.isArray(d.items)) throw new Error('Not a valid backup'); data = d; markDirty(); renderItems(); renderSettings(); toast('Backup imported as draft'); }
    catch (err) { toast('Import failed: ' + err.message, 'error'); }
    e.target.value = '';
  };
  $('#discard').onclick = async () => { if (!confirm('Discard all unpublished changes?')) return; await SiteStore.del('draft'); data = normalise(clone(live)); dirty = false; renderStatus(); renderItems(); renderSettings(); toast('Draft discarded'); };
  (async function init() {
    let d = null; try { d = await SiteStore.get('draft'); } catch (e) { }
    if (d && d._dirty) { data = normalise(d); dirty = true; } else data = normalise(clone(live));
    loadGh(); renderStatus(); renderItems(); renderSettings();
  })();
})();
