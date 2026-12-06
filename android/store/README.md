# Google Play store kit

Everything to paste or upload in Play Console for FarmConnect. Character limits are Play's.

| File | Where it goes in Play Console |
|---|---|
| `icon-512.png` (512 × 512, 32-bit PNG) | Grow users > Store presence > Main store listing > App icon |
| `feature-graphic.png` (1024 × 500) | Main store listing > Feature graphic |
| `screenshots/1-home.png` … `6-delivery-partner.png` (1080 × 1920) | Main store listing > Phone screenshots, in this order |

Links to use:

- Privacy policy: https://farm-connect-alpha.vercel.app/privacy
- Account deletion: https://farm-connect-alpha.vercel.app/delete-account
- Website: https://farm-connect-alpha.vercel.app

## Store listing

**App name** (30 max): `FarmConnect: Nizamabad Farms`

**Short description** (80 max):

```
Fresh vegetables, fruit and rice from Nizamabad farmers, delivered next morning.
```

**Full description** (4,000 max):

```
FarmConnect links the farmers of Nizamabad district directly with homes and restaurants. Order by 10 PM and your produce is harvested, packed and delivered the next morning, at the farmer's own price plus one clear 15% margin.

FOR HOMES
• Fresh vegetables, fruit and herbs from farms in Ankapur, Armoor and Bodhan
• Sona Masoori, Telangana Sona and HMT Sona rice in 10 and 25 kg bags, with the price per kilo shown
• Ready-made weekly vegetable box in one tap
• Morning or evening delivery slots across Nizamabad Town and Bodhan
• Follow every order from placed to delivered, with a delivery code for safe hand-over
• Pay cash on delivery

FOR RESTAURANTS AND TIFFIN CENTRES
• Order in bulk for the next morning's route
• Kitchen staples box and "order again" from any past order
• Pay later, settled within 7 days

FOR FARMERS
• List your harvest from your phone at your own price
• See tomorrow's harvest list of exactly what to pick
• Get paid the day after delivery

FOR DELIVERY PARTNERS
• One board for pickups and drops on today's run
• Confirm, dispatch and mark orders delivered with the buyer's code

No middlemen, no market yard run, and every rupee of margin shown on the bill.

Try it straight away: the sign-in page has demo accounts for every role.
```

**App category:** Food & Drink. **Tags:** Grocery, Food delivery.

**Contact details:** your support email (required, shown publicly). A website is optional: use the link above.

## Release notes for 1.0.0

```
First release of FarmConnect for Nizamabad: fresh produce and rice from local farms, delivered next morning.
```

## App content (Policy > App content)

**Privacy policy:** the link above.

**App access:** "All or some functionality is restricted." Add one set of instructions:

- Name: `Demo accounts`
- Instructions: `No login details are needed. On the sign-in page, tap Farmer, Restaurant, Home delivery or Delivery partner under "Try a demo account" to enter that role. Tap another role at the top of the screen to switch.`

**Ads:** No, the app doesn't contain ads.

**Content rating:** fill the IARC questionnaire with:

- Category: **All other app types**
- Violence, fear, sexuality, language, controlled substances, crude humour: **No** to every question
- Gambling or simulated gambling: **No**
- Does the app allow users to interact or exchange content? **Yes** (farmers' listings are shown to buyers). Users can't chat with each other.
- Does the app share the user's current physical location with other users? **No**
- Does the app allow users to buy digital goods? **No** (physical produce only)
- Is the app a web browser or search engine? **No**

Expected rating: Everyone / 3+ (IARC may add "Users Interact").

**Target audience and content:** 18 and over only. The app isn't designed to appeal to children.

**News app:** No. **Health app:** No. **Government app:** No.

**Financial features:** "My app doesn't provide any financial features." Restaurants' pay later is a 7-day invoice from the seller, with no interest or loan.

## Data safety

**Overview**

- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes**
- Which ways can users request that their data is deleted? **In the app** (Your account > Delete my account) and **on the web** at the account deletion link above.

**Data collected** (none of it is shared with third parties; Vercel and Neon store it as service providers, which Play doesn't count as sharing):

| Data type | Required or optional | Purposes |
|---|---|---|
| Personal info > Name | Required | App functionality, Account management |
| Personal info > Email address | Required | App functionality, Account management |
| Personal info > Phone number | Optional | App functionality |
| Personal info > Address | Required to order | App functionality |
| Financial info > Purchase history | Required to order | App functionality |
| App activity > Other user-generated content (farm listings) | Farmers only | App functionality |

For every row: **Collected**, not shared, not processed ephemerally.

Not collected: location (GPS), contacts, photos, files, payment card or bank details, health, messages, device IDs, analytics or crash data. The sign-in cookie records the IP address and browser type for security only.
