# GLCC GPS Attendance

GPS-based classroom attendance for the Global Language Center (GLCC), Rangsit University.

Built as an internship project. It checks that people are actually inside the room, not only that they scanned a form.

## What it does

- **Team-leader shift** — Team-leaders open a duty session at Building B7 (28 m fence). Other team-leaders scan the QR and check in with GPS. Students cannot join the shift.
- **Teach now** — From the shift, a team-leader opens a student class. Their status on the shift becomes Teaching (a faded shadow) so they are not marked absent while they teach.
- **Student check-in** — Students scan the class QR, choose Thai or Non-Thai, allow location, and appear on the map. Outside the fence for one minute becomes Absent.
- **Stay-on-page warning** — Leaving the page or locking the phone starts a one-minute countdown to Absent.
- **Admin dashboard** — Select classes and weeks, see counts, filter Thai / Non-Thai, and export a clean receipt (hours waiting and hours teaching, not one row per small span).
- **Class title** — Student classes show a greeting by time (Good morning / Good afternoon / Good evening) instead of the course code.

## Roles

| Role | What they do |
|------|----------------|
| Student | Join a class by QR or code. Cannot join a team-leader shift. |
| Mentor | Create a class and show the QR. |
| Team-leader | Open a shift, then Teach now to open a student class. |
| Admin | Attendance dashboard and export. Does not create classes. |

## Demo account

Admin is created automatically:

- Email: `admin@glcc.rsu.ac.th`
- Password: `Admin1234`

Student, Mentor, and Team-leader accounts are created on the sign-up page.

## How to run

```bash
npm install
npm run dev
```

Open http://localhost:8080

The app uses a local database (PGLite). Data stays on the machine that runs it.

## What is finished

- GPS fence (B7 28 m, or Current location for demo)
- Team-leader shift and Teach now
- Student join with Thai / Non-Thai
- Weak connection then Absent
- Attendance dashboard and CSV export
- Clean class titles

## What still needs the real website

- Real university login
- Shared database with the official site
- Editing a class from the attendance dashboard
- Connecting this feature into the existing Laravel ILC-Web codebase

## For the web team

This is a TanStack Start (React) demo. The official site is Laravel. The next step is to review the feature and, if approved, adapt the GPS and attendance parts into the existing ILC-Web repository.
