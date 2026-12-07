# Guest book

Plain HTML, CSS and JavaScript guestbook with Supabase storage.

```
guestbook/
├── index.html
├── css/style.css
├── js/config.js      <- put your Supabase URL + public key here
├── js/app.js
├── supabase/setup.sql
└── README.md
```

## Run locally
1. Open the `guestbook` folder in VS Code.
2. Install the "Live Server" extension, right-click `index.html` -> "Open with Live Server".
   (Or in a terminal inside the folder: `python3 -m http.server 8000` then open http://localhost:8000)
3. Without Supabase set up, the site runs in demo mode (messages saved in your browser only).

## Connect Supabase
1. Create a free project at supabase.com.
2. SQL Editor -> New query -> paste `supabase/setup.sql` -> Run.
3. Project Settings -> API: copy the Project URL and the anon/publishable key into `js/config.js`.
   Never use the service_role / secret key in this project.
4. Reload the site and send a message. It appears in Table Editor -> guestbook_messages with approved = false.
5. Tick `approved` on a row and it shows on the site (within 30 seconds, or on reload).
