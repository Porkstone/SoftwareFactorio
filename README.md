# Software Factorio

A single player software factory prototype. Build sellable products, decide how to fund growth, and expand from a rented VPS to your first profitable data center.

## Play on Windows

Run **SoftwareFactorio-Setup-0.1.0-x64.exe** from dist. The installer includes the desktop runtime and installs for the current Windows user. Launch **Software Factorio** from the desktop or Start menu. The game works offline and autosaves on the same Windows account.

The prototype installer is unsigned. Windows may show a publisher prompt.

### First five minutes

1. Select **Accept $120 commission** in Operations, then **Work a cycle**.
2. Press **3** and left-click a clear tile near the office to place your first VPS terminal. A green socket indicates that it is connected. Press **Q** to clear the equipment from your cursor.
3. Start **Status Board**, close the development cycles, then deploy it. Close two more billing cycles to see a renewal.
4. Follow the Operations milestone and open **Business** to manage products, sign contracts, hire a developer, buy AI credits, or pitch investors.

You can settle cycles manually or start the automatic billing clock. Growth, release work, salaries, and incident effects settle once per cycle. The campaign is complete when the first data center fulfills its hosting contract and sustains two profitable cycles. You can keep building in the same yard after that.

## Controls

| Control | Action |
| --- | --- |
| W A S D | Walk in the main view or pan the world map |
| Mouse wheel | Zoom the main view or world map |
| E | Toggle inventory |
| Tab or M | Toggle the world map |
| Pause | Start or pause the billing clock |
| Left click, on the world map | Inspect that location in the main view |
| Left drag, on the world map | Pan without moving the player |
| 1–6 | Select equipment from the quickbar |
| Left click, in the main view | Place selected equipment or inspect a building |
| Hold right click | Dismantle nearby equipment |
| R / Shift+R | Rotate clockwise / counterclockwise |
| Q | Clear selected equipment, or pick equipment under the cursor |
| Alt | Toggle building labels |
| F9 | Return the camera to the player and reset zoom |
| Esc | Close the current view, clear the selection, or open the save and controls menu |

The construction controls follow the corresponding defaults in the [Factorio controls reference](https://wiki.factorio.com/Controls).

## Build the installer

On Linux, install NSIS and ensure Bash, curl, unzip, and sha256sum are available, then run:

    ./packaging/build-windows.sh

The script downloads and verifies the pinned Windows x64 runtime from Electron, then creates the installer in dist. The application follows [Electron's app packaging layout](https://www.electronjs.org/docs/latest/tutorial/application-distribution/). The source can also be opened directly by loading prototype/index.html in a modern desktop browser.

See [the progression plan](GAME_PROGRESSION.html) for the wider campaign design.
