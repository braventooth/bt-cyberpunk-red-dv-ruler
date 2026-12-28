# BT Cyberpunk RED DV Ruler

A Foundry VTT V13 module that adds a dynamic, color-coded Cyberpunk RED difficulty-value measurement ruler.

## Features

- Adds a separate ruler category to Foundry's scene controls.
- Snaps both drag endpoints to the center of the active scene's grid space (gridless scenes remain unsnapped).
- Marks the measurement origin with a dot and the endpoint with an arrow.
- Updates the distance and DV live while dragging.
- Reprojects a released measurement when the canvas pans or zooms.
- Measures through the active scene's Foundry grid, so each map uses its own grid size, distance-per-tile, and units.
- Lists each controlled actor's weapon as a separate selectable range-DV tool.
- Uses each weapon's inventory icon for its matching ruler subcategory.
- Adds an all-equipped-weapons tool that shows each selected token weapon's DV for the measured distance.
- Displays distance and each `Weapon - DV` result in the panel and as a vertical list above the line.
- Reads each selected weapon's `system.dvTable` from Cyberpunk RED's configured DV Rolltable.

## Installation

1. Run `bun run package` from the project folder.
2. Copy `release/bt-cyberpunk-red-dv-ruler` into your Foundry User Data `Data/modules` directory.
3. Enable **BT Cyberpunk RED DV Ruler** for a Cyberpunk RED VTT world.
4. Open the **BT Cyberpunk RED DV Ruler** control category.
5. Select the weapon/table you want to measure with.
6. Drag from the desired starting point to the target point.

The weapon list is built from weapons on currently controlled tokens. With multiple controlled tokens, each option includes the token name.
While a weapon ruler tool is selected, canvas left-drag is reserved for measurement; switch to a token control to move tokens.

The package command bundles the JavaScript into one browser-ready module file and copies the manifest, styles, and language file into the installable folder.

The manifest points Foundry to the latest GitHub release. When publishing a release, update its `download` URL in `module.json` to the matching versioned release ZIP.

The module does not define or substitute a DV table; Cyberpunk RED's range tables are the source of DV values.

## Development

Requires [Bun](https://bun.sh/).

- Run tests: `bun test`
- Build the installable package: `bun run package`

The package command creates generated output in `dist/` and `release/`; these folders are excluded from Git.

