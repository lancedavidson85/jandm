/* Showcase site logic. Content comes from data/catalogue.js (window.CATALOGUE). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PLACEHOLDER = 'assets/img/placeholder.svg';
  const ICON = {
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>',
    layers: '<svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    tick: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>'
  };
  let C, S;
  const state = { cat: 'all', q: '' };
  const items = () => (C.items || []).filter(i => i.active !== false);
  const byId = id => items().find(i => i.id === id);
  const catOf = id => (C.categories || []).find(c => c.id === id) || { id, name: id };
  const catClass = id => /laser|engrav/i.test(id) ? 'laser' : 'print';
  const img = i => (i.images && i.images[0]) || PLACEHOLDER;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }

  async function load() {
    let data = window.CATALOGUE;
    if (new URLSearchParams(location.search).has('preview') && window.SiteStore) {
      try { const d = await SiteStore.get('draft'); if (d) { data = d; $('#previewBanner').hidden = false; } } catch (e) { /* ignore */ }
    }
    if (!data) { document.body.innerHTML = '<p style="padding:40px">Content not found. Check data/catalogue.js.</p>'; return; }
    C = data; S = C.settings || {}; init();
  }

  function bindSettings() {
    $$('[data-bind]').forEach(el => { const v = S[el.dataset.bind]; if (v) el.textContent = v; });
    if (S.businessName) document.title = `${S.businessName} | 3D Printing & Laser Engraving`;
    const email = S.email || '';
    [$('#footerEmail'), $('#directEmail')].forEach(a => { if (a) { a.textContent = email; a.href = 'mailto:' + email; } });
    $('#footerPhone').innerHTML = S.phone ? `<a href="tel:${esc(S.phone.replace(/\s/g, ''))}">${esc(S.phone)}</a>` : '';
    $('#year').textContent = new Date().getFullYear();
    const soc = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok']].filter(([k]) => S[k]);
    $('#socials').innerHTML = soc.map(([k, n]) => `<a href="${esc(S[k])}" target="_blank" rel="noopener">${n}</a>`).join('');
    $('#faqList').innerHTML = (S.faq || []).filter(f => f.q).map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
    $('#faq').hidden = !(S.faq || []).some(f => f.q);
    if ($('#formMode')) {
      $('#formMode').textContent = S.formEndpoint ? 'Your enquiry is sent to us securely. We never share your details.' : 'This opens your email app with everything filled in, ready to send.';
      $('#sendBtn').textContent = S.formEndpoint ? 'Send enquiry' : 'Send enquiry by email';
      $('#mailAppBtn').hidden = !S.formEndpoint;
    }
  }

  function renderServices() {
    $('#servicesGrid').innerHTML = (C.categories || []).map(c => {
      const n = items().filter(i => i.category === c.id).length;
      return `<article class="service ${catClass(c.id)} reveal"><div class="service-media"><img src="${esc(c.image || PLACEHOLDER)}" alt="" loading="lazy"></div>
        <div class="service-body"><h3>${esc(c.name)}</h3><p>${esc(c.description || '')}</p>
        ${(c.highlights || []).length ? `<ul>${c.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
        <button class="btn btn-outline" data-cat="${esc(c.id)}">View ${n} example${n === 1 ? '' : 's'}</button></div></article>`;
    }).join('');
    $('#chips').innerHTML = [{ id: 'all', name: 'All work' }, ...(C.categories || [])].map(c => `<button class="chip" data-chip="${esc(c.id)}">${esc(c.name)}</button>`).join('');
  }

  function card(i) {
    const b = [`<span class="badge ${catClass(i.category)}">${esc(catOf(i.category).name)}</span>`];
    if (i.personalisable) b.push('<span class="badge">Personalisable</span>');
    const n = (i.images || []).length;
    return `<article class="card w-card reveal" data-open="${esc(i.id)}" tabindex="0" role="button" aria-label="${esc(i.name)}">
      <div class="w-media"><img src="${esc(img(i))}" alt="${esc(i.name)}" loading="lazy"><div class="badges">${b.join('')}</div>${n > 1 ? `<span class="badge count">${n} photos</span>` : ''}</div>
      <div class="w-info"><h3>${esc(i.name)}</h3><p>${esc(i.summary || '')}</p>
      <div class="w-foot"><span class="price-guide">${esc(i.priceGuide || '')}</span><span class="more">Find out more &rarr;</span></div></div></article>`;
  }

  function renderWork() {
    const q = state.q.trim().toLowerCase();
    const order = new Map((C.items || []).map((x, n) => [x.id, n]));
    const list = items().filter(i => (state.cat === 'all' || i.category === state.cat) &&
      (!q || [i.name, i.summary, i.description, i.materials, catOf(i.category).name, ...(i.tags || [])].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || order.get(a.id) - order.get(b.id));
    $('#workGrid').innerHTML = list.length ? list.map(card).join('') : '<div class="empty">Nothing matches that yet, but we can probably make it. <a href="#enquire">Ask us</a>.</div>';
    $$('.chip').forEach(c => c.classList.toggle('active', c.dataset.chip === state.cat));
    observe();
  }

  function fillItemSelect() {
    const groups = (C.categories || []).map(c => {
      const list = items().filter(i => i.category === c.id);
      return list.length ? `<optgroup label="${esc(c.name)}">${list.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</optgroup>` : '';
    }).join('');
    $('#itemSelect').innerHTML = `<option value="">General enquiry</option><option value="custom">Something custom / my own idea</option>${groups}`;
  }

  function openItem(id, push = true) {
    const i = byId(id); if (!i) return;
    const imgs = i.images && i.images.length ? i.images : [PLACEHOLDER];
    let cur = 0;
    $('#itemBody').innerHTML = `<div class="im"><button class="close-x" data-close aria-label="Close">${ICON.close}</button>
      <div class="im-gallery"><img class="im-main" id="imMain" src="${esc(imgs[0])}" alt="${esc(i.name)}">
        ${imgs.length > 1 ? `<button class="im-nav prev" data-step="-1" aria-label="Previous photo">&#8249;</button><button class="im-nav next" data-step="1" aria-label="Next photo">&#8250;</button>
        <div class="im-thumbs">${imgs.map((s, n) => `<button class="${n ? '' : 'active'}" data-thumb="${n}"><img src="${esc(s)}" alt=""></button>`).join('')}</div>` : ''}</div>
      <div class="im-info"><span class="im-cat ${catClass(i.category)}">${esc(catOf(i.category).name)}</span><h2>${esc(i.name)}</h2>
        <p class="im-desc">${esc(i.description || i.summary || '')}</p>
        <ul class="facts">
          ${i.priceGuide ? `<li>${ICON.tag}<span><strong>Price guide:</strong> ${esc(i.priceGuide)}</span></li>` : ''}
          ${i.materials ? `<li>${ICON.layers}<span><strong>Materials:</strong> ${esc(i.materials)}</span></li>` : ''}
          ${i.leadTime ? `<li>${ICON.clock}<span><strong>Typical turnaround:</strong> ${esc(i.leadTime)}</span></li>` : ''}
          ${i.personalisable ? `<li>${ICON.pen}<span><strong>Can be personalised</strong> with names, dates, photos or messages</span></li>` : ''}
          <li>${ICON.tick}<span>Made to order and can be adapted to your size and colours</span></li>
        </ul>
        <button class="btn btn-primary full" data-enquire="${esc(i.id)}">${ICON.mail} Enquire about this</button>
        <button class="btn btn-outline full" data-share="${esc(i.id)}">Copy link to share</button>
      </div></div>`;
    const m = $('#itemModal');
    const show = n => { cur = (n + imgs.length) % imgs.length; $('#imMain').src = imgs[cur]; $$('[data-thumb]', m).forEach(b => b.classList.toggle('active', +b.dataset.thumb === cur)); };
    m.onclick = e => {
      if (e.target === m || e.target.closest('[data-close]')) return closeItem();
      const th = e.target.closest('[data-thumb]'); if (th) show(+th.dataset.thumb);
      const st = e.target.closest('[data-step]'); if (st) show(cur + +st.dataset.step);
      if (e.target.closest('[data-share]')) {
        const url = location.href.split('#')[0] + '#item/' + i.id;
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Link copied'), () => prompt('Copy this link:', url));
      }
      const en = e.target.closest('[data-enquire]'); if (en) { closeItem(); prefill(en.dataset.enquire); }
    };
    m.onkeydown = e => { if (imgs.length > 1 && e.key === 'ArrowRight') show(cur + 1); if (imgs.length > 1 && e.key === 'ArrowLeft') show(cur - 1); };
    if (!m.open) m.showModal();
    m.querySelector('.im-info').scrollTop = 0;
    if (push && location.hash !== '#item/' + i.id) history.pushState(null, '', '#item/' + i.id);
  }
  function closeItem() { const m = $('#itemModal'); if (m.open) m.close(); }

  function prefill(id) {
    resetForm();
    const f = $('#enquiryForm');
    if (id === 'custom') f.item.value = 'custom';
    else { const i = byId(id); if (i) { f.item.value = i.id; f.service.value = catClass(i.category) === 'laser' ? 'Laser engraving' : '3D printing'; } }
    $('#enquire').scrollIntoView();
    setTimeout(() => f.name.focus({ preventScroll: true }), 500);
  }

  let formHTML;
  function resetForm() { if (!$('#enquiryForm')) { $('#formCard').innerHTML = formHTML; fillItemSelect(); bindForm(); bindSettings(); } }
  function collect() {
    const d = Object.fromEntries(new FormData($('#enquiryForm')));
    const it = d.item && d.item !== 'custom' ? byId(d.item) : null;
    d.itemName = it ? it.name : (d.item === 'custom' ? 'Something custom' : 'General enquiry');
    d.subject = `Website enquiry: ${d.itemName} (${d.name})`;
    d.text = [`New enquiry from the ${S.businessName || ''} website`, '', `Name: ${d.name}`, `Email: ${d.email}`, `Phone: ${d.phone || '-'}`, '',
      `Interested in: ${d.itemName}`, `Service: ${d.service}`, `Quantity: ${d.quantity || 1}`,
      `Needed by: ${d.neededBy ? new Date(d.neededBy).toLocaleDateString('en-GB') : '-'}`, `Personalisation: ${d.personalisation || '-'}`, '', 'Details:', d.details].join('\n');
    return d;
  }
  function validate() {
    const f = $('#enquiryForm'); let ok = true;
    $$('.invalid', f).forEach(el => el.classList.remove('invalid'));
    ['name', 'email', 'details'].forEach(n => { if (!f[n].value.trim()) { f[n].classList.add('invalid'); ok = false; } });
    if (f.email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) { f.email.classList.add('invalid'); ok = false; }
    if (!f.consent.checked) ok = false;
    $('#formErr').textContent = ok ? '' : (f.consent.checked ? 'Please complete the highlighted fields.' : 'Please complete the highlighted fields and tick the consent box.');
    if (!ok) ($('.invalid', f) || f.consent).focus();
    return ok;
  }
  const mailtoUrl = d => `mailto:${S.email || ''}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.text)}`;
  function showDone(d, mode) {
    const first = esc((d.name || '').trim().split(' ')[0]);
    const msg = mode === 'sent'
      ? `<h3>Thanks${first ? ', ' + first : ''}! Your enquiry has been sent.</h3><p>${esc(S.responseTime || 'We will be in touch soon.')}</p>`
      : `<h3>Nearly there${first ? ', ' + first : ''}!</h3><p>Your email app should have opened with your enquiry filled in and addressed to <strong>${esc(S.email)}</strong>. Just press <strong>Send</strong>.</p>
         <p class="muted small">Nothing opened? Email <a href="mailto:${esc(S.email)}">${esc(S.email)}</a>, or copy your enquiry below and paste it into any email.</p>`;
    $('#formCard').innerHTML = `<div class="done"><div class="tick">${ICON.tick}</div>${msg}
      <div class="btn-row">${mode === 'mail' ? `<a class="btn btn-primary" href="${esc(mailtoUrl(d))}">Open email again</a><button class="btn btn-outline" id="copyEnq">Copy enquiry</button>` : ''}
      <button class="btn btn-outline" id="newEnq">Send another enquiry</button></div></div>`;
    $('#newEnq').onclick = () => { resetForm(); $('#enquiryForm').name.focus(); };
    const cp = $('#copyEnq');
    if (cp) cp.onclick = () => navigator.clipboard.writeText(`To: ${S.email}\nSubject: ${d.subject}\n\n${d.text}`).then(() => toast('Enquiry copied'), () => toast('Copy not available'));
  }
  function openMail(d) { window.location.href = mailtoUrl(d); showDone(d, 'mail'); }
  function bindForm() {
    const f = $('#enquiryForm');
    f.addEventListener('input', e => e.target.classList.remove('invalid'));
    f.onsubmit = async e => {
      e.preventDefault();
      if (!validate()) return;
      const d = collect();
      if (d._gotcha) { showDone(d, 'sent'); return; }
      if (!S.formEndpoint) return openMail(d);
      const btn = $('#sendBtn'); btn.disabled = true; btn.textContent = 'Sending...';
      try {
        const payload = { name: d.name, email: d.email, phone: d.phone, interestedIn: d.itemName, service: d.service, quantity: d.quantity, neededBy: d.neededBy, personalisation: d.personalisation, details: d.details, _subject: d.subject, _replyto: d.email, message: d.text };
        const r = await fetch(S.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
        if (!r.ok) throw new Error(r.status);
        showDone(d, 'sent');
      } catch (err) {
        btn.disabled = false; btn.textContent = 'Send enquiry';
        $('#formErr').innerHTML = 'Sorry, that did not send. <button type="button" class="btn btn-outline" id="fallbackMail" style="margin-top:8px;width:100%">Send using my email app instead</button>';
        $('#fallbackMail').onclick = () => openMail(d);
      }
    };
    $('#mailAppBtn').onclick = () => { if (validate()) openMail(collect()); };
  }
  let io;
  function observe() {
    if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(el => el.classList.add('in')); return; }
    io = io || new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -40px' });
    $$('.reveal:not(.in)').forEach(el => io.observe(el));
  }
  function route() { const m = location.hash.match(/^#item\/(.+)$/); if (m) openItem(decodeURIComponent(m[1]), false); else closeItem(); }
  function init() {
    formHTML = $('#formCard').innerHTML;
    bindSettings(); renderServices(); renderWork(); fillItemSelect(); bindForm(); observe();
    document.addEventListener('click', e => {
      const o = e.target.closest('[data-open]'); if (o) return openItem(o.dataset.open);
      const c = e.target.closest('[data-cat]'); if (c) { state.cat = c.dataset.cat; renderWork(); $('#work').scrollIntoView(); return; }
      const ch = e.target.closest('[data-chip]'); if (ch) { state.cat = ch.dataset.chip; renderWork(); return; }
      const p = e.target.closest('[data-prefill]'); if (p) { e.preventDefault(); prefill(p.dataset.prefill); return; }
      if (e.target.closest('.nav-links a')) { $('#navLinks').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open]')) { e.preventDefault(); openItem(e.target.dataset.open); } });
    $('#itemModal').addEventListener('close', () => { if (location.hash.startsWith('#item/')) history.pushState(null, '', location.pathname + location.search); });
    $('#menuBtn').onclick = () => { const open = $('#navLinks').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', open); };
    $('#searchInput').oninput = e => { state.q = e.target.value; renderWork(); };
    window.addEventListener('scroll', () => $('#siteHeader').classList.toggle('scrolled', scrollY > 10), { passive: true });
    window.addEventListener('popstate', route);
    route();
  }
  load();
})();
