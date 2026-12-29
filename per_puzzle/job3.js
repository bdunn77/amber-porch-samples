(async () => {
  if (window.__apJob3 && window.__apJob3.running) return JSON.stringify({already: true});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const META = 'https://raw.githubusercontent.com/bdunn77/amber-porch-samples/main/per_puzzle/listing_meta.json';
  const meta = await (await fetch(META, {cache: 'no-store'})).json();
  let state = {};
  try { state = JSON.parse(localStorage.getItem('ap_payhip_job3') || '{}'); } catch (e) { state = {}; }
  state.done = state.done || {};
  state.done['ws|3|27'] = state.done['ws|3|27'] || 'https://payhip.com/b/5TKr6';
  const save = () => { try { localStorage.setItem('ap_payhip_job3', JSON.stringify(state)); } catch (e) {} };
  save();
  const job = window.__apJob3 = {running: true, log: [], total: meta.length, state};
  const log = (s) => { job.log.push(new Date().toISOString().slice(11, 19) + ' ' + s); if (job.log.length > 800) job.log.splice(0, 400); };

  const waitFor = async (fn, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      let v = null;
      try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      await sleep(500);
    }
    return null;
  };

  const doOne = async (m) => {
    const w = window.open('https://payhip.com/product/add/digital', '_ap_' + m.safe, 'width=1200,height=900');
    if (!w) return {err: 'popup blocked'};
    try {
      const d = await waitFor(() => {
        try {
          const doc = w.document;
          if (!doc || !w.Quill) return null;
          const ed = doc.querySelector('.ql-editor');
          if (!doc.querySelector('#p_name') || !doc.querySelector('#addsubmit') || !ed) return null;
          if (!ed.closest('.ql-container')) return null;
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

      const r1 = await w.fetch(m.pdf_url, {cache: 'no-store'});
      const b1 = await r1.blob();
      if (b1.size < 20000) return {err: 'pdf too small ' + b1.size};
      const f1 = new w.File([b1], 'Amber_Porch_' + m.safe + '.pdf', {type: 'application/pdf'});
      const inp = d.querySelectorAll('input[type=file]')[0];
      if (!inp) return {err: 'no file input'};
      const dt1 = new w.DataTransfer(); dt1.items.add(f1); inp.files = dt1.files;
      inp.dispatchEvent(new w.Event('change', {bubbles: true}));
      const up = await waitFor(() => {
        const row = d.querySelector('.upload-ebook-row');
        return (row && /\(\s*\d+(?:\.\d+)?\s*(kb|mb)\s*\)/i.test(row.innerText)) ? true : null;
      }, 150000);
      if (!up) {
        const row = d.querySelector('.upload-ebook-row');
        return {err: 'pdf upload timeout', row: row ? row.innerText.replace(/\s+/g, ' ').slice(0, 120) : ''};
      }

      const r2 = await w.fetch(m.cover_url, {cache: 'no-store'});
      const b2 = await r2.blob();
      if (b2.size < 5000) return {err: 'cover too small ' + b2.size};
      const f2 = new w.File([b2], m.safe + '_cover.png', {type: 'image/png'});
      const cinp = [...d.querySelectorAll('input[type=file]')].find((e) => e.closest('.upload-preview-img-row'));
      if (!cinp) return {err: 'no cover input'};
      const dt2 = new w.DataTransfer(); dt2.items.add(f2); cinp.files = dt2.files;
      cinp.dispatchEvent(new w.Event('change', {bubbles: true}));
      await waitFor(() => d.querySelectorAll('.upload-preview-img-row img').length > 0 ? true : null, 40000);
      await sleep(1500);

      d.querySelector('#addsubmit').click();
      await waitFor(() => { try { return /addit/.test(w.location.pathname) ? true : null; } catch (e) { return null; } }, 90000);
      await sleep(1500);
      let html = '';
      try { html = w.document.documentElement.innerHTML; } catch (e) {}
      let url = null;
      let mm = html.match(/https?:\/\/payhip\.com\/b\/[A-Za-z0-9]+/);
      if (mm) url = mm[0];
      if (!url) { const m2 = html.match(/"\/b\/([A-Za-z0-9]{4,10})"/); if (m2) url = 'https://payhip.com/b/' + m2[1]; }
      if (!url) { const m3 = html.match(/payhip\.com\/b\/([A-Za-z0-9]{4,10})/); if (m3) url = 'https://payhip.com/b/' + m3[1]; }
      if (!url) return {err: 'no url', snap: html.replace(/\s+/g, ' ').slice(0, 300)};
      return {url};
    } finally {
      try { w.close(); } catch (e) {}
    }
  };

  const limit = window.__apLimit || 0;
  const todo = meta.filter((m) => !state.done[m.key] || String(state.done[m.key]).startsWith('FAILED'));
  const run = limit ? todo.slice(0, limit) : todo;
  job.todo = run.length;

  (async () => {
    for (const m of run) {
      if (state.done[m.key] && String(state.done[m.key]).startsWith('http')) continue;
      let res;
      try { res = await doOne(m); } catch (e) { res = {err: String(e)}; }
      if (res && res.url) {
        state.done[m.key] = res.url;
        log('OK ' + m.key + ' ' + res.url);
      } else {
        state.done[m.key] = 'FAILED:' + ((res && res.err) || 'unknown');
        log('FAIL ' + m.key + ' ' + JSON.stringify(res).slice(0, 260));
      }
      save();
      await sleep(1200);
    }
    job.running = false;
    job.finished = true;
    log('DONE');
  })();

  return JSON.stringify({started: true, pending: todo.length, thisRun: run.length});
})()