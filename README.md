# Interactive 3D Home Planner

A browser-based 3D home planner built with Three.js: starter layouts (studio, 1 BHK + movie room,
2 BHK, 3 BHK, loft), multiple storeys with stairs you can walk up, editable floors, walls, windows
and furniture, a furniture catalog in real sizes (`catalog.js`) with colours, duplicates, live
clearance measurements and wall snapping, wall paint per floor, a sun simulator, walk-through mode with light switches, saved layouts and projects
(IndexedDB), and optional Supabase sign-in sync.

## Run locally

```bash
python3 serve.py 5173
```

Then open http://localhost:5173.

## Cloud sync (optional)

Run `supabase-setup.sql` in your Supabase project's SQL editor and put the project URL and
**publishable** key in `cloud-config.js`. Never put the secret / service_role key in this repo.
