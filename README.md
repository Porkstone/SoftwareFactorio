# Software Factorio

A single player software factory prototype. Build sellable products, decide how to fund growth, and expand from a rented VPS to your first profitable data center.

## Play on Windows

Run **SoftwareFactorio-Setup-0.4.0-x64.exe** from dist. The installer includes the desktop runtime and installs for the current Windows user. Launch **Software Factorio** from the desktop or Start menu. The game works offline and autosaves on the same Windows account.

The prototype installer is unsigned. Windows may show a publisher prompt.

## Play on an M1 MacBook Air

On an Apple Silicon Mac running macOS Ventura 13 or later, double-click **SoftwareFactorio-0.4.0-macOS-arm64.zip** from dist. Drag **Software Factorio.app** into **Applications**, then open it there. The game includes its ARM64 runtime, runs offline, and saves on your Mac.

This prototype is ad-hoc signed. If macOS asks for approval because Apple has not notarized it, try opening the app once, then choose **System Settings → Privacy & Security → Open Anyway**. [Apple’s first-launch instructions](https://support.apple.com/en-us/102445)

On the built-in trackpad, scroll with two fingers to zoom and click to place equipment. Hold a secondary click to dismantle. The clock button at the top pauses play, **M** opens the map, and **⌘Q** quits.

## First five minutes

1. Select **Accept $120 commission** in Operations. The clock is already running. The first bill delivers your commission.
2. Press **3** and left-click a clear tile near the office to place your first VPS terminal. Construction takes two billing cycles. A green socket marks a completed connection. Press **Q** to clear the equipment from your cursor.
3. Start **Status Board**, let the build finish, then deploy v1. Customers pay each billing cycle while you build.
4. Follow the Operations milestone and open **Business** to manage products, sign contracts, hire a developer, buy AI credits, or pitch investors.

A cycle takes 28 seconds at 1×. Switch to 2× or 4× or pause using the controls above the map. Time advances while the game is open. The field manual pauses it, and closing the game saves the remaining time. Incidents give you one cycle to respond before their effects settle.

### Fundraising

Investors value the company before investment at 5–15 times its total operating profit over the last five completed billing cycles. Losses count against the total. One profitable cycle earns 5×, and each additional profitable cycle adds 2.5×. A pitch needs five results and positive total profit. For example, $100 total profit across four profitable cycles and one loss gives a $1,250 pre-money valuation. A $250 investment at that valuation buys 16.7% of the company. Terms stay fixed once offered.

### Construction

Pay the purchase price when placing equipment. Each site reserves its footprint and advances at every billing settlement, even while the team is building software or another facility. Inventory shows the lead time before purchase. Operations lists the cycles left at each site. Operating bills start with the first cycle after completion, and a completed facility needs a network connection to provide service.

| Facility | Purchase price | Build cycles |
| --- | ---: | ---: |
| Network relay | $12 | 1 |
| VPS terminal | $45 | 2 |
| Test lab | $75 | 3 |
| Dev studio | $90 | 4 |
| Colocation rack | $320 | 6 |
| Data center | $1,150 | 9 |

### From manual releases to continuous delivery

In **Business**, choose **Develop v2** on a live product. Its current version keeps earning as the team works. Deploy the finished update to earn a 10% revenue bonus on that product for five cycles. Later updates renew the bonus.

| Experience and equipment | Release mode |
| --- | --- |
| First launch | Manually start and deploy updates. |
| Two deployments and a connected test lab | Select **Auto-deploy** on a product. Start its next update and the lab ships it when ready. |
| Four deployments, a connected test lab and a connected dev studio | Select **Continuous**. Every four cycles the product becomes eligible for another build. The oldest eligible product gets the next free development slot. |

Launches and updates both count toward release skills. Each product has its own release mode. A disconnected facility can resume its automation when reconnected.
Growth, release work, salaries, and incident effects settle once per cycle. The campaign is complete when the first data center fulfills its hosting contract and sustains two profitable cycles. You can keep building in the same yard after that.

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

To build the Apple Silicon ZIP on Linux or macOS, install Python 3, Bash, curl, shasum, Info-ZIP zip/unzip and rcodesign (tested with 0.29.0). Run the following from the repository root. The script verifies the pinned Electron download, signs the app bundle ad hoc, and writes the ZIP into dist. Set `SF_RCODESIGN` to use a specific rcodesign executable.

    ./packaging/build-macos.sh

See [the progression plan](GAME_PROGRESSION.html) for the wider campaign design.
