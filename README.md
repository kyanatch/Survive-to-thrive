# Survive to Thrive: GitHub Pages + Supabase edition

The same birthday game (six levels, six vintage-envelope letters, dress-up characters, custom endings), now hosted **free**:

- **GitHub Pages** serves the website (static files in `docs/`).
- **Supabase** replaces Express + SQLite (accounts, games, letters, saved progress).

Your original project was not touched. This is a separate copy.

```
docs/                 <- the website (this is what GitHub Pages publishes)
  config.js           <- the ONLY file you edit (your Supabase URL + anon key)
  index.html, auth.html, dashboard.html, create.html, created.html,
  play.html, admin.html, how-to-play.html, common.js
  game.html           <- your game (gameplay fixes applied, see GAME-FIXES.md)
  scenes.js, style.css<- byte-for-byte unchanged
supabase/
  schema.sql          <- run once: tables, security rules (RLS), functions
  verify-rls.sql      <- optional self-test of the security rules
```

---

## Part 1: Set up Supabase (about 10 minutes)

1. Go to <https://supabase.com>, sign up, and click **New project**. Pick a name, a strong database password (save it somewhere; you will not need it on the website), and a region near you.
2. When the project is ready, open **SQL Editor** > **New query**, paste the entire contents of `supabase/schema.sql`, and press **Run**. It should finish with "Success".
3. Open **Authentication** and configure these:
   - **Sign In / Providers > Email:** decide on **Confirm email**.
     - **Off** = people can register and start immediately (same as your old site). Easiest.
     - **On** = people must click an emailed link first. Supabase's built-in email sender only allows a few emails per hour, so if you turn this on (or want password-reset emails to be reliable) add your own SMTP provider under **Project Settings > Authentication > SMTP**.
   - **URL Configuration:**
     - **Site URL:** `https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPO-NAME/`
     - **Redirect URLs:** add `https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPO-NAME/auth.html`
     (These make password-reset and confirmation links return to your site. For local testing you can also add `http://localhost:8000/auth.html`.)
4. Open **Project Settings > API** (labelled "API Keys" in newer dashboards). Copy two things:
   - **Project URL** (looks like `https://abcdxyz.supabase.co`)
   - the **`anon` / `publishable`** key (safe to be public)

   > **Never** copy the **`service_role`** / **secret** key anywhere in this project. The site checks `config.js` and refuses to run if it detects one.

## Part 2: Connect the website to Supabase

Open `docs/config.js` and replace the two placeholders:

```js
window.STT_CONFIG = {
  SUPABASE_URL: 'https://abcdxyz.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOi...your anon/publishable key...'
};
```

These two values are designed to be public. The database rules (RLS) are what protect your data.

## Part 3: Put it on GitHub Pages

1. Create a GitHub account if needed, then **New repository** (for example `survive-to-thrive`). It must be **Public** for free Pages hosting on a free GitHub account.
2. Upload the contents of this folder to the repository (on the repo page: **Add file > Upload files**, drag in `docs`, `supabase`, `README.md`, and `.gitignore`; commit). Make sure the `docs` folder keeps its structure and the hidden `.nojekyll` file inside it is included. If your uploader skips hidden files, create an empty file named `.nojekyll` inside `docs` using **Add file > Create new file**.
3. Go to **Settings > Pages**. Under **Build and deployment** choose **Deploy from a branch**, branch **main**, folder **/docs**, and **Save**.
4. After a minute the page shows your address: `https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPO-NAME/`. Make sure it matches the Site URL you entered in Supabase (Part 1, step 3).

Every link in the site is relative, so it works under that `/YOUR-REPO-NAME/` path automatically. Friends' links look like
`https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPO-NAME/play.html?g=<long-random-token>`.

## Part 4: Make yourself the administrator

1. Open your live site and **register** with the email you want to use as admin.
2. In Supabase **SQL Editor**, run (with your email):

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

