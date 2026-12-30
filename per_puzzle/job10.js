(async () => {
  if (window.__apJob10 && window.__apJob10.running) return JSON.stringify({already: true});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const META = 'https://raw.githubusercontent.com/bdunn77/amber-porch-samples/main/per_puzzle/listing_meta_all.json';
  let KEYS = window.__apKeys || [];
  if (!KEYS.length) {
    const _kr = await fetch('https://cdn.jsdelivr.net/gh/bdunn77/amber-porch-samples@main/per_puzzle/needed_keys.json?t=' + Date.now(), {cache: 'no-store'});
    KEYS = await _kr.json();
  }

  const fetchT = async (w, url, ms) => {
    const ctl = new w.AbortController();
    const t = w.setTimeout(() => { try { ctl.abort(); } catch (e) {} }, ms);
    try { return await w.fetch(url, {cache: 'no-store', signal: ctl.signal}); }
    finally { w.clearTimeout(t); }
  };

  const meta = await (async () => {
    const r = await fetchT(window, META + '?t=' + Date.now(), 45000);
    return await r.json();
  })();

  let state = {};
  try { state = JSON.parse(localStorage.getItem('ap_payhip_job10') || '{}'); } catch (e) { state = {}; }
  state.done = state.done || {};
  const save = () => { try { localStorage.setItem('ap_payhip_job10', JSON.stringify(state)); } catch (e) {} };

  const logarr = [];
  const log = (s) => {
    const line = new Date().toISOString().slice(11, 19) + ' ' + s;
    logarr.push(line);
    if (logarr.length > 200) logarr.splice(0, 100);
    try { localStorage.setItem('ap_payhip_job10_log', JSON.stringify(logarr.slice(-60))); } catch (e) {}
  };
  const job = window.__apJob10 = {running: true, log: logarr, state};

  const waitFor = async (fn, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      let v = null;
      try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      await sleep(400);
    }
    return null;
  };

  const fetchBytes = async (w, name, minSize) => {
    const bases = [
      'https://cdn.jsdelivr.net/gh/bdunn77/amber-porch-samples@main/per_puzzle/',
      'https://raw.githubusercontent.com/bdunn77/amber-porch-samples/main/per_puzzle/'
    ];
    for (let attempt = 0; attempt < 3; attempt++) {
      for (const base of bases) {
        try {
          const r = await fetchT(w, base + name + '?t=' + Date.now(), 45000);
          if (!r.ok) continue;
          const b = await r.blob();
          if (b.size >= minSize) return b;
        } catch (e) {}
      }
      await sleep(1500 * (attempt + 1));
    }
    return null;
  };

  const URL_ADD = 'https://payhip.com/product/add/digital';

  const doOne = async (m) => {
    let w = window.open(URL_ADD, '_ap_single', 'width=1200,height=900');
    if (!w) return {err: 'popup blocked'};
    let oldDoc = null;
    try { oldDoc = w.document; } catch (e) { oldDoc = null; }
    try { w.location.href = URL_ADD; } catch (e) {}

    const d = await waitFor(() => {
      try {
        const doc = w.document;
        if (!doc || doc === oldDoc) return null;
        if (doc.readyState !== 'complete') return null;
        if (!w.Quill) return null;
        const ed = doc.querySelector('.ql-editor');
        if (!doc.querySelector('#p_name') || !doc.querySelector('#addsubmit') || !ed) return null;
        if (!ed.closest('.ql-container')) return null;
        if (doc.querySelector('#p_name').value) return null;
        return doc;
      } catch (e) { return null; }
    }, 90000);
    if (!d) return {err: 'form not ready'};

    const set = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', {bubbles: true})); el.dispatchEvent(new w.Event('change', {bubbles: true})); };
    set(d.querySelector('#p_name'), m.title);
    set(d.querySelector('#p_price'), '0.00');

    const ed = d.querySelector('.ql-editor');
    const q = w.Quill.find(ed.closest('.ql-container'));
    if (!q) return {err: 'no quill'};
    q.setText(m.desc);
    const text = q.getText();
    for (const u of (m.desc.match(/https:\/\/[^\s]+/g) || [])) {
      const i = text.indexOf(u);
      if (i >= 0) { try { q.formatText(i, u.length, 'link', u); } catch (e) {} }
    }

    const b1 = await fetchBytes(w, m.safe + '.pdf', 20000);
    if (!b1) return {err: 'pdf fetch failed'};
    const f1 = new w.File([b1], 'Amber_Porch_' + m.safe + '.pdf', {type: 'application/pdf'});
    const inp = d.querySelectorAll('input[type=file]')[0];
    if (!inp) return {err: 'no file input'};
    const dt1 = new w.DataTransfer(); dt1.items.add(f1); inp.files = dt1.files;
    inp.dispatchEvent(new w.Event('change', {bubbles: true}));
    const up = await waitFor(() => {
      const row = d.querySelector('.upload-ebook-row');
      return (row && /\(\s*\d+(?:\.\d+)?\s*(kb|mb)\s*\)/i.test(row.innerText)) ? true : null;
    }, 180000);
    if (!up) return {err: 'pdf upload timeout'};

    const b2 = await fetchBytes(w, m.safe + '.png', 5000);
    if (!b2) return {err: 'cover fetch failed'};
    const f2 = new w.File([b2], m.safe + '_cover.png', {type: 'image/png'});
    const cinp = [...d.querySelectorAll('input[type=file]')].find((e) => e.closest('.upload-preview-img-row'));
    if (!cinp) return {err: 'no cover input'};
    const dt2 = new w.DataTransfer(); dt2.items.add(f2); cinp.files = dt2.files;
    cinp.dispatchEvent(new w.Event('change', {bubbles: true}));
    await waitFor(() => d.querySelectorAll('.upload-preview-img-row img').length > 0 ? true : null, 60000);
    await sleep(1200);

    d.querySelector('#addsubmit').click();
    const ok = await waitFor(() => { try { return /addit/.test(w.location.pathname) ? true : null; } catch (e) { return null; } }, 90000);
    if (!ok) {
      let snap = '';
      try { snap = w.document.body.innerText.replace(/\s+/g, ' ').slice(0, 160); } catch (e) {}
      return {err: 'submit failed', snap};
    }
    return {submitted: true};
  };

  const todo = meta.filter((m) => KEYS.includes(m.key));
  job.todo = todo.length;

  (async () => {
    for (const m of todo) {
      if (state.done[m.key] && String(state.done[m.key]).startsWith('NEW:')) continue;
      let res;
      try {
        res = await Promise.race([
          doOne(m),
          sleep(420000).then(() => ({err: 'watchdog timeout'}))
        ]);
      } catch (e) { res = {err: String(e)}; }
      if (res && res.submitted) {
        state.done[m.key] = 'NEW:' + m.title;
        log('NEW ' + m.key);
      } else {
        state.done[m.key] = 'FAILED:' + ((res && res.err) || 'unknown');
        log('FAIL ' + m.key + ' ' + JSON.stringify(res).slice(0, 200));
      }
      save();
      await sleep(900);
    }
    job.running = false;
    job.finished = true;
    log('DONE');
  })();

  return JSON.stringify({started: true, todo: todo.length, keys: KEYS});
})()