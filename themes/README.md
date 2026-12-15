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
