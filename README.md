# Zwergenwald: A Tannheimer Tal Christmas

A cozy stylized low-poly 3D web exploration adventure set in **Nesselwängler Zwergenwald** and the **Tannheimer Tal** valley in North Tyrol, Austria on Christmas Eve.

## Highlights
- **5 Alpine Zones + 2 Enterable Interiors:** Explore *Nesselwängler Zwergenwald*, *Haldensee*, *Tannheim Village*, *Vilsalpsee*, the bonus *Neunerköpfle Summit* (via animated Alpine Gondola), plus *Opa Wastl's Tree-Stump Cottage* and *Klara's Lebkuchen Bakery*.
- **14 Illustrated Gnomes & 5 Alpine Folklore Baddies:** Meet 14 unique gnomes with custom SVG portraits, chase off each zone's folklore baddie with aimed snowballs, and complete cozy Alpine mini-games.
- **Wooden Sled, Brass Compass & Guiding Firefly:** Carve down snowy hills on a slope-tilting wooden sled, follow the brass Alpine compass, or pulse your lantern for a guiding firefly.
- **Wanderpass Scrapbook, Live 3D Wardrobe & Holiday Postcard Photo Mode:** Collect stamps, swap live 3D hats and scarves, and snap downloadable PNG holiday postcards.
- **4-Act Lighting, Aurora & Grand Finale:** Progress from Crisp Morning through Golden Alpenglow and Starry Twilight to a fireworks & *"Stille Nacht"* finale.

## Controls
| Action | Key / Input |
|---|---|
| Move | `WASD` / Arrow Keys / Gamepad / Mobile Touch |
| Jump / Scarf-Glide / Climb | `Space` |
| Interact | `E` / `Enter` |
| Wooden Sled | `Shift` |
| Aim & Throw Snowballs | Hold `F` or Right-Click (aim with mouse or `WASD`), release or Left-Click to throw; `T` quick-toss |
| Lantern / Guiding Firefly | `R` (press again while lit to release the Firefly) |
| Wanderpass & Wardrobe | `J` |
| Photo Mode | `P` |
| Map / Pause | `M` / `Esc` |

## Local Development
```bash
npm install
npm run dev      # Start local dev server
npm test         # Run unit tests
npm run build    # Type-check and build static bundle into dist/
```

## Deployment (GitHub Pages)
Every push to `main` automatically runs tests, builds the static Vite bundle (`dist/`), and deploys it to GitHub Pages via `.github/workflows/deploy.yml`.
