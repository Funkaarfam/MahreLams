# MEHRE LAMS — repaired Vite project

## Run locally

1. Extract this ZIP.
2. Open Command Prompt in the extracted `mehre-lams` folder (the folder containing `package.json`).
3. Run:

   ```cmd
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite (usually http://localhost:5173/).

## Important store configuration

Before accepting real orders, open `src/config.ts` and replace `WHATSAPP_NUMBER` with the store's real WhatsApp number in international format (digits only, e.g. `923001234567`). Also update the Instagram URL and email if needed.

## Notes

- The original source files from the uploaded ZIP are preserved.
- Missing Vite files (`package.json`, Vite config, TypeScript configs, `index.html`, React entry point, and CSS entry point) have been added.
- The original app imports a Helix Ribbon Hero component that was not included in the uploaded ZIP. A compatible local hero component has been added at `src/components/ui/helix-ribbon-hero.tsx` so the project has no missing local imports.
- Product photos are loaded from Unsplash URLs in `src/data/products.ts`; an internet connection is needed for those remote images.
