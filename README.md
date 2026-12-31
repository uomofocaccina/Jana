Jana 0.12
Just Another Note Application.
===========================

This is a simple note-taking application built with a frontend using plain Javascript and a backend using .NET. It also includes a service worker for offline capabilities.

<p align="center"><img src="logo.png" alt="Jana logo" /></p>

Try it online
--------
You can try JANA without installing anything: sign up at **https://signup.try-jana.com/** and start taking notes right away.

Why Jana?
--------
After reading Tiago Forte's book "Build a Second Brain", I decided to create a simple app to organize notes that could help me manage my ideas and knowledge more effectively.
Just folders and notes.
A single web application to manage everything on my computer and phone.
Data is stored locally in the browser to ensure privacy and offline availability. A private backend enables synchronization between devices.

Features
--------
- Create, read, update, and delete notes.
- Rich text editor: headings, bold, italic, strikethrough, lists, checklists, code blocks, links and images.
- Notes are saved as plain Markdown: switch to the source with one click and edit it directly.
- Paste Markdown to get formatted text, or paste images straight into a note.
- Organize notes into folders.
- Offline access.
- Synchronization between devices via a private backend.

Running with Docker
--------

**Docker Compose**

Copy `docker-compose.yml`, set a strong `JWT__JWTKey`, then run:
```bash
docker compose up -d
```
The SQLite database is persisted in `./data` on the host, mapped to `/app/db` inside the container.

**Docker Compose — build from source:**

To build the image directly from source:
```bash
docker compose -f docker-compose-build.yml up -d --build
```

**Docker CLI:**
```bash
docker run -d \
  --restart unless-stopped \
  -v /your/path/db:/app/db \
  -p 8080:8080 \
  -e JWT__JWTKey=your_long_random_secret \
  -e JWT__JWTIssuer=Jana \
  -e JWT__JTWAudience=Jana \
  --name jana \
  uomofocaccin/jana
```

The app will be available at `http://localhost:8080`.  
Default credentials: `admin` / `admin` — **change the password after first login**.

TODO / Roadmap
--------
- [x] Admin section to manage users (create, disable, reset password)
- [x] Icon-based context menu for actions: new note, new folder, edit, delete
- [ ] Favorites: mark notes/folders as favorites for quick access
- [ ] WebSocket support for real-time note updates across devices
