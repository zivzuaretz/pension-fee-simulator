/* לוגיקת החישוב בלבד — ללא DOM, כדי שאפשר יהיה לבדוק אותה ב-Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PensionCalc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CONTRIBUTION_RATE = 0.2083; // 6% עובד + 6.5% מעסיק + 8.33% פיצויים
  const LIMITS = { deposit: { min: 0, max: 6 }, balance: { min: 0, max: 0.5 } };
  const EPS = 1e-7; // סובלנות לשגיאות נקודה צפה בלבד (לא עיגול)

  /** ממיר טקסט למספר. ריק → null, לא תקין → NaN. */
  function parseNumber(raw, { thousands = false } = {}) {
    let s = String(raw == null ? '' : raw).replace(/[\s₪%‎‏]/g, '');
    if (thousands) s = s.replace(/,/g, '');
    else s = s.replace(',', '.'); // פסיק עשרוני בשדות אחוזים
    if (s === '') return null;
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
    return Number(s);
  }

  function deposits(salary) {
    const monthly = salary * CONTRIBUTION_RATE;
    return { monthly, annual: monthly * 12 };
  }

  function optionCost(salary, balance, depositFee, balanceFee) {
    const { annual } = deposits(salary);
    const fromDeposit = annual * (depositFee / 100);
    const averageBalance = balance + annual / 2;
    const fromBalance = averageBalance * (balanceFee / 100);
    const total = fromDeposit + fromBalance;
    return { depositFee, balanceFee, fromDeposit, fromBalance, total, monthly: total / 12, averageBalance };
  }

  /** 'a' / 'b' לזול יותר, null כשזהים. */
  function cheaper(a, b) {
    if (Math.abs(a - b) < EPS) return null;
    return a < b ? 'a' : 'b';
  }

  /** צבירה התחלתית שבה העלויות משתוות, או null אם אינה קיימת/אינה חיובית. */
  function breakEven(salary, a, b) {
    const rateGap = a.balanceFee - b.balanceFee;
    if (Math.abs(rateGap) < 1e-12) return null;
    const { annual } = deposits(salary);
    const value = (annual * (b.depositFee - a.depositFee)) / rateGap - annual / 2;
    if (!Number.isFinite(value) || value <= EPS) return null;
    // מעל נקודת האיזון זולה יותר ההצעה עם דמי הניהול הנמוכים מצבירה
    const above = rateGap > 0 ? 'b' : 'a';
    return { value, above, below: above === 'a' ? 'b' : 'a' };
  }

  function compare({ salary, balance, a, b }) {
    const costA = optionCost(salary, balance, a.depositFee, a.balanceFee);
    const costB = optionCost(salary, balance, b.depositFee, b.balanceFee);
    const winner = cheaper(costA.total, costB.total);
    const high = Math.max(costA.total, costB.total);
    const saving = winner ? Math.abs(costA.total - costB.total) : 0;
    const savingPercent = winner && high > 0 ? (saving / high) * 100 : 0;
    return {
      salary, balance, ...deposits(salary),
      a: costA, b: costB,
      winner, saving, savingPercent,
      breakEven: breakEven(salary, costA, costB),
    };
  }

  /** משפט הסבר דינמי לפי הרכיבים בפועל. names = {a, b} */
  function insight(r, names) {
    const sameRates = r.a.depositFee === r.b.depositFee && r.a.balanceFee === r.b.balanceFee;
    if (!r.winner) {
      if (sameRates) return 'שתי ההצעות כוללות את אותם שיעורי דמי ניהול, ולכן העלות השנתית זהה.';
      if (r.a.total < EPS && r.b.total < EPS) {
        return r.annual === 0 && r.balance === 0
          ? 'ללא שכר מבוטח וללא צבירה אין בסיס לגביית דמי ניהול, ולכן שתי ההצעות אינן עולות דבר.'
          : 'בנתונים שהוזנו אף אחת מההצעות אינה גובה דמי ניהול בפועל.';
      }
      if (r.annual === 0) return 'ללא הפקדות שוטפות רק דמי הניהול מצבירה משפיעים, והם זהים בשתי ההצעות.';
      return 'היתרון של כל הצעה ברכיב אחד מתקזז בדיוק ברכיב השני, ולכן העלות השנתית הכוללת זהה.';
    }

    const w = r.winner, l = w === 'a' ? 'b' : 'a';
    const name = names[w];
    // חיובי = יתרון לזוכה באותו רכיב
    const gainDeposit = r[l].fromDeposit - r[w].fromDeposit;
    const gainBalance = r[l].fromBalance - r[w].fromBalance;

    if (r.annual === 0) {
      return `ללא הפקדות שוטפות, רק דמי הניהול מצבירה משפיעים — והשיעור הנמוך יותר ב${quote(name)} הופך אותה לזולה יותר.`;
    }
    if (gainDeposit < -EPS) {
      return `למרות שדמי הניהול מההפקדה ב${quote(name)} גבוהים יותר, דמי הניהול הנמוכים מצבירה הופכים אותה לזולה יותר בסך העלויות השנתיות, בהתאם לנתוני הלקוח.`;
    }
    if (gainBalance < -EPS) {
      return `למרות שדמי הניהול מהצבירה ב${quote(name)} גבוהים יותר, החיסכון בדמי הניהול מההפקדה גדול יותר והופך אותה לזולה יותר בסך העלויות השנתיות.`;
    }
    if (Math.abs(gainDeposit) <= EPS) {
      return `דמי הניהול מההפקדה זהים בעלותם, ולכן דמי הניהול מהצבירה הם שמכריעים לטובת ${quote(name)}.`;
    }
    if (Math.abs(gainBalance) <= EPS) {
      return `דמי הניהול מהצבירה זהים בעלותם, ולכן דמי הניהול מההפקדה הם שמכריעים לטובת ${quote(name)}.`;
    }
    const main = gainDeposit >= gainBalance ? 'מההפקדה' : 'מהצבירה';
    return `${quote(name)} זולה יותר בשני הרכיבים. בהתחשב בצבירה הנוכחית ובהפקדות הצפויות, עיקר החיסכון מגיע מדמי הניהול ${main}.`;
  }

  function quote(name) {
    return /^אופציה [אב]׳$/.test(name) ? name : `״${name}״`;
  }

  return { CONTRIBUTION_RATE, LIMITS, parseNumber, deposits, optionCost, cheaper, breakEven, compare, insight };
});
