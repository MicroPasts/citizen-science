# Custom Themes

MicroPasts CitSci supports pluggable whole-system themes so organizations can completely customize the layout, header, footer, typography, and color system of their instance.

## Creating a Theme

1. Create a folder under `themes/<your-slug>/` containing:
   - `theme.json` — theme name, `brand_name`, and CSS design `tokens` (`bg`, `fg`, `muted`, `accent`, `accent-fg`, `surface`, `border`).
   - `theme.css` — optional custom CSS / typography rules.
2. *(Optional)* To override the entire page shell (header, navigation, sidebar, footer), add a React layout at:
   `resources/js/Themes/<your-slug>/Layout.tsx`
   If omitted, the theme automatically uses the default layout with your tokens and CSS.
3. Activate your theme in `.env`:
   ```env
   CITSCI_THEME=heritage
   ```
   Then run `php artisan config:clear`.

   (`PYBOSSA_THEME` is still honoured as a fallback for older environments.)

## Optional `theme.json` Sections

- **`partners`** — `{ "heading": "...", "logos": [{ "name": "...", "src": "/themes/<slug>/logos/x.png" }] }` renders the institutional partner strip (home page only).
- **`footer`** — `bg`, `social` (`label`, `href`, optional `icon`), `about_*`, `links`, `contact_lines`, `contact_email`. Social links render as SVG icons for Facebook, GitHub, YouTube, Sketchfab, Bluesky and Mastodon, with a globe fallback.

## Design Conventions (MicroPasts theme)

- Sharp, unrounded `0px` panels and logos (linked-art-toolkit aesthetic).
- Palette: navy `#192036`, royal blue `#2c1f6d`, amber `#f59e0b`, paper `#fafbf9`, pastel band `#eef4f6`.
- Avatars are the one deliberate exception — always rendered as circles via `resources/js/Components/UserAvatar.tsx`.
- Shared theme assets live in `public/themes/<slug>/` (logos, badges, avatar presets, card mockups).
