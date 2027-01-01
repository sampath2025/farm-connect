# Play Console steps for Indur Fresh Farms

As of 1 January 2027. Closed testing is already approved and nothing is waiting for review. These steps correct
the answers and store text that no longer match the app, so the next review reads the same app it opens.

Do them in this order. Save each page. Nothing reaches Google until step 7.

The site and the app already say Indur Fresh Farms and show the new logo. Steps 5 to 7 bring the store page and the
Android file in line, so Google sees one name and one icon everywhere.

## 1. Data safety

**Monitor and improve > Policy and programs > App content > Actioned > Data safety > Manage**

It says today that the app collects nothing and doesn't encrypt data. Neither is true.

1. Does your app collect or share any of the required user data types? **Yes**
2. Is all of the user data collected by your app encrypted in transit? **Yes**
3. Which account creation methods does your app support? **Username and password**
4. Delete account link: `https://farm-connect-alpha.vercel.app/delete-account`
5. Can users ask for some data to be deleted without deleting the account? **No**
6. Tick only these seven data types:
   - Personal info: **Name**, **Email address**, **User IDs**, **Address**, **Phone number**
   - Financial info: **Purchase history**
   - App activity: **Other user-generated content**
7. For each one: **Collected** yes, **Shared** no, **Processed ephemerally** no. Then:

| Data type | Required or optional | Why it's collected |
|---|---|---|
| Name | Required | App functionality, Account management |
| Email address | Required | App functionality, Account management |
| User IDs | Required | App functionality, Account management |
| Address | Optional | App functionality |
| Phone number | Optional | App functionality |
| Purchase history | Optional | App functionality |
| Other user-generated content | Optional | App functionality |

## 2. Sign in details

**App content > Actioned > Sign in details > Manage**

It says today that everything works without signing in. Choose **All or some functionality in my app is restricted**
and add four sets:

| Name | Username | Password |
|---|---|---|
| Home delivery | `priya@example.com` | `2468` |
| Restaurant | `chef@example.com` | `2468` |
| Farmer | `kisan@example.com` | `2468` |
| Delivery partner | `broker@example.com` | `2468` |

Any other information, the same for each:

```
Open the app, tap Sign in, enter the email and type 2468 in the 4-digit PIN box. Or tap the account's name under "Just looking? Use a sample account". The menu at the top right switches between the four. Sample orders aren't real and aren't delivered. A new account you create starts with an empty shop until a farmer near it lists something, so please review with these accounts.
```

## 3. Target audience

**App content > Actioned > Target audience and content > Manage**

Untick 13-15 and 16-17. Keep **18 and over** only. The app asks people to confirm they're 18 when they sign up.

## 4. Content ratings

**App content > Actioned > Content ratings > Start new questionnaire**, category **All other app types**

- Violence, fear, sexuality, gambling, language, drugs, crude humour: **No** to all
- Can users interact or exchange content? **Yes** (farmers write listings that buyers read)
- Can users block others, and report users or content? **Yes** to both
- Is user content moderated? **Yes**
- Does it share a user's current physical location with others? **No**
- Can users buy digital goods? **No**
- Is it a browser, a search engine, or mainly news or education? **No**

## 5. Main store listing

**Grow users > Store presence > Main store listing**

The live text still offers "Pay later, settled within 7 days", which the app no longer does.

- App name: `Indur Fresh Farms: Nizamabad`
- App icon: `icon-512.png`, the orange sun with green grains
- Short description: paste `short-description.txt`
- Full description: paste `full-description.txt`
- Feature graphic: `feature-graphic.png`
- Phone screenshots: delete the old six, then add `1-home.png` to `6-delivery-partner.png` in order

Category (Food & Drink), contact email and website are already right.

**Leave as they are:** Financial features (none), Health (none), Government (no), Ads (no), Advertising ID (no),
Privacy policy.

## 6. The new Android build

The app's icon and the name under it are part of the Android file, so it needs a new one. The app's package name, its web
address and the testers' join link stay the same.

1. On GitHub, open the repository's **Actions** tab > **Android app**. If no run is newer than the day the name
   went live, 1 January 2027, press **Run workflow** on branch `main` and wait about 5 minutes.
2. Open the newest run and download **farmconnect-android-N**. Unzip it. The file for Play is `app-release-bundle.aab`.
3. **Test and release > Testing > Closed testing > Manage track > Create new release**
4. Upload `app-release-bundle.aab`, paste `release-notes.txt` as the release notes, then **Next** and **Save**.

## 7. Send it

**Publishing overview > Send changes for review.** Check that the list shows the store listing, the new release and the
four App content changes first.

## 8. Get 12 testers in

**Test and release > Testing > Closed testing > Manage track > Testers**

Five people are on the list and none has joined. A personal account needs at least 12 joined for 14 days in a row
before **Apply for production** opens.

1. Add people until the list has 15 or more. Each needs an Android phone and the Google account on the list.
2. Feedback URL: `https://farm-connect-alpha.vercel.app/contact`
3. Copy the link under **How testers join your test** and send it to them. Each person opens it and accepts.
4. Ask them to use the app on several days, and note what they say and what you change. Google asks about both.

## What could still get it rejected, and the rule it comes from

Google decides the review, so nothing here is a promise.

| Risk | What settles it | Google's page |
|---|---|---|
| Data safety doesn't match the app | Step 1 | https://support.google.com/googleplay/android-developer/answer/10787469 |
| The reviewer can't sign in | Step 2 | https://support.google.com/googleplay/android-developer/answer/15748846 |
| Store page promises things the app doesn't do | Step 5 | https://support.google.com/googleplay/android-developer/answer/9898842 |
| Organization-only rule, which caused the first rejection on 23 December | Pay later is gone from the app. Step 5 takes it off the store page | https://support.google.com/googleplay/android-developer/answer/10788890 |
| Reports about listings that nobody answers | Your own account made the admin, so reports reach you | https://support.google.com/googleplay/android-developer/answer/9876937 |
| A new account finds an empty shop | The note in step 2, and real farmers listing before the public release | https://support.google.com/googleplay/android-developer/answer/9898783 |
| The name reads like someone else's. "Indhur" is a registered brand in India for fresh fruit and vegetables | A trademark lawyer's check of Indur Fresh Farms. Nothing in Play Console settles it | https://support.google.com/googleplay/android-developer/answer/9888374 |
| Too few testers, or testers who don't use it | Step 8 | https://support.google.com/googleplay/android-developer/answer/14151465 |
