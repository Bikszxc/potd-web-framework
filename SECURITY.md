# Security

This project is archived. There is no promise of security updates, so you are responsible for your own copy.

If you find a serious problem, please report it with **Security > Report a vulnerability** on the GitHub page instead of a public issue.

## If you run it

- Keep the Supabase service role key only on the website's server and the bridge machine. Anyone who has it can read and change everything.
- If a key ever ends up in a commit, a screenshot or a chat, replace it. Deleting the message is not enough.
- Give the admin role to people you trust. Admins can give out items and money.
- Do not run `supabase/seed.sql` on a live project. It adds test accounts, one of them an admin.
- Put the website behind a proxy that sets `X-Real-IP` itself. The site trusts that header to count ping votes.
- Update the packages from time to time with `npm audit`.
- Read [docs/known-issues.md](docs/known-issues.md), above all the parts about cheating and privacy.
