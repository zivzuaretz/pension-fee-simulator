/* ייצוא: טקסט לוואטסאפ ותמונה — הכול נוצר מקומית בדפדפן. */
(function () {
  'use strict';

  const nf = (digits) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits });
  const whole = nf(0), cents = nf(2), rate = nf(4);

  const format = {
    // אגורות מוצגות רק בסכומים קטנים, כדי שהפרש זעיר לא יוצג כ-0
    money: (v) => `${(Math.abs(v) > 0 && Math.abs(v) < 10 ? cents : whole).format(v)} ₪`,
    percent: (v) => `${rate.format(v)}%`,
    savingPercent: (v) => `${(v > 0 && v < 1) || (v > 99 && v < 100) ? nf(1).format(v) : whole.format(v)}%`,
  };

  const { money, percent, savingPercent } = format;
  const RLM = '‏';
  const today = () => new Date().toLocaleDateString('he-IL');
  const headline = (r, names) => (r.winner ? `${names[r.winner]} משתלמת יותר` : 'שתי ההצעות זהות בעלות השנתית');

  function summaryText(r, names, insightText, breakText) {
    const block = (k) => [
      `*${names[k]}*`,
      `• דמי ניהול מהפקדה: ${percent(r[k].depositFee)} (${money(r[k].fromDeposit)} בשנה)`,
      `• דמי ניהול מצבירה: ${percent(r[k].balanceFee)} (${money(r[k].fromBalance)} בשנה)`,
      `• סה״כ שנתי: *${money(r[k].total)}* (כ-${money(r[k].monthly)} בחודש)`,
    ];
    const lines = [
      '📊 *השוואת דמי ניהול בפנסיה*',
      '',
      `שכר מבוטח: ${money(r.salary)}`,
      `צבירה קיימת: ${money(r.balance)}`,
      `הפקדה שנתית צפויה: ${money(r.annual)}`,
      '',
      ...block('a'),
      '',
      ...block('b'),
      '',
      `✅ *${headline(r, names)}*`,
    ];
    if (r.winner) lines.push(`חיסכון שנתי: *${money(r.saving)}* (${savingPercent(r.savingPercent)})`);
    lines.push('', insightText);
    if (breakText) lines.push('', `⚖️ ${breakText}`);
    lines.push('', '_אומדן לשנה אחת, בהפרשות 20.83% וללא תשואה, עלויות ביטוח או שינויי שכר. דמי ניהול בלבד – אינו ייעוץ או המלצה פנסיונית._');
    return lines.map((l) => (l ? RLM + l : l)).join('\n');
  }

  function wrapLines(ctx, text, width) {
    const out = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > width && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    if (line) out.push(line);
    return out;
  }

  function summaryImage(r, names, insightText) {
    const W = 1080, H = 1620, P = 60;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const font = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';

    const box = (x, y, w, h, radius, fill) => {
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const text = (str, x, y, { size = 30, weight = 400, color = '#132445', align = 'right', max } = {}) => {
      ctx.direction = 'rtl';
      ctx.textAlign = align;
      ctx.fillStyle = color;
      let s = size;
      ctx.font = `${weight} ${s}px ${font}`;
      while (max && s > 18 && ctx.measureText(str).width > max) ctx.font = `${weight} ${--s}px ${font}`;
      ctx.fillText(str, x, y, max);
    };

    box(0, 0, W, H, 0, '#f3f7fc');
    const grad = ctx.createLinearGradient(W, 0, 0, 260);
    grad.addColorStop(0, '#1b4aa8');
    grad.addColorStop(1, '#0b1f44');
    box(0, 0, W, 230, 0, grad);
    text('השוואת דמי ניהול בפנסיה', W / 2, 110, { size: 58, weight: 800, color: '#fff', align: 'center' });
    text(`אומדן שנתי · ${today()}`, W / 2, 170, { size: 30, color: '#c3dcff', align: 'center' });

    // נתוני לקוח
    box(P, 260, W - 2 * P, 150, 28, '#fff');
    const cw = (W - 2 * P) / 3;
    [['שכר מבוטח', r.salary], ['צבירה קיימת', r.balance], ['הפקדה שנתית', r.annual]].forEach(([label, v], i) => {
      const cx = W - P - cw * i - cw / 2;
      text(label, cx, 315, { size: 28, color: '#5b6b88', align: 'center' });
      text(money(v), cx, 372, { size: 42, weight: 800, align: 'center', max: cw - 20 });
    });

    // כרטיס מנצח
    box(P, 440, W - 2 * P, 230, 32, r.winner ? '#0f7a4a' : '#2b4a80');
    const mid = W / 2, inner = W - 2 * P - 60;
    if (r.winner) {
      text(headline(r, names), mid, 510, { size: 46, weight: 800, color: '#fff', align: 'center', max: inner });
      text(`חיסכון שנתי של ${money(r.saving)}`, mid, 590, { size: 62, weight: 800, color: '#fff', align: 'center', max: inner });
      text(`חיסכון של ${savingPercent(r.savingPercent)} בדמי הניהול`, mid, 642, { size: 32, color: '#e3f6ec', align: 'center' });
    } else {
      text(headline(r, names), mid, 570, { size: 50, weight: 800, color: '#fff', align: 'center', max: inner });
    }

    // שתי ההצעות
    const gap = 30, ow = (W - 2 * P - gap) / 2, top = 700, oh = 510;
    ['a', 'b'].forEach((k, i) => {
      const x = i === 0 ? W - P - ow : P;
      const best = r.winner === k;
      if (best) box(x - 5, top - 5, ow + 10, oh + 10, 32, '#0f7a4a');
      box(x, top, ow, oh, 28, '#fff');
      const right = x + ow - 32, left = x + 32;
      text(names[k], x + ow / 2, top + 62, { size: 38, weight: 800, align: 'center', max: ow - 40 });
      const row = (label, value, y) => {
        text(label, right, y, { size: 27, color: '#5b6b88' });
        text(value, left, y, { size: 31, weight: 700, align: 'left' });
        box(left, y + 22, ow - 64, 2, 0, '#e6edf7');
      };
      row('ד״נ מהפקדה', percent(r[k].depositFee), top + 130);
      row('ד״נ מצבירה', percent(r[k].balanceFee), top + 200);
      row('עלות מהפקדה', money(r[k].fromDeposit), top + 270);
      row('עלות מצבירה', money(r[k].fromBalance), top + 340);
      text('סה״כ עלות שנתית', x + ow / 2, top + 410, { size: 27, color: '#5b6b88', align: 'center' });
      text(money(r[k].total), x + ow / 2, top + 475, { size: 58, weight: 800, align: 'center', color: best ? '#0f7a4a' : '#132445', max: ow - 40 });
    });

    // תובנה והבהרה
    ctx.direction = 'rtl';
    ctx.font = `600 31px ${font}`;
    const insightLines = wrapLines(ctx, insightText, W - 2 * P - 60);
    box(P, 1245, W - 2 * P, 44 + insightLines.length * 46, 24, '#eaf5ff');
    insightLines.forEach((l, i) => text(l, mid, 1298 + i * 46, { size: 31, weight: 600, align: 'center' }));

    const note = 'הסימולטור מציג אומדן השוואתי של דמי הניהול לשנה אחת, בהנחת הפרשות בשיעור 20.83% מהשכר המבוטח וללא תשואה, עלויות ביטוח או שינויים בשכר. העלויות בפועל עשויות להשתנות. ההשוואה מתייחסת לדמי ניהול בלבד ואינה מהווה ייעוץ או המלצה פנסיונית.';
    ctx.direction = 'rtl';
    ctx.font = `400 23px ${font}`;
    wrapLines(ctx, note, W - 2 * P).forEach((l, i) => text(l, mid, 1500 + i * 34, { size: 23, color: '#5b6b88', align: 'center' }));

    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
  }

  window.PensionExport = { format, summaryText, summaryImage };
})();
