/* =====================================================================
 * ADMIN: e-PIN CARDS — stock, new batch, print PDF
 * Card design = the Phase 3 SDN card: 190 x 50 mm strips, 5 per A4,
 * dashed cut lines, DSN and PIN in open red numbers on the right stub.
 * The card picture (logo, photo, titles, help line) is assets/card-bg-M.jpg
 * or card-bg-W.jpg; the numbers, APP/FORM line, link and QR are drawn here.
 * PINs come from the server only for the cards being printed, and every
 * print is recorded in the card tab (PrintedOn/By/Note) and SNK_PortalLog.
 * ===================================================================== */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const el = window.Portal.el;
  // Which cards: Membership (M) or Women Empowerment (W). Both admin pages can print both.
  let PK = (window.APP_CONFIG && window.APP_CONFIG.PORTAL) || 'M';
  const RED = '#d62828';
  const ink = function () { return PK === 'W' ? '#9b1414' : '#0a6b34'; };
  const S = { stock: null, design: null, assets: {}, fonts: null, busy: false };
  const call = function (action, payload) { return window.Portal.adminApi(action, payload, PK); };

  function msg(type, text) {
    const b = $('pcAlert');
    if (!text) { b.classList.add('hidden'); return; }
    b.className = 'alert ' + type; b.textContent = text;
  }

  async function load() {
    if (!$('pcCard')) return;
    try {
      const d = await call('adminPinStock');
      render(d);
    } catch (err) { if (err.message !== 'Session expired') msg('error', err.message); }
  }

  function render(d) {
    S.stock = d.stock || S.stock; S.design = d.design || S.design;
    const st = S.stock;
    const box = $('pcStock'); box.innerHTML = '';
    [[st.total, 'Cards in the sheet'], [st.unused, 'Unused'], [st.notPrinted, 'Unused, never printed'], [st.used, 'Used'], [st.blocked, 'Blocked']]
      .forEach(function (x) { box.appendChild(el('div', { class: 'stat' }, [el('div', { class: 'n', text: String(x[0]) }), el('div', { class: 'l', text: x[1] })])); });
    $('pcNext').textContent = st.nextDsn ? 'Next card to print: ' + st.nextDsn + '. Last card in the sheet: ' + st.lastDsn + '. Batches: ' + st.batches.join(', ') + '.'
      : 'Every unused card has been printed. Make a new batch below.';
    $('pcDraft').classList.toggle('hidden', !(S.design && S.design.draft));
    if (d.history) {
      const t = $('pcHistory'); t.innerHTML = '';
      t.appendChild(el('tr', {}, ['When', 'What', 'Details'].map(function (h) { return el('th', { text: h }); })));
      if (!d.history.length) t.appendChild(el('tr', {}, [el('td', { colspan: '3', text: 'Nothing yet' })]));
      d.history.forEach(function (h) { t.appendChild(el('tr', {}, [h.t, h.a, h.d].map(function (v) { return el('td', { text: v }); }))); });
    }
  }

  /* ---------- assets: card picture + fonts (loaded once) ---------- */
  function toDataUrl(blob) { return new Promise(function (res, rej) { const r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  async function loadAssets() {
    const get = async function (u) { const r = await fetch(u); if (!r.ok) throw new Error('Could not load ' + u); return toDataUrl(await r.blob()); };
    if (!S.fonts) {
      const [osw, ssb] = await Promise.all([get('assets/fonts/Oswald-SemiBold.ttf'), get('assets/fonts/SS-Bold.ttf')]);
      S.fonts = { osw: osw.split(',')[1], ssb: ssb.split(',')[1] };
    }
    if (!S.assets[PK]) S.assets[PK] = await get('assets/card-bg-' + PK + '.jpg');
    return { bg: S.assets[PK], osw: S.fonts.osw, ssb: S.fonts.ssb };
  }

  /* ---------- PDF ---------- */
  const CW = 190, CH = 50, PX = 10, PY = 23.5, MID = 142.5;   // mm, same as the Phase 3 print files

  function qrBox(doc, text, x, y, size) {
    const q = window.qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), cell = size / (n + 8);   // 4-module white border, same as the Phase 3 cards
    x += 4 * cell; y += 4 * cell;
    doc.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {                         // draw runs of dark modules as one rectangle
        if (!q.isDark(r, c)) { c++; continue; }
        let e = c; while (e < n && q.isDark(r, e)) e++;
        doc.rect(x + c * cell, y + r * cell, (e - c) * cell + 0.01, cell + 0.01, 'F');
        c = e;
      }
    }
  }

  function scissors(doc, x, y) {
    doc.setLineDashPattern([], 0); doc.setDrawColor(122, 122, 122); doc.setLineWidth(0.2);
    doc.circle(x, y - 0.7, 0.55, 'S'); doc.circle(x, y + 0.7, 0.55, 'S');
    doc.line(x + 0.45, y - 0.45, x + 2.6, y + 0.6); doc.line(x + 0.45, y + 0.45, x + 2.6, y - 0.6);
  }

  async function makePdf(res) {
    const A = await loadAssets();
    const D = res.design;
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    doc.addFileToVFS('Oswald-SemiBold.ttf', A.osw); doc.addFont('Oswald-SemiBold.ttf', 'Oswald', 'normal');
    doc.addFileToVFS('SS-Bold.ttf', A.ssb); doc.addFont('SS-Bold.ttf', 'SSB', 'normal');
    doc.setProperties({ title: 'SDN ' + D.name + ' e-PIN cards ' + res.range, author: 'AHLIY IMAM Software Solutions' });
    const cards = res.cards, pages = Math.ceil(cards.length / 5);
    for (let p = 0; p < pages; p++) {
      if (p) doc.addPage();
      const chunk = cards.slice(p * 5, p * 5 + 5);
      chunk.forEach(function (c, i) {
        const x = PX, y = PY + i * CH;
        doc.addImage(A.bg, 'JPEG', x, y, CW, CH, 'cardbg' + PK, 'FAST');
        // APP/FORM number in the white tile (left)
        doc.setFont('Oswald', 'normal'); doc.setFontSize(8.6); doc.setTextColor(ink());
        doc.text('APP/FORM/' + c.d, x + 22.5, y + CH - 5.4, { align: 'center' });
        // link under "1. Scan the QR or open"
        doc.setFont('SSB', 'normal'); doc.setFontSize(6.9); doc.setTextColor('#1d1d1d');
        doc.text(D.link, x + 87, y + 15.65);
        // QR
        doc.setFillColor(255, 255, 255); doc.rect(x + 82.4, y + 31.8, 13, 13, 'F');
        qrBox(doc, 'https://' + D.link, x + 82.4, y + 31.8, 13);
        // DSN and PIN in open red numbers (right stub)
        doc.setFont('Oswald', 'normal'); doc.setFontSize(13); doc.setTextColor(RED);
        doc.text(c.d, x + 166.25, y + 19.1, { align: 'center' });
        doc.text(c.p, x + 166.25, y + 40.1, { align: 'center' });
      });
      // dashed cut lines + scissors
      doc.setDrawColor(122, 122, 122); doc.setLineWidth(0.16); doc.setLineDashPattern([0.78, 0.64], 0);
      for (let i = 0; i <= chunk.length; i++) { const yy = PY + i * CH; doc.line(PX - 6, yy, PX + CW + 4, yy); }
      doc.line(PX, PY, PX, PY + chunk.length * CH); doc.line(PX + CW, PY, PX + CW, PY + chunk.length * CH);
      for (let i = 0; i <= chunk.length; i++) scissors(doc, PX - 8.5, PY + i * CH);
      doc.setLineDashPattern([], 0);
      // sheet label
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(138, 138, 138);
      doc.text('SDN ' + D.name + ' e-PIN · ' + chunk[0].d + ' to ' + chunk[chunk.length - 1].d + ' · sheet ' + (p + 1) + ' of ' + pages +
        ' · printed ' + res.printedOn + (D.draft ? ' · DRAFT: website address not final' : ''), PX, 12);
    }
    doc.save('SDN_' + (PK === 'W' ? 'Empowerment' : 'Membership') + '_Cards_' + res.range + '.pdf');
  }

  /* ---------- actions ---------- */
  async function guard(fn) {
    if (S.busy) return;
    S.busy = true; msg('');
    try { await fn(); } catch (err) { if (err.message !== 'Session expired') msg('error', err.message); }
    finally { S.busy = false; }
  }

  async function print(payload, label) {
    if (!window.jspdf || !window.qrcode) { msg('error', 'Card tools did not load. Refresh the page.'); return; }
    if (S.design && S.design.draft && !(await window.Portal.confirmBox('The website address on the cards is not final yet (domain not bought). Print anyway as a DRAFT?', 'Print draft'))) return;
    if (!(await window.Portal.confirmBox(label + ' They will be marked as printed.', 'Make PDF'))) return;
    msg('ok', 'Preparing the PDF...');
    const res = await call('adminPinPrint', payload);
    await makePdf(res);
    msg('ok', res.cards.length + ' cards (' + res.range + ') saved as a PDF. Print on A4, then cut on the dashed lines.');
    load();
  }

  function wire() {
    if (!$('pcCard')) return;
    $('pcGo').addEventListener('click', function () {
      guard(async function () {
        const n = Math.floor(Number($('pcCount').value));
        if (!(n >= 1 && n <= 500)) throw new Error('Type how many cards (1 to 500).');
        await print({ mode: 'next', count: n, note: $('pcNote').value }, 'Make a PDF of the next ' + n + ' unprinted cards?');
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-pc]'), function (b) {
      b.addEventListener('click', function () { $('pcCount').value = b.getAttribute('data-pc'); });
    });
    $('pcRange').addEventListener('click', function () {
      guard(async function () {
        const f = $('pcFrom').value.trim(), t = $('pcTo').value.trim();
        if (!f || !t) throw new Error('Type the first and last DSN.');
        await print({ mode: 'range', from: f, to: t, note: $('pcNote').value }, 'Make a PDF of the unused cards from ' + f.toUpperCase() + ' to ' + t.toUpperCase() + '?');
      });
    });
    $('pcBatch').addEventListener('click', function () {
      guard(async function () {
        const n = Math.floor(Number($('pcBatchCount').value));
        if (!(n >= 1 && n <= 5000)) throw new Error('Type how many new cards (1 to 5,000).');
        if (!(await window.Portal.confirmBox('Make ' + n + ' NEW cards after ' + (S.stock ? S.stock.lastDsn : 'the last card') + '? This adds them to the sheet and cannot be undone.', 'Make new cards'))) return;
        msg('ok', 'Making ' + n + ' new cards...');
        const res = await call('adminNewBatch', { count: n });
        msg('ok', 'Batch ' + res.batch + ' made: ' + res.count + ' cards, ' + res.range + '. They are ready to print.');
        $('pcBatchCount').value = '';
        load();
      });
    });
  }

  function setKind(k) {
    PK = k === 'W' ? 'W' : 'M';
    const pre = PK === 'W' ? 'SNKW' : 'SNKM';
    $('pcFrom').placeholder = pre + '000001'; $('pcTo').placeholder = pre + '000050';
    Array.prototype.forEach.call(document.querySelectorAll('[data-pk]'), function (b) {
      const on = b.getAttribute('data-pk') === PK;
      b.classList.toggle('secondary', !on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    S.stock = null; msg('');
    $('pcStock').innerHTML = ''; $('pcNext').textContent = 'Loading...'; $('pcHistory').innerHTML = '';
  }
  if ($('pcCard')) {
    setKind(PK);
    Array.prototype.forEach.call(document.querySelectorAll('[data-pk]'), function (b) {
      b.addEventListener('click', function () { if (S.busy || b.getAttribute('data-pk') === PK) return; setKind(b.getAttribute('data-pk')); load(); });
    });
  }
  wire();
  window.PinCards = { load: load, _makePdf: makePdf };
})();
