(function () {
  'use strict';

  const Calc = window.PensionCalc;
  const { format, summaryText, summaryImage } = window.PensionExport;
  const { money, percent, savingPercent } = format;
  const $ = (id) => document.getElementById(id);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const MONEY_MAX = 1e9;
  const fields = {
    salary: { money: true },
    balance: { money: true },
    'a-deposit': { limits: Calc.LIMITS.deposit },
    'a-balance': { limits: Calc.LIMITS.balance },
    'b-deposit': { limits: Calc.LIMITS.deposit },
    'b-balance': { limits: Calc.LIMITS.balance },
  };

  let current = null; // התוצאה המוצגת: { r, names, insight, breakText }

  function check(id) {
    const cfg = fields[id];
    const value = Calc.parseNumber($(id).value, { thousands: cfg.money });
    if (value === null) {
      return cfg.money ? { value: 0 } : { error: 'שדה חובה' };
    }
    if (Number.isNaN(value)) return { error: 'יש להזין מספר תקין' };
    if (value < 0) return { error: 'לא ניתן להזין ערך שלילי' };
    if (cfg.money) return value > MONEY_MAX ? { error: 'הסכום גבוה מדי' } : { value };
    return value > cfg.limits.max ? { error: `טווח מותר: 0% עד ${cfg.limits.max}%` } : { value };
  }

  function showError(id, message) {
    const input = $(id);
    input.closest('.field').classList.toggle('invalid', !!message);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    $(`${id}Err`).textContent = message || '';
  }

  function updateDeposits() {
    const { value = 0 } = check('salary');
    const d = Calc.deposits(value);
    $('monthlyDeposit').textContent = money(d.monthly);
    $('annualDeposit').textContent = money(d.annual);
  }

  function setStale(stale) {
    if (!current) return;
    $('results').classList.toggle('is-stale', stale);
    $('stale').hidden = !stale;
    $('copyBtn').disabled = stale;
    $('imageBtn').disabled = stale;
  }

  const nameOf = (k) => $(`${k}-name`).value.trim() || $(`${k}-name`).placeholder;

  /* ---------- תצוגה ---------- */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function countUp(node, target, render) {
    cancelAnimationFrame(node._raf);
    clearTimeout(node._timer);
    const done = () => { node.textContent = render(target); };
    if (reducedMotion.matches) return done();
    const start = performance.now(), duration = 1100;
    node.textContent = render(0);
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      if (t >= 1) return done();
      node.textContent = render(target * (1 - Math.pow(1 - t, 3)));
      node._raf = requestAnimationFrame(step);
    };
    node._raf = requestAnimationFrame(step);
    // רשת ביטחון: בלשונית ברקע אין פריימים
    node._timer = setTimeout(() => { cancelAnimationFrame(node._raf); done(); }, duration + 150);
  }

  function renderWinner({ r, names }) {
    const card = $('winnerCard');
    card.classList.toggle('neutral', !r.winner);
    $('winnerPath').setAttribute('d', r.winner ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6 9h12M6 15h12');
    $('winnerTitle').textContent = r.winner ? `${names[r.winner]} משתלמת יותר` : 'שתי ההצעות זהות בעלות השנתית';
    $('winnerSaving').hidden = $('winnerPercent').hidden = false;
    if (r.winner) {
      // הספרות הסופיות קובעות את הדיוק כדי שהאנימציה לא "תקפוץ"
      const small = r.saving < 10;
      countUp($('winnerSaving'), r.saving, (v) => `חיסכון שנתי של ${small ? money(v) : money(Math.round(v))}`);
      countUp($('winnerPercent'), r.savingPercent, (v) =>
        `חיסכון של ${v === r.savingPercent ? savingPercent(v) : `${Math.round(v)}%`} בדמי הניהול`);
    } else {
      cancelAnimationFrame($('winnerSaving')._raf);
      clearTimeout($('winnerSaving')._timer);
      clearTimeout($('winnerPercent')._timer);
      cancelAnimationFrame($('winnerPercent')._raf);
      $('winnerSaving').textContent = `${money(r.a.total)} בשנה`;
      $('winnerPercent').hidden = true;
    }
  }

  function renderTable({ r, names }) {
    $('thA').textContent = names.a;
    $('thB').textContent = names.b;
    const rows = [
      { label: 'דמי ניהול מהפקדה', key: 'depositFee', isRate: true },
      { label: 'דמי ניהול מצבירה', key: 'balanceFee', isRate: true },
      { label: 'עלות שנתית מהפקדה', key: 'fromDeposit' },
      { label: 'עלות שנתית מצבירה', key: 'fromBalance' },
      { label: 'סה״כ עלות שנתית', key: 'total', total: true },
      { label: 'עלות חודשית ממוצעת', key: 'monthly' },
    ];
    $('tbody').replaceChildren(...rows.map((row) => {
      const tr = el('tr', row.total ? 'total' : '');
      const th = el('th', '', row.label);
      th.scope = 'row';
      tr.append(th);
      const a = r.a[row.key], b = r.b[row.key];
      const best = Calc.cheaper(a, b);
      ['a', 'b'].forEach((k) => {
        const td = el('td');
        td.append(el('span', `val${!row.isRate && best === k ? ' best' : ''}`, (row.isRate ? percent : money)(r[k][row.key])));
        tr.append(td);
      });
      const diff = el('td');
      if (!best) {
        diff.append(el('small', 'same', 'זהה'));
      } else {
        const gap = Math.abs(a - b);
        diff.append(el('span', 'val', row.isRate ? percent(gap) : money(gap)));
        diff.append(el('small', '', `${names[best]} ${row.isRate ? 'נמוכה' : 'זולה'} יותר`));
      }
      tr.append(diff);
      return tr;
    }));
  }

  function renderChart({ r, names }) {
    const max = Math.max(r.a.total, r.b.total);
    const PLOT = 228; // גובה העמודה הגבוהה ביותר בפיקסלים
    $('chart').replaceChildren(...['a', 'b'].map((k) => {
      const cost = r[k];
      const col = el('div', `col${r.winner === k ? ' best' : ''}`);
      const plot = el('div', 'plot');
      const stack = el('div', 'stack');
      const outside = [];
      [['bal', 'מצבירה', cost.fromBalance], ['dep', 'מהפקדה', cost.fromDeposit]].forEach(([cls, label, value]) => {
        const height = max > 0 ? (value / max) * PLOT : 0;
        const seg = el('div', `seg ${cls}`, height >= 24 ? money(value) : '');
        seg.style.height = `${height}px`;
        seg.title = `${label}: ${money(value)}`;
        stack.append(seg);
        if (height < 24) outside.push(`${label}: ${money(value)}`);
      });
      plot.append(el('div', 'col-total', money(cost.total)), stack);
      col.append(plot, el('div', 'col-name', names[k]));
      outside.reverse().forEach((t) => col.append(el('div', 'col-parts', t)));
      col.setAttribute('role', 'img');
      col.setAttribute('aria-label', `${names[k]}: מהפקדה ${money(cost.fromDeposit)}, מצבירה ${money(cost.fromBalance)}, סה״כ ${money(cost.total)}`);
      return col;
    }));
  }

  function breakSentence(r, names) {
    const be = r.breakEven;
    if (!be) return '';
    return `בצבירה התחלתית של ${money(be.value)}, שתי ההצעות יהיו זהות בעלותן השנתית. מעל סכום זה ${names[be.above]} תהיה זולה יותר, ומתחתיו ${names[be.below]} תהיה זולה יותר.`;
  }

  function render() {
    const { r, insight, breakText } = current;
    renderWinner(current);
    renderTable(current);
    renderChart(current);
    $('insight').textContent = insight;
    $('breakCard').hidden = !r.breakEven;
    $('breakValue').textContent = r.breakEven ? money(r.breakEven.value) : '';
    $('breakText').textContent = breakText;
  }

  /* ---------- אירועים ---------- */

  $('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const values = {};
    let firstInvalid = null;
    Object.keys(fields).forEach((id) => {
      const { value, error } = check(id);
      showError(id, error);
      values[id] = value;
      if (error && !firstInvalid) firstInvalid = $(id);
    });
    if (firstInvalid) {
      setStale(true);
      firstInvalid.focus();
      return;
    }
    const r = Calc.compare({
      salary: values.salary,
      balance: values.balance,
      a: { depositFee: values['a-deposit'], balanceFee: values['a-balance'] },
      b: { depositFee: values['b-deposit'], balanceFee: values['b-balance'] },
    });
    const names = { a: nameOf('a'), b: nameOf('b') };
    current = { r, names, insight: Calc.insight(r, names), breakText: breakSentence(r, names) };

    document.activeElement.blur(); // סוגר מקלדת בנייד
    const results = $('results');
    results.hidden = false;
    results.classList.remove('show');
    void results.offsetWidth; // הפעלה מחדש של האנימציה
    results.classList.add('show');
    setStale(false);
    render();

    if (matchMedia('(max-width: 767px)').matches) {
      results.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
    }
  });

  $('form').addEventListener('input', (event) => {
    const { id } = event.target;
    if (fields[id]) {
      const { error } = check(id);
      // בזמן הקלדה מציגים רק שגיאות ודאיות, לא "שדה חובה"
      showError(id, $(id).value.trim() === '' ? '' : error);
    }
    if (id === 'salary') updateDeposits();
    setStale(true);
  });

  // מפרידי אלפים בשדות הכסף ביציאה מהשדה
  ['salary', 'balance'].forEach((id) => {
    $(id).addEventListener('blur', () => {
      const { value, error } = check(id);
      if (!error && $(id).value.trim() !== '') {
        $(id).value = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
      }
    });
  });

  $('resetBtn').addEventListener('click', () => {
    $('form').reset();
    Object.keys(fields).forEach((id) => showError(id, ''));
    setStale(false);
    current = null;
    $('results').hidden = true;
    updateDeposits();
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    $('salary').focus({ preventScroll: true });
  });

  let toastTimer;
  function toast(message) {
    const node = $('toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 2800);
  }

  function legacyCopy(text) {
    const area = el('textarea', 'sr-only');
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (!ok) throw new Error('copy failed');
  }

  $('copyBtn').addEventListener('click', async () => {
    const text = summaryText(current.r, current.names, current.insight, current.breakText);
    try {
      try { await navigator.clipboard.writeText(text); } catch (_) { legacyCopy(text); }
      toast('הסיכום הועתק – אפשר להדביק בוואטסאפ');
    } catch (_) {
      toast('ההעתקה נחסמה בדפדפן זה');
    }
  });

  $('imageBtn').addEventListener('click', async () => {
    const button = $('imageBtn');
    button.disabled = true;
    try {
      const blob = await summaryImage(current.r, current.names, current.insight);
      const filename = `pension-fees-${new Date().toISOString().slice(0, 10)}.png`;
      // בנייד: גיליון השיתוף של המכשיר (שמירה לתמונות / וואטסאפ)
      const file = new File([blob], filename, { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      const url = URL.createObjectURL(blob);
      const link = el('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast('התמונה נשמרה בתיקיית ההורדות');
    } catch (_) {
      toast('לא ניתן היה ליצור את התמונה');
    } finally {
      button.disabled = $('results').classList.contains('is-stale');
    }
  });

  updateDeposits();
})();
