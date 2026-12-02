# Rolling Stock – Wheelset Exchange Record

Web app for wagon wheelset exchange documentation. Mirrors the "Record of Wheel Exchanges & Brake Equipment Details" workbook.

## Stack
- **Frontend**: Static HTML/CSS/JS (Cloudflare Pages)
- **Backend**: Cloudflare Pages Functions (`/api/*`)
- **Database**: Cloudflare D1 (SQLite)

## Deploy
1. Create GitHub repo and push this folder.
2. In Cloudflare Dashboard → Pages → Connect to Git → select repo.
3. Build settings:
   - Framework preset: `None`
   - Build command: *(leave empty)*
   - Build output directory: `public`
4. Create D1 database: `wrangler d1 create rolling-stock-db`
5. Bind D1 to Pages project as `DB` (Settings → Functions → D1 bindings).
6. Apply schema: `wrangler d1 execute rolling-stock-db --file=./schema.sql --remote`

## Local dev

## Required dashboard configuration
- D1 database: `rolling-stock-db` (Storage & Databases → D1)
- Pages project → Settings → Bindings → D1 database binding:
  - Variable name: `DB`
  - Database: `rolling-stock-db`
- Apply schema once against the remote DB (D1 Console → paste `schema.sql` → Execute)
