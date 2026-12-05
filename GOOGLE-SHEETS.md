# חיבור מאובטח ל-Google Sheets · SET 1.7

**יש ליצור פרויקט Apps Script חדש, עצמאי, ולא להשתמש בגיליון קיים.** הסקריפט יוצר בעצמו גיליון פרטי חדש. הרשאת OAuth היחידה היא drive.file — קבצים שנוצרו או נבחרו עבור האפליקציה, ולא כלל הקבצים בחשבון. אין הרשאות Gmail או Drive מלאות.

## הגדרה במחשב
1. פתח [Apps Script](https://script.google.com/home) בחשבון האישי ולחץ New project.
2. החלף את Code.gs בקוד [google-apps-script.gs](https://raw.githubusercontent.com/ravidgo/Workout-tracker/main/google-apps-script.gs).
3. ב-Project Settings סמן Show "appsscript.json" manifest file in editor. חזור ל-Editor והחלף את תוכנו בקובץ [appsscript.json](https://raw.githubusercontent.com/ravidgo/Workout-tracker/main/appsscript.json). שמור. כך מופעל Sheets API ומוגדרת רק הרשאת drive.file. אם השירות אינו מופיע, הוסף Sheets API תחת Services. בפרויקט Cloud רגיל (לא ברירת המחדל) יש להפעיל גם את Sheets API ב-Cloud Console.
4. בדוק ב-Overview תחת Project OAuth Scopes שמופיעה רק drive.file. אם מוצגות הרשאות רחבות יותר, עצור.
5. הפעל initializeSET ואשר הרשאה. ב-Execution log מופיעים כתובת הגיליון החדש והמפתח הפרטי. שמור את המפתח במנהל סיסמאות. הוא לא יוצג שוב; במקרה של אובדן אפשר להחליף אותו.
6. Deploy > New deployment > Web app. Execute as Me; Who has access: Anyone. העתק את כתובת /exec. הגיליון נשאר Restricted; כתובת ה-Web app ציבורית, אך כל פעולת נתונים דורשת מפתח.
7. באפליקציית SET גרסה 1.7, בתחתית, לחץ חיבור לגוגל והזן את הכתובת ואת המפתח. ודא שמופיע גיבוי בענן מעודכן ושהסטים מופיעים בגיליון.

## החלפת מפתח וביטול
- הרץ rotateSETKey בעורך Apps Script. המפתח הקודם מבוטל מיד והמפתח החדש מופיע ב-Execution log. הנתונים בגיליון אינם נמחקים.
- לאחר החלפה, ייצא JSON מקומי, נתק את החיבור הישן באפליקציה וחבר מחדש. אם קיים גיבוי, בחר שחזור רק אחרי בדיקה שאין אימונים מקומיים חדשים שלא גובו.
- הרץ disableSET כדי לחסום קריאה וכתיבה מרחוק. ניתן גם לארכב את ה-Web app ב-Manage deployments ולבטל את ההרשאה בחשבון Google.
- אם כבר הוגדרה גרסה 1.6: גבה מקומית, נתק את החיבור, צור פרויקט חדש לפי ההוראות, וחבר אותו. לאחר אימות הגיבוי החדש, בטל את הפריסה וההרשאות הישנות. אין למחוק גיבוי ישן לפני אימות החדש.

## מה מוגן ומה לא
המפתח נשמר במכשיר, בשרת נשמר רק SHA-256 שלו; הבקשות מועברות ב-HTTPS. אין מפתחות בקוד GitHub. הקוד אינו מקבל מזהה גיליון מהלקוח. פעולות חוזרות מוגנות בעזרת גרסה ומזהה פעולה, וקוד השמירה משתמש בערכי תאים מפורשים ולא בנוסחאות. מדיניות CSP מצמצמת חיבורים חיצוניים אך אינה מונעת כל נזק מקוד זדוני מאותו אתר. מומלץ 2FA ב-GitHub וב-Google ולהגביל כתיבה למאגר.

נתוני האימון נגישים בגיליון הפרטי כטקסט קריא, ולכן אין הצפנה מקצה לקצה. הגיבוי מוגבל למכשיר פעיל אחד, עם הגנה מדריסה במקרה של שינוי במכשיר אחר. אין מיזוג אוטומטי. שינויים בגיליון אינם מיובאים אוטומטית. אין הבטחה לגיבוי ברקע כאשר iOS סוגר את האפליקציה, וקיימות מכסות Google. כתובת ציבורית עשויה לספוג הצפת בקשות; המפתח אינו מונע צריכת מכסה של בקשות שגויות.

מקורות: [Sheets API scopes](https://developers.google.com/workspace/sheets/api/scopes), [Advanced Sheets service](https://developers.google.com/apps-script/advanced/sheets).
