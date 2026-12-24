# The Arcade

Directory page for my browser games, served with GitHub Pages at https://play.victorianuestra.com

| Game | Play |
|---|---|
| SILENT NIGHT '96 | https://silentnight.victorianuestra.com (own repo, `silent-night-96`; the old folder here only forwards players) |
| RETROKINGS: DAILY GRIND | https://dailygrind.victorianuestra.com |
| KORY'S BIG WATER | https://korysbigwater.victorianuestra.com |
| TOP SHELF | https://topshelf.victorianuestra.com |
| GOLFFELLAS | https://golffellas.victorianuestra.com |
| OPEN HOUSE '96 | https://openhouse96.victorianuestra.com |
| FLOODED LA | https://floodedla.victorianuestra.com |
| The Fernando Mendoza Experience | https://mendozaexperience.victorianuestra.com |
| Cleeroy's Cock Fight Club | https://cleeroysfightclub.victorianuestra.com |

To add a game: put its 180×180 app icon in `icons/` and add an entry to the `games` list in `index.html`: `d` is the full line, `t` the short line phones show, `c` the cabinet's colour, and `added` (a date) shows NEW for two weeks. The first game in the list gets the big cabinet. If the game isn't online yet, give it a `check` (a small image on its site): the button says SOON until that image loads, then turns into PLAY by itself.

## Media kits

The Media kits tab (https://play.victorianuestra.com/#media) links to each game's own `/press/` page. To add one: put a 720×405 cover in `kits/` and add an entry to the `kits` list in `index.html`.

## Look and feel

- Logo and app icons: a pixel arcade cabinet (`logo.png`, `favicon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512*.png`), plus `og-image.png` for link previews.
- The room at the top (`hero.js`): one cabinet per game in its own colour, with the game's icon on its screen. Tapping one jumps to that game. It also draws the carpet under the page.
- Each game below is a cabinet: lit sign, screen, joystick, share button, PLAY. Phones get two to a row.
- Each cabinet screen is a small living pixel scene behind the game's icon (`cabinets.js`): rain over downtown for FLOODED LA, an Arizona fairway at sundown for GOLFFELLAS, a sunny valley street with the OPEN sign out for OPEN HOUSE '96, a night stadium for Mendoza, a county fair barn ring with two roosters trading jabs for Cleeroy's Cock Fight Club, Santa's sleigh crossing a snowy town under searchlights and flak for SILENT NIGHT '96, a sunset shop counter with a pour on the scale for TOP SHELF, a dock at sundown for KORY'S BIG WATER, and a night court with a tee on the press for RETROKINGS: DAILY GRIND. Idle cabinets run dim; hovering or tabbing to one (or scrolling it to the middle of a phone screen) powers its lights up.
- Arrow keys move between cabinets; Enter plays.
- Picking a game: a coin burst, then a pixel iris closes on its icon before the game loads. Tapping the sign sets off fireworks.

To add a game's scene: write a painter in `cabinets.js`, add it to `SCENES` under the game's icon name.

## Credits

- Effects: [pixelfx](https://github.com/patch-gg/pixelfx) (MIT), in `vendor/pixelfx/` with its LICENSE and NOTICE.
- Iris transition: adapted from [Universal-Transition-Shader](https://github.com/cashew-olddew/Universal-Transition-Shader) (CC0).
- Cabinet scenes: painted with the [Pixel Worlds](https://github.com/finktheartist/pixel-worlds) kit (MIT), in `vendor/pixel-worlds/` with its LICENSE. The power-driven lighting follows the [LutLight2D](https://github.com/NullTale/LutLight2D) palette-lighting idea (technique only).
- Fonts: Jersey 15, Jersey 25 and Silkscreen, SIL Open Font License, self-hosted in `fonts/`.
- Sounds: HAP 8-Bit SFX & Music Pack V2 by Hunter Audio Production, `sfx/` (see `sfx/NOTICE.txt`; these files aren't for reuse on their own).
