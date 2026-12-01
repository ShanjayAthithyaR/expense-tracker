AURUM - FULL WEBSITE PROJECT

TECHNOLOGIES
- HTML5: separate pages and forms
- CSS3: minimal responsive design
- JavaScript: form handling, calculations, filtering and navigation
- IndexedDB: local browser database

RUN
1. Extract the ZIP.
2. Open the extracted folder in VS Code.
3. Use the Live Server extension.
4. Right-click login.html and choose "Open with Live Server".
5. Create an account, then log in.
6. Add transactions from All Expenses. Dashboard and Insights & Analytics read those same records.

PAGES
login.html - login and account creation
index.html - dashboard
expenses.html - add income/expenses and transaction history
bills.html - bills and subscriptions
investment.html - investment records
cards.html - card nicknames and last four digits only
goals.html - savings goals
insights.html - combined insights and analytics
settings.html - local account info and delete financial records
support.html - storage/help information

DATABASE LOCATION
Database name: SpendWiseLocalDB (kept for compatibility with existing browser data)
Object stores: users, transactions, bills, investments, cards, goals
It is stored in the browser's IndexedDB for the website origin. It is not a .db file in this project folder.
In Edge/Chrome: press F12 > Application > IndexedDB > SpendWiseLocalDB.
Browser controls the exact disk path. Clearing site data may erase records. Data does not sync across browsers/devices.

SECURITY
The demo stores a PBKDF2-HMAC-SHA-256 password hash with a random salt, not the raw password. This is still a client-side educational demo, not production authentication. Users can inspect or modify browser data. Do not use real financial account credentials or sensitive card information. Production apps need server-side authentication, HTTPS, secure session handling and backups.

NOTES
- Run through localhost/Live Server, not by double-clicking the HTML files. Web Crypto requires a secure context.
- This starter uses localStorage/sessionStorage only for the temporary signed-in session; financial records are in IndexedDB.
- Charts are simple CSS visual summaries rather than a charting library.
