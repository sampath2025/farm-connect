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

The listing text lives in plain files, one per Play field, so it can be pasted as is now and sent by a
publishing tool later. CI checks their lengths and wording (`npm run play:check`).

| File | Play Console field | Limit |
|---|---|---|
| `listing/en-US/title.txt` | App name | 30 |
| `listing/en-US/short_description.txt` | Short description | 80 |
| `listing/en-US/full_description.txt` | Full description | 4,000 |
| `whatsnew/whatsnew-en-US` | Release notes for the next release | 500 |

**App category:** Food & Drink. **Tags:** Grocery, Food delivery. Never Finance or Medical, which can pull the app into the organization-only rules.

**Contact details:** your support email (required, shown publicly). A website is optional: use the link above.

## Release notes for 1.0.0 (first release, kept for the record)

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

**News app:** No.

**Financial features:** "My app doesn't provide any financial features." Every order is paid on delivery, by cash
or UPI, to the delivery partner. FarmConnect holds no money for anyone and offers no credit. (Restaurants could
pay within 7 days until Dec 2026; Google Play read that as a financial feature and rejected the app, so it was
removed. See docs/play-rejections.md.)

**Health:** "My app does not have any health features." Fresh produce is groceries, not nutrition or medical advice.

**Government apps:** No. FarmConnect isn't made by or for a government body.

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
