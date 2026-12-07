# סימולטור השוואת דמי ניהול בפנסיה

אתר סטטי, ללא שרת, ללא ספריות חיצוניות וללא שליחת נתונים. כל החישובים בדפדפן.

## פרסום ב-GitHub Pages
1. צרו מאגר חדש ב-GitHub והעלו אליו את כל הקבצים שבתיקייה (לשורש המאגר).
2. ‏Settings ← Pages ← Source: ‏Deploy from a branch ← ‏`main` / `(root)` ← Save.
3. לאחר כדקה האתר יהיה זמין ב-`https://<user>.github.io/<repo>/`.

## בדיקות חישוב
```bash
node --test tests/calc.test.js
```

## קבצים
- `index.html`, `styles.css` – ממשק ועיצוב
- `calc.js` – נוסחאות, תובנה ונקודת איזון
- `app.js` – בדיקות תקינות ותצוגה
- `export.js` – סיכום לוואטסאפ ותמונה
