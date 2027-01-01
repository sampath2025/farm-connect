# Google Play store kit

Everything to paste or upload in Play Console for Indur Fresh Farms. Character limits are Play's.

| File | Where it goes in Play Console |
|---|---|
| `icon-512.png` (512 × 512, 32-bit PNG) | Grow users > Store presence > Main store listing > App icon |
| `feature-graphic.png` (1024 × 500) | Main store listing > Feature graphic |
| `screenshots/1-home.png` … `6-delivery-partner.png` (1080 × 1920) | Main store listing > Phone screenshots, in this order |

The pictures show the app as it went live on 1 January 2027, cropped below the sample-account strip. Redo them when
these screens change. `icon-512.png` is a full square because Play rounds the corners itself.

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

**App category:** Food & Drink. Never Finance or Medical, which can pull the app into the organization-only rules.

**Contact details:** your support email (required, shown publicly). Website: the link above.

## Release notes for 1.0.0 (first release, kept for the record)

```
First release of FarmConnect for Nizamabad: fresh produce and rice from local farms, delivered next morning.
```

## App content (Monitor and improve > Policy and programs > App content)

Open the **Actioned** tab and press **Manage** beside each one. These answers match the app as of 24 December 2026.
Change them whenever the app starts or stops collecting something.

| Declaration | Answer |
|---|---|
| Privacy policy | The link above |
| Ads | No, my app does not contain ads |
| Sign in details | All or some functionality is restricted. See below |
| Content ratings | See below |
| Target audience and content | **18 and over** only. Not designed to appeal to children |
| Data safety | See below |
| Government apps | No |
| Financial features | My app doesn't provide any financial features |
| Health apps | My app does not have any health features |
| Advertising ID | No |

**Why "no financial features" is true:** every order is paid on delivery, by cash or UPI, to the delivery partner.
Indur Fresh Farms takes no payment, holds no money for anyone and offers no credit. Restaurants could pay within
7 days until December 2026. Google Play rejected the app for it, so it was removed
([docs/play-rejections.md](../../docs/play-rejections.md)).

### Sign in details

Choose **All or some functionality in my app is restricted**, then add these four. The accounts are shared
samples: they work from anywhere, never expire, need no code or email, and can't be locked, changed or deleted by
other visitors.

| Name | Username | Password |
|---|---|---|
| Home delivery | `priya@example.com` | `2468` |
| Restaurant | `chef@example.com` | `2468` |
| Farmer | `kisan@example.com` | `2468` |
| Delivery partner | `broker@example.com` | `2468` |

Any other information (the same for each):

```
Open the app, tap Sign in, enter the email and type 2468 in the 4-digit PIN box. Or tap the account's name under "Just looking? Use a sample account". The menu at the top right switches between the four. Sample orders aren't real and aren't delivered. A new account you create starts with an empty shop until a farmer near it lists something, so please review with these accounts.
```

### Content ratings

Press **Start new questionnaire**, category **All other app types**.

- Violence, fear, sexuality, gambling, language, controlled substances, crude humour: **No** to every question
- Can users interact or exchange content? **Yes**. Farmers write listings that buyers read. There is no chat.
- Can users block other users, and report users or content? **Yes** to both
- Is user content moderated? **Yes**. Three reports hide a listing until we check it, and an admin can remove it.
- Does the app share a user's current physical location with others? **No**
- Can users buy digital goods? **No**, only physical produce
- Is it a browser, a search engine, or mainly news or education? **No**

Expected rating: Everyone / 3+, with "Users Interact".

## Data safety

**Data collection and security**

- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes**
- Which account creation methods does your app support? **Username and password**
- Delete account link: https://farm-connect-alpha.vercel.app/delete-account
- Can users ask for some or all of their data to be deleted without deleting the account? **No**

**Data types.** Tick only these. For every one: **Collected**, not shared, not processed ephemerally.

| Data type | Required or optional | Purposes |
|---|---|---|
| Personal info > Name | Required | App functionality, Account management |
| Personal info > Email address | Required | App functionality, Account management |
| Personal info > User IDs | Required | App functionality, Account management |
| Personal info > Address | Optional (given at checkout) | App functionality |
| Personal info > Phone number | Optional (given at checkout) | App functionality |
| Financial info > Purchase history | Optional (only people who order) | App functionality |
| App activity > Other user-generated content | Optional (listings, order notes, reports, messages to us) | App functionality |

An address and a mobile number are optional in Play's sense because someone can use the app without them. An order
needs both.

**Why "not shared":** Vercel and Neon store the data for us as service providers. The delivery partner sees a
buyer's name, address and number because the buyer placed an order to be delivered. Play counts neither as sharing.

**Not collected:** location, contacts, photos, files, card or bank details, health, device IDs, analytics or crash
data. Sign-in records keep the IP address and browser type for security, and nothing works out a location from them.

## Closed testing (before the first public release)

New personal accounts need **at least 12 testers opted in for 14 days in a row** before **Apply for production**
opens. Being on the email list isn't enough: each person opens the link, accepts, and stays in.

1. **Test and release > Testing > Closed testing > Manage track > Testers**: add people to the email list. Aim for 15 or
   more, because the count restarts if it drops below 12.
2. **Feedback URL or email address:** https://farm-connect-alpha.vercel.app/contact
3. Under **How testers join your test**, copy the link and send it to them. They need an Android phone signed in to
   the Google account on the list.
4. Ask them to use the app on several days, and keep a note of what they say and what you changed. **Apply for
   production** asks how you found testers, how they used the app and what you improved.
