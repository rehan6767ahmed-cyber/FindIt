# FindIt — community lost and found

## Connect the site
1. Create a Supabase project. In its SQL Editor, run `schema.sql` once on a fresh project. The script creates reports, threads, messages, row-level security policies, and the aggregate statistics function.
2. In `js/config.js`, enter the project URL and the **publishable** key (or legacy anon key). Never put a secret or service-role key in a web page.
3. Serve this directory over HTTP for local testing (`python -m http.server 8000`) or deploy it to a static HTTPS host. Open `index.html` through that server, not as a local file.
4. In Supabase Authentication URL Configuration set the Site URL to your deployed site. Add the exact URLs for `login.html` and `reset.html` to the redirect allowlist (include any hosting subdirectory; for local tests use `http://localhost:8000/login.html` and `http://localhost:8000/reset.html`). Enable email authentication and email confirmation. Configure SMTP and check confirmation/recovery templates and delivery before public launch.

## Verify with two accounts
- Register and confirm two emails. Publish a report with account A. Check that anonymous visitors can browse it and that live totals update on reload. Community members counts confirmed accounts; active reports are open, matched, or claimed.
- With account B in a separate browser profile, open the report and message its author. In A's Inbox, reply. An open conversation checks for new messages every five seconds and displays the latest 100.
- Check that a third account cannot read the thread, and that only A can change the report's status. Mark it returned and reload the home page to verify the counts.
- Test Forgot password, open the email link, enter a new password, then sign out and log in with it.

The original browser-local sample data and reports are not migrated. The landing page displays a setup notice before connection. Photos, descriptions, and locations are public, so never include contact information or sensitive details. The client uses Supabase Auth for sessions and recovery; chat relies on database row-level security, not hidden UI. This package is not deployed. Features outside the agreed scope (admin tooling, profile management, and other paste.txt modules) are not included.
