# Jarvis app

A phone-first personal chief-of-staff app. It opens on today's to-do list, and has tabs for learning (with videos that play inside the app), health numbers from Apple Watch, the job search and outreach progress, and events.

- **No backend server.** The app is static files on GitHub Pages. It reads one JSON feed from a Google Apps Script web app that sits on the owner's Google Sheets and Calendar, and writes ticks back to the same sheets.
- **No personal data in this repo.** Without a data link the app runs in demo mode on `demo.json`, which is made up.
- **Built with Claude.** Daily routines run as scheduled Claude tasks that write to the same sheets: a morning brief, a job search, outreach prospect research and an Apple Health sync through an iPhone Shortcut.

Case study: [case-study.html](https://jayp-hash.github.io/jarvis-app/case-study.html)

Files: `index.html`, `style.css`, `app.js` (the app), `engine.js` (stick-figure animation for exercise and dance moves), `demo.json` (sample data).
