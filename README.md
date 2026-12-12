# Software Factorio

A single-player software factory game. Build sellable products, decide how to fund growth, and expand from a rented VPS through regional cloud hosting to a solar-powered data center in orbit.

## Play on Windows

Download and run the [Windows x64 installer](https://github.com/Porkstone/SoftwareFactorio/releases/download/v0.24.0/SoftwareFactorio-Setup-0.24.0-x64.exe). The installer includes the desktop runtime and installs for the current Windows user. Launch **Software Factorio** from the desktop or Start menu. The game works offline and autosaves on the same Windows account.

The Windows installer is unsigned. Windows may show a publisher prompt.

## Play on an M1 MacBook Air

On an Apple Silicon Mac running macOS Ventura 13 or later, download and open the [Apple Silicon ZIP](https://github.com/Porkstone/SoftwareFactorio/releases/download/v0.24.0/SoftwareFactorio-0.24.0-macOS-arm64.zip). Drag **Software Factorio.app** into **Applications**, then open it there. The game includes its ARM64 runtime, runs offline, and saves on your Mac.

This prototype is ad-hoc signed. If macOS asks for approval because Apple has not notarized it, try opening the app once, then choose **System Settings → Privacy & Security → Open Anyway**. [Apple’s first-launch instructions](https://support.apple.com/en-us/102445)

On the built-in trackpad, scroll with two fingers to zoom and click to place equipment. Hold a secondary click to dismantle. The clock button at the top pauses play, **M** opens the map, and **⌘Q** quits.

## First five minutes

1. Name your company to start the clock. You can type a name or edit one of the suggestions. Select **Accept $120 commission** above the starter office. The first bill delivers your commission.
2. Press **3** and left-click a clear tile near the office to place your first VPS terminal. Construction takes two billing cycles. A green socket marks a completed connection. Press **Q** to clear the equipment from your cursor.
3. Click the office to build **Status Board**. When it finishes, choose **Select host for v1** and click your connected VPS to deploy. Customers pay each billing cycle while you build.
4. Walk within **1.5 tiles of the building you want to use**, measured from its nearest edge. Click a host to manage deployments, pricing or contracts. Click the office for staffing, AI credits, investment and acquisitions. Test labs manage release automation, and data centers manage power, regional fleets and orbital missions. Click empty ground or press Esc to close the facility controls.

A cycle takes 28 seconds at 1×. Switch to 2× or 4× or pause using the controls above the map. Time advances while the game is open. The field manual pauses it, and closing the game saves the remaining time. When an incident appears, walk your avatar within 1.5 tiles of any side of the starter office. Open **Office → Incident** to pay for mitigation or choose **Ride it out**. The yard alert identifies the incident while you are away. If you miss the next settlement, the disruption takes effect automatically. Mitigation fees start scaling above $100,000 in company value. The game uses the higher of your last funding round’s market cap and your current five-cycle valuation when the incident is reported. A company worth $1 million pays 10× the base fee. The quoted amount stays fixed for that incident and appears in Accounts after settlement.

The background music begins on your first click or keypress. Open **Help → Sound** to adjust **Music** and **Sound effects** separately. Set either slider to zero to mute it. Your settings carry over when you reopen the game or start a new company.

AI credits cost $30 for a pack of three. Each cycle your team works first. AI spends one credit per extra unit of development or research, up to three per cycle. The active job shows the expected spend, and the Team desk shows your remaining balance and the last cycle’s usage.

### Exploring the map

Press **Tab** to see the 160 × 112 world. The original yard and its buildings keep their coordinates. Follow the southern road through the terraced quarry at **Slate Works**, scout **Switchyard** across the eastern grasslands, or cross the estuary to the docks at **Tidewater Port**. **North Pines** and **Alder Reservoir** are marked on the map. Shift-click a destination to plant a waypoint. The field display shows its compass bearing and distance from your avatar.

Once your company is worth **more than $100 million**, visit **Office → Upgrades** to buy a sports car for **$250,000**. Your five-cycle valuation or last funding round can qualify you. Use **WASD** to drive at 2.5× walking speed and **V** to switch between driving and walking. The car follows the same routes as your avatar, including bridges.

The first three businesses open near the office. After that, every fourth opening favors one of the three outlying districts in rotation. Prospects there buy 8–12 seats on a successful pitch. Place **network relays** on bridges to extend service across either river.

### Run fiber to the neighborhood

Once your starter commission pays, visit any open storefront and choose **Take fiber order**. You can sign while the first VPS is under construction. Select a relay with **1**. Its ghost shows the connection back to the office and the two-tile area it can serve. One relay can serve several shops. Extend the network in four-tile hops for more distant customers.

After subscriptions and hosting contracts are served, each available VPS or rack compute sends one packet for **$3**. Linked shops share capacity and pay automatically each cycle. Cyan lines carry paid traffic, and the storefront label shows its last delivery against its order. A disconnected shop resumes when you restore its route. Accounts lists each delivery. Earn **First Fiber Delivery** for your first paid packet and **Neighborhood Network** for filling three storefront orders in one cycle.

### Advertising and the local economy

Walk beside a **Prospect**, click its storefront, choose a live product and select **Give sales pitch**. An in-person visit is free. Match the business’s preferred product for better odds. After a rejection, the business will take another pitch three cycles later.

You can also spend $18 to advertise a live product within ten tiles. Ads generate interested leads at the next settlement. Until you hire a sales executive, each lead waits for you to visit and pitch the advertised product. A sales executive follows up outstanding leads at the next billing cycle. Converted businesses buy recurring seats that use the same hosting capacity and pricing as other subscriptions.

Hire up to two executives of each kind at the **Team** desk. Watch for **SALES** in blue carrying a briefcase and **ADS** in coral carrying flyers. They appear while walking between the office and open storefronts, then disappear indoors for meetings. Sales prioritizes interested leads and advertising prioritizes active campaign prospects. Hover over an executive to see their destination. Each advertising executive costs $12 per cycle and adds 12 percentage points to the response chance. Each sales executive costs $16 per cycle and adds 15 points to the chance of closing an interested lead. A matching product starts at 72% response, versus 36% for other products. The base close chance is 62%.

Every 20–32 cycles a macroeconomic downturn can close 10–25% of active product customers, rounded to whole customers. A closed business stops buying seats. New prospects open over time, and organic customers gradually replace lost subscriptions. The office’s **Market** desk records campaign results and the latest downturn.

To playtest a fresh company, click the gold **↻ Start again** button at the top left, beside the game title, then confirm with **Start new game**. **Keep playing** preserves your save.

### Fundraising

Investors value the company before investment at 5–15 times its total operating profit over the last five completed billing cycles. Losses count against the total. One profitable cycle earns 5×, and each additional profitable cycle adds 2.5×. A pitch needs five results and positive total profit. For example, $100 total profit across four profitable cycles and one loss gives a $1,250 pre-money valuation. A $250 investment at that valuation buys 16.7% of the company. Terms stay fixed once offered.

Visit **Office → Upgrades** to renovate. The presentation studio costs $180 and takes two cycles, the executive suite costs $650 and takes four, and the landmark headquarters costs $2,400 and takes seven. Upgrades are sequential and the office stays open during work. Each completed tier adds 1, 2 or 3 points respectively to the profit multiple on future pitches, capped at 15×. It also attracts a growth syndicate offering 25%, 50% or 75% more capital than the expansion fund at the same share price. Existing offers retain their quoted terms.

### Construction

**Unlocking the colocation rack.** Press **4** while the rack is locked to see your live checklist. At stage 3, open a connected VPS, choose **Network**, and sign the **Reliability contract**. Signing needs 24 online compute. Supply at least 90% of the contract for two consecutive cycles. Build a second distinct product at the office and deploy it to a connected host. After the contract is fulfilled, any settlement with paying customers on two products and positive profit unlocks **Owned servers**. The settlement that finishes the contract can also unlock the rack. Each rack costs $320 to place and takes six cycles to build.

Pay the purchase price when placing equipment. Each site reserves its footprint and advances at every billing settlement, even while the team is building software or another facility. The build palette (E) shows the lead time before purchase. Click a construction site to see its remaining build time. Operating bills start with the first cycle after completion, and a completed facility needs a network connection to provide service.

| Facility | Purchase price | Build cycles |
| --- | ---: | ---: |
| Network relay | $12 | 1 |
| VPS terminal | $45 | 2 |
| Test lab | $75 | 3 |
| Dev studio | $90 | 4 |
| Colocation rack | $320 | 6 |
| Data center | $1,150 | 9 |

### Electricity and reputation

The utility grid powers the oldest data center in your yard. For each additional data center, finish one power station within reach of the office network. Stations can serve any region. If supply falls, the oldest connected expansion sites get power first. A flashing yellow lightning bolt marks each data center waiting for power on the field and world map. The bolt stays steady with reduced motion enabled. An unpowered site still pays upkeep and provides zero compute or regional service. This rule also applies when loading an existing yard.

| Power station | Build price | Upkeep per cycle | Reputation cost while online |
| --- | ---: | ---: | ---: |
| Coal | $600 | $85 | 15 |
| Gas | $950 | $45 | 8 |
| Nuclear | $1,800 | $22 | 3 |
| Solar | $5,200 | $10 | 0 |

Two daylight billing cycles are followed by one night. Coal, gas and nuclear each supply one expansion center around the clock. Each solar station powers one expansion by day and can charge one connected **energy storage** unit per daylight cycle. At night each expansion relying on solar uses one charged unit. Press **B** to build storage for $1,500 with $8 upkeep per cycle. The Power panel shows the current phase and charge. The utility continues to supply the first data center overnight.

Reputation starts at 100. Each online station’s penalty reduces subscription demand and regional usage demand by that many percentage points. Removing or disconnecting a station removes its penalty and its power supply. Existing contract terms stay fixed. Click a power station or the Power tab at a data center to inspect supply and reputation.

### From manual releases to continuous delivery

At the office or a connected dev studio, choose the next build for a live product. Its current version keeps earning as the team works. Deploy the finished update to earn a 10% revenue bonus on that product for five cycles. Later updates renew the bonus.

| Experience and equipment | Release mode |
| --- | --- |
| First launch | Manually start and deploy updates. |
| Two deployments and a connected test lab | Click the lab and select **Auto-deploy** on a product. Start its next update and the lab ships it when ready. |
| Four deployments, a connected test lab and a connected dev studio | Select **Continuous**. Every four cycles the product becomes eligible for another build. The oldest eligible product gets the next free development slot. |

Launches and updates both count toward release skills. Each product has its own release mode. A disconnected facility can resume its automation when reconnected.
Growth, release work, salaries, and incident effects settle once per cycle. A profitable data center with a fulfilled hosting contract opens Regional Cloud. A save that already finished the original five-stage prototype resumes there.

### Regional cloud, hyperscale and orbit

- **Regional cloud.** Use the world map to find the West (x0–34), Central (x35–50) and East (x51 onward) regions. Place a data center by its top-left tile in a new region and connect it with relays. Serve usage customers from two regions for one cycle, sign a premium reservation, enable standby routing and pass a failover drill. The primary region sits out the drill. Products and the original tenant have first claim on capacity.
- **Hyperscaler.** Keep three regions serving usage customers while meeting the premium reservation and earning a profit for three consecutive cycles. Fleet orders scale both regional demand and operating costs tenfold after construction. Larger orders unlock the scale needed for public markets.
- **Space data centers.** Research power storage, cooling, communications and recovery using the development slot. Pass the ground test and fabricate a module. Place a **Launch pad** with **P** or the build palette and connect it to the office network. The reusable 3×3 pad costs $12,000 and takes 14 billing cycles to finish. Book either payload from the pad or a connected data center’s **Orbit** console. If all pads go offline, the countdown pauses and resumes once a pad is ready. When a flight reaches orbit, a short skippable cutscene shows liftoff and the module deploying its solar arrays. Battery payloads support eclipse operations. Survey payloads earn more in sunlight. After the first internal job, sign the imagery contract. Earth backup can cover a downlink failure. Each module contributes to a replacement fund that pays for periodic shipments.
- **Campaign victory.** Earn positive orbital profit after operating costs and replacement savings for three consecutive cycles, including a paid orbital contract in that run. The terrestrial business can finance expansion but cannot satisfy the orbital profit target. Keep playing to expand either fleet after victory.

**Humanoid manufacturing.** Reach a $100 million valuation through five-cycle operating profit or a completed funding round to permanently unlock the humanoid robot factory. Press **H** or select it in **Build**. Each 4×3 factory costs $5 million and takes 27 billing cycles to build. Once connected, it automatically ships one robot per cycle for $150,000. A completed factory costs $50,000 per cycle to maintain, including while disconnected. Visit the factory to check its lifetime shipments.

**AI research.** Finish your first humanoid robot factory to permanently unlock the AI research center. Press **T** or select it at the factory. Construction costs $8 million, occupies 3×3 tiles and takes 28 billing cycles. Walk up to a completed, connected center to hire up to four researchers at $12,500 each per cycle. Each online researcher contributes one point per cycle to a shared program. The milestones are a reasoning prototype at 30 points, general intelligence at 75, and superintelligence at 120. Completing the program ends the research contracts and doubles robot shipments starting the following cycle. Each completed center costs $25,000 per cycle to maintain. Disconnected centers retain their staff on payroll, and you can visit them to release researchers.

**Mergers and acquisitions.** A funding round that values your company at $100 million or more opens the Finance desk’s deal room at the office. Press **Tab** to find **Harbor Backup** at Tidewater Port and **Kiln Build Systems** at Switchyard. Click a company label to inspect the site, or Shift-click it to pin a waypoint. Each marker shows the current deal status. The Finance desk also has a **Locate on map** button for each company. Buy a target with cash to retain your stake or issue shares in a stock merger to preserve cash. One integration can run at a time. Once it finishes, the subsidiary contributes revenue and expenses each cycle. Kiln Build Systems also adds engineering capacity. Deals remain available after an IPO.

**Optional IPO.** Close at least three private rounds, record three consecutive profitable cycles, and close a round at a post-money market cap strictly above $1 billion. At hyperscale, doubling the latest round’s valuation opens another pitch within the same stage. Listing costs $1 million and adds $100,000 in reporting costs per cycle. Sell 10% or 20% public equity. Founders without a majority need five profitable cycles for shareholder approval.

## Controls

| Control | Action |
| --- | --- |
| W A S D | Walk in the main view or pan the world map |
| Mouse wheel | Zoom the main view or world map |
| E | Open or close the build palette |
| Tab or M | Toggle the world map |
| Pause | Start or pause the billing clock |
| Left click, on the world map | Inspect that location in the main view |
| Left drag, on the world map | Pan without moving the player |
| 1–9, 0 | Select equipment from the quickbar |
| Left click, in the main view | Place equipment, deploy a carried release, or open facility controls |
| Hold right click | Dismantle nearby equipment |
| R / Shift+R | Rotate clockwise / counterclockwise |
| Q | Clear a carried release or tool, or pick equipment under the cursor |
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