3. Log out and back in. An **Admin** link appears in the menu. (This replaces the old `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables.)

## Part 5: Check that everything is secure and working

1. **Security self-test (recommended):** in the SQL Editor paste and run `supabase/verify-rls.sql`. It creates temporary fake users and tries to break the rules (reading other people's letters, skipping levels, promoting itself to admin, and so on), then rolls everything back. The last line should read `ALL CHECKS PASSED`.
2. **Real walk-through:** register, create a game, open the friend link in a private/incognito window, play, and confirm the envelope and letter appear after each level and that closing the tab and reopening the link resumes where you stopped. Then press **Reset progress** on the dashboard so your friend starts fresh.

---

## How access is locked down

| Who | What they can do |
|---|---|
| **Visitor / friend with no login** | Nothing in any table. Can only call four functions (`play_info`, `play_letter`, `play_start`, `play_complete`), each requiring the game's secret link token. A letter is only returned after that level was completed on that game. Wrong or missing token returns "not available". |
| **Sender (logged in)** | Can read and delete only their own games, letters and progress. Cannot write to tables directly; creating/editing/resetting goes through functions that check ownership and validate every field. |
| **Another sender** | Sees nothing of anyone else's games. |
| **Admin** | Sees counts, user list and game list; can disable users/games. Cannot read letters or link tokens. |
| **Disabled user** | Can no longer read or write anything (enforced in the database, not just the browser). |

Row Level Security is on for all four tables, and every database function has its permissions explicitly locked down. The site only ever uses the public anon key.

## What is the same

Design, animations, all six levels (`game.html` keeps the same levels and story; see `GAME-FIXES.md` for the balance fixes), the vintage envelopes, character dress-up, the four built-in endings plus "Describe your own", the 25-games-per-account limit, the 25-second minimum per level, level order enforcement, saved progress, edit/reset/delete, the admin panel, forgot-password.

## What is different (please read)

1. **Link format changed.** `https://site/play/ID` became `play.html?g=ID` because GitHub Pages cannot do server-side routing. Links from the old site will not work on the new one.
2. **Old accounts and games are not migrated.** Supabase cannot import the old scrypt password hashes, so senders register again. If you have real games in the old SQLite database that you want to carry over, tell me and I can write a one-off export/import script.
3. **Optional Claude-reads-your-ending-description feature is not included.** It needed `ANTHROPIC_API_KEY` on the server, and a key cannot safely live in a GitHub Pages site. The site uses the built-in keyword reader (exactly what the old site did when no key was set). It could be rebuilt as a Supabase Edge Function if you want it.
4. **Password-reset emails** now come from Supabase (configure SMTP there) instead of `SMTP_URL` in Node.
5. **Rate limiting of login/registration** is now handled by Supabase Auth instead of the old in-memory limiter.
6. **Free-tier reality check:** Supabase's free plan has paused projects that sit idle for about a week (check their current terms). If your friend's birthday is far off, open the site or Supabase dashboard shortly before, and restore the project if it was paused. A paused project makes the links show "not available".

## Troubleshooting

- **Red banner "not connected to Supabase yet":** `docs/config.js` still has the placeholders.
- **Red banner mentioning a SECRET key:** you pasted the wrong key. Remove it, rotate it in Supabase (Project Settings > API), and use the anon/publishable one.
- **"Cannot reach the server" / the Supabase script fails to load:** the site loads `supabase-js` from the jsDelivr CDN, pinned to version 2.45.4 in every page's `<script>` tag. If that version is ever unavailable, change `2.45.4` to a current 2.x version in the HTML files.
- **Reset/confirmation emails go to the wrong place or error:** the Site URL and Redirect URL in Supabase (Part 1, step 3) must exactly match your GitHub Pages address.
- **`verify-rls.sql` fails at the very first insert into `auth.users`:** your Supabase version needs extra columns for that table; skip the script and do the manual walk-through in Part 5 instead.
- **To test locally:** from the `docs` folder run `python3 -m http.server 8000` and open <http://localhost:8000>.

## Game characters and endings (unchanged feature notes)

The sender dresses both characters (skin tone, hair, outfit, colours, glasses, beard). They appear in the 3D game as the companion and the player's hands, and in the ending holding hands. The ending is one of four scenes or "Describe your own": type a description and the site builds the scene (place, time of day, weather, extras like stars, snow, lanterns, campfire, fireworks).

