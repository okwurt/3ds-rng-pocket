<div align="center">
  <img src="public/icons/icon-192.png" alt="PocketFinder" width="96" height="96" />
  <h1>PocketFinder</h1>
  <p><a href="https://okwurt.github.io/3ds-rng-pocket/"><strong>Open PocketFinder</strong></a></p>
</div>

PocketFinder is a browser-based RNG tool for Pokémon Black/White (Gen 5), X/Y, OR/AS, S/M and US/UM. It began as a fork of **3DS RNG Pocket**, a port of **3DSRNGTool v1.0.6** for the 3DS generations, and adds a Gen 5 section (the DS door: Gen 5 first, Gen 4 planned) whose engine is a clean implementation verified against PokeFinder's published test vectors.

I made it to do RNG manipulation directly from my phone while playing on a 3DS, without having to keep a PC nearby.

You can install it on Android or iOS using **Add to Home Screen**. It also works in a desktop browser (screens 1024 px and wider use a side-by-side layout).

Frame searches, QR frame lookup, and all Gen 6 tools work offline after the first load. PokeReader OCR needs a one-time online download. Gen 7 Save/ID clock lookups require an internet connection when submitting the sequence.

## Supported games and workflow

### Gen 7 (S / M / US / UM)

1. Tap **Open Gen 7** (profiles and `EN`/`IT` language switcher are under **More → Trainer Profiles**).
2. In **Seed**, enter your initial hex seed, scan a PokeReader screen with [**Scan overlay**](#pokereader-ocr-cfw-only) (CFW only), or use [**Use camera**](#clock-camera-stock-3ds2ds-gen-7) for stock 3DS/2DS clocks.
3. Choose **Stationary** (including Timeline / Timeline Leap), **Wild** (Normal, Fishing / Fishy Timeline, SOS), **Egg** (Frame Search, Shortest Path, 127 Magikarp, Main RNG Egg), **More → Event** (`.wc7`/`.wc7full`), **More → ID RNG**, or **More → Tools** (Pokérus, Festival Plaza, Battle Tree, Roto Loto, Berry Piles).
4. Set **Min Frame**, **Max Frame**, and filters (**Safe Frames Only** helps when NPCs are present), then tap **Search**.
5. Tap a result to open **Timeline from #…**, set **Min Frame** / **Target**, or check **Around Target (±100F)** if you missed (with **Filters → Calculate IVs from stats** assuming 0 EVs).

### Gen 6 (X / Y / OR / AS)

1. Tap **Open Gen 6** and set up your game version, TID/SID, and Shiny Charm in **More → Trainer Profiles**.
2. In **Seed**, enter your 32-bit **MT Seed (hex)**, scan a PokeReader screen with [**Scan overlay**](#pokereader-ocr-cfw-only) (`MT Seed`, `MT Advances`, `TinyMT S3–S0`, or Daycare `Egg Key`), find your seed with **MT Seed Finder** (1 capture with IV ranges + nature, or 2 exact captures across 1/2/4 Web Workers), or calibrate blinks/fidgets/weather/slots in **TinyMT Timeline**.
3. Search **Stationary** (including Poké Transporter), **Wild** (Normal, Fishing, Rock Smash, Cave Shadows, Trap, Friend Safari, Hordes, PokéRadar 9×9, DexNav), **Egg** (`Key0`/`Key1` preview, Egg RNG, Main RNG Egg), **More → Event** (`.wc6`/`.wc6full`), **More → ID RNG**, or **More → Tools** (Pokérus) and IV-from-stats.

## Finding your seed

### Clock camera (stock 3DS/2DS, Gen 7)

If you play on a stock console without CFW, **Use camera** helps you read the brief bottom-screen loading clock in **Save**, **New Game ID**, and **QR Scanner** without trying to eyeball it live.

#### Save Screen (`End · Offset 4`) step-by-step

1. On your phone, open **Seed → Save → End → Offset 4 → Use camera**. On your 3DS/2DS, boot or Soft Reset to the Title screen (**Press A / Start**) and wait there. The online Save lookup expects your sequence to start from the **very first** Continue screen of that boot.
2. Press **A** on the 3DS/2DS to enter **Continue**. Right after the loading clock finishes, tap **Freeze** on your phone.
3. Scrub the last **30 frames (60 ms steps, ~1.8 s)** back to the **last clear frame where the clock is still visible**, right before or as the Trainer portrait appears.
4. Tap **Center reticle** to align the ring with the clock hub (drag anywhere on the square or nudge with `← ↑ ↓ →`). Compare both hands, especially the faster `2×` long yellow hand, against the side-by-side `Clock_XX` sprite, then tap **`+ Add XX`**.
5. Press **B** to return to the Title screen and repeat steps 2–4 until you have **at least 8 consecutive readings**. Never Soft Reset mid-sequence or your seed will change; if you miss a reading or entered Continue earlier, Soft Reset for a fresh boot.
6. Tap **Look up seed online** once your sequence is ready (internet is only used when you submit; no requests are sent while collecting).

<p align="center">
  <img src="docs/images/clock-camera-frozen.jpg" width="280" alt="Clock camera frozen frame showing the 17-tick reticle centered on the 2DS clock, micro-scrub slider at 20/30 (-0.59s), Clock_12 comparison sprite, and + Add 12 button" />
</p>
<p align="center"><em>Frozen frame right before tapping <strong>+ Add 12</strong>: centered reticle, micro-scrub slider (<code>20/30 · -0.59s</code>), and the <code>Clock_12</code> reference sprite beside the button.</em></p>

<details>
<summary><strong>Watch a full 9-reading 2DS walkthrough (~1 min, muted)</strong> (1st reading at 1×, readings 2–8 sped up, 2 candidate seeds -> appending a 9th reading -> unique seed applied)</summary>

https://github.com/user-attachments/assets/83bb6c7b-9735-4101-ae7f-fbd64dc7e4b4

</details>

- **Save End (`Offset 4`) tip:** in physical 2DS testing, when the last clear clock frame sits midway between two close ticks, picking the next configuration (`+1`) usually works unless clearly far away. If 8 readings return multiple seeds, reopen **Use camera** to append a 9th reading instead of starting over.
- **Partial drafts & other modes:** you can save a partial draft (`< 8`) into the sequence (or choose **Save to sequence** on close) and finish manually, or vice versa. **Use camera** also supports **New Game ID** (`Start`, 9 readings) and **QR Scanner** (`Start`, min 2 readings, offline). It requests `1080p` from the rear camera; **Refocus AF**, zoom (`HW` / `Mix` / `Dig`), and rear **Lens** switching depend on your phone. Frozen frames ignore stray taps, and backgrounding the app pauses the camera while keeping your draft.

### PokeReader OCR (CFW only)

1. Open PokeReader's **RNG** or **Daycare** view on your 3DS/2DS.
2. In Pocket, tap **Scan overlay** (**Overlay** on narrow screens). Open it once while online until it finishes preparing; later scans work offline.
3. Take a photo with **Camera** or pick one via **Open photo** (full screen, no manual cropping).
4. Check each field's badge and zoomed crop before applying:
   - **`Verified ✓`** means a full mathematical match (`SFMT` in Gen 7; `MT` or full `32/32` `TinyMT` state `S3–S0` in Gen 6).
   - **`Probable`** or **`Unverified`** (and Daycare views) means you should check the crop and use the quick `8↔B` / `0↔D` digit swaps if needed.
5. Tap **Apply Seed + Frame**, **Apply Egg Seed**, **Apply Egg Key** (`Egg[0] → Key0`, `Egg[1] → Key1`), or **Apply to Timeline / ID RNG**. Nothing overwrites your active fields until you confirm.

Camera photos stay on your device and are never uploaded. The hosted site uses GoatCounter for cookieless, aggregated page-view stats.

## Parity and tested hardware

- **Gen 7 parity:** frame outputs were compared row by row against **3DSRNGTool v1.0.6** on sampled **Ultra Sun** and **Moon** cases across Stationary, Wild, Egg, Event, Trainer ID, and Misc RNG.
- **Gen 6 parity:** verified against **3DSRNGTool v1.0.6** across MT19937, TinyMT Timeline, Stationary/Transporter, Wild/Fishing/Rock Smash/Shadows/Trap/Friend Safari, Hordes, PokéRadar, Egg, Event (`.wc6`/`.wc6full`), ID RNG, Pokérus, and MT Seed Finder. For **DexNav**, patch/trigger logic matches `DexNav.cs` and Pokémon generation matches `Wild6` (the v1.0.6 desktop UI does not expose a full DexNav workflow).
- **OCR & hardware tested:** Gen 7 OCR verified on **Ultra Sun (PokeReader 0.7.4)**; Gen 6 OCR verified offline on **ORAS ITA 1.4** (real **Pokémon X/Y** PokeReader photos still pending). Physical testing covered **Clock camera** and **Scan overlay** on **Android Chrome (Galaxy S23) + Nintendo 2DS**, plus PWA install, camera, and offline use on **iPadOS Safari** (compact **iPhone Safari** layout not yet tested on hardware).

## Local development

Requires Node.js 22.x:

```bash
npm ci
npm run dev
```

Checks and production build:

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Reporting mismatches

If a row differs from desktop `3DSRNGTool v1.0.6`, open an issue on [GitHub Issues](https://github.com/dnaseed/3ds-rng-pocket/issues) with your **game version**, **seed** (and egg seed / TinyMT state if relevant), **RNG mode and frame**, **encounter settings**, and both expected and actual values.

## Credits and license

Gen 6 and Gen 7 RNG engines and research come from **wwwwwwzx** and the contributors to [3DSRNGTool](https://github.com/wwwwwwzx/3DSRNGTool). Gen 7 Save/ID clock lookups use **odanado**'s [rng-api](https://github.com/odanado/rng-api).

Released under the [MIT License](LICENSE). The ported RNGs carry the upstream [MT19937](public/licenses/MT.txt), [SFMT](public/licenses/SFMT.txt), [SFMT C#](public/licenses/SFMT_CS.txt), and [TinyMT](public/licenses/TinyMT.txt) notices.

3DS RNG Pocket is unaffiliated with Nintendo, Game Freak, Creatures Inc., and The Pokémon Company.
