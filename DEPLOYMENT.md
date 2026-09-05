# Deploying the Sakshi Creation frontend (Vercel)

This is a standard Next.js app — Vercel deploys it with no special
configuration. It talks to the backend entirely through one environment
variable, `NEXT_PUBLIC_API_URL`.

## What changed in this codebase

- Two oversized image assets were fixed — they were breaking the production
  build entirely:
  - `public/images/Sakshi Creation Mini Logo (1).png` was a 7.3 MB,
    10875×10875px PNG. Resized/compressed to 800×800 (~70 KB).
  - `public/images/Sakshi Creation Logo (1).png` was a 3 MB, 10875×4194px
    PNG. Resized/compressed to 1200×463 (~80 KB).
  - `public/favicon.ico` was actually a 14.5 MB, 10875×10875 PNG mislabeled
    as `.ico`. Replaced with a proper multi-resolution 32 KB `.ico`.
    (Every page load was fetching a 14.5MB "favicon" — this alone was
    hurting real-world load times badly, independent of the build issue.)
- Added `.env.example` for `NEXT_PUBLIC_API_URL`.
- No code logic changes were needed for file uploads/downloads — the
  components already handled absolute URLs correctly, which is exactly what
  the backend now returns (Supabase Storage URLs).

## 1. Push this code to GitHub

```bash
cd sakshi-creation-main
git init                     # skip if already a git repo
git add .
git commit -m "Fix oversized images, prepare for Vercel deployment"
git branch -M main
git remote add origin https://github.com/<your-username>/sakshi-creation-frontend.git
git push -u origin main
```

## 2. Deploy to Vercel

1. https://vercel.com → Add New → Project → import your GitHub repo.
2. Framework preset: Next.js (auto-detected).
3. Environment variable:

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | your Render backend URL, e.g. `https://sakshi-backend.onrender.com` (no trailing slash) |

4. Deploy.

## 3. Close the loop with the backend

Once Vercel gives you the deployed URL (e.g.
`https://sakshi-creation.vercel.app`), go back to your Render backend's
environment variables and set `CORS_ORIGIN` to that exact URL, then let it
redeploy. Until you do this, API requests from the deployed frontend will be
blocked by CORS.

## Notes

- `next.config.ts` has `output: "standalone"`, which is meant for
  self-hosted/Docker deployments. It's harmless on Vercel (Vercel ignores it
  and uses its own build output), so it was left as-is — only relevant if you
  ever self-host this instead.
- If you add more large images going forward, keep them under ~1-2 MB and
  reasonably sized (product photos rarely need to be >2000px wide) — an
  oversized image is what broke the build this time.

## Troubleshooting

- **Login/API calls fail with a network error** → check `NEXT_PUBLIC_API_URL`
  is set in Vercel's project settings and that you redeployed after adding it
  (env var changes need a redeploy to take effect).
- **CORS error in browser console** → see step 3 above.
- **Build fails on Vercel with an image/webpack error** → check for any newly
  added images over a few MB in `public/images`.
