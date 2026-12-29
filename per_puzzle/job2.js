(async () => {
  if (window.__apJob2 && window.__apJob2.running) return JSON.stringify({already: true});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const META = 'https://raw.githubusercontent.com/bdunn77/amber-porch-samples/main/per_puzzle/listing_meta.json';
  const meta = await (await fetch(META, {cache: 'no-store'})).json();
  let state = {};
  try { state = JSON.parse(localStorage.getItem('ap_payhip_job2') || '{}'); } catch (e) { state = {}; }
  state.done = state.done || {};
  state.done['ws|3|27'] = state.done['ws|3|27'] || 'https://payhip.com/b/5TKr6';
  const save = () => { try { localStorage.setItem('ap_payhip_job2', JSON.stringify(state)); } catch (e) {} };
  save();
  const job = window.__apJob2 = {running: true, log: [], total: meta.length, state};
  const log = (s) => { job.log.push(new Date().toISOString().slice(11, 19) + ' ' + s); if (job.log.length > 600) job.log.splice(0, 300); };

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
        const doc = w.document;
        return (doc && doc.querySelector('#p_name') && doc.querySelector('#addsubmit')) ? doc : null;
      }, 60000);
      if (!d) return {err: 'form not ready'};
      const set = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', {bubbles: true})); el.dispatchEvent(new w.Event('change', {bubbles: true})); };
      set(d.querySelector('#p_name'), m.title);
      set(d.querySelector('#p_price'), '0.00');

      const ed = d.querySelector('.ql-editor');
      if (!ed) return {err: 'no editor'};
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
        return (row && /\(\s*\d+\s*kb\s*\)/i.test(row.innerText)) ? true : null;
      }, 90000);
      if (!up) return {err: 'pdf upload timeout'};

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
      const url = await waitFor(() => {
        const doc = w.document;
        if (!doc) return null;
        const a = [...doc.querySelectorAll('a')].map((x) => x.getAttribute('href') || '').find((h) => /^https:\/\/payhip\.com\/b\//.test(h) || /^\/b\//.test(h));
        if (a) return a.startsWith('http') ? a : 'https://payhip.com' + a;
        const v = [...doc.querySelectorAll('input')].map((e) => e.value || '').find((x) => /^https:\/\/payhip\.com\/b\//.test(x));
        return v || null;
      }, 90000);
      if (!url) {
        const snap = w.document ? w.document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) : '';
        return {err: 'no product url', snap};
      }
      return {url};
    } finally {
      try { w.close(); } catch (e) {}
    }
  };

  const limit = window.__apLimit || 0;
  const todo = meta.filter((m) => !state.done[m.key]);
  const run = limit ? todo.slice(0, limit) : todo;
  job.todo = run.length;

  (async () => {
    for (const m of run) {
      if (state.done[m.key]) continue;
      let res;
      try { res = await doOne(m); } catch (e) { res = {err: String(e)}; }
      if (res && res.url) {
        state.done[m.key] = res.url;
        log('OK ' + m.key + ' ' + res.url);
      } else {
        state.done[m.key] = 'FAILED:' + ((res && res.err) || 'unknown');
        log('FAIL ' + m.key + ' ' + JSON.stringify(res).slice(0, 200));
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