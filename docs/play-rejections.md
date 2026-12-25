# Google Play rejections: how to fix and resubmit

Indur Fresh Farms (FarmConnect until December 2026) is published from a **personal** Play developer account (SamBhu Labs). Personal accounts can't
publish apps that offer financial, health, government or VPN features. Most rejections so far come back to
that, so this guide starts there.

## The pipeline at a glance

| Stage | What runs | Where |
|---|---|---|
| Every pull request | `npm run play:check` fails on finance, health, government or VPN wording in pages, components and the store listing, and on listing text over Play's limits | `.github/workflows/ci.yml`, `scripts/play-policy-check.mjs` |
| Store kit | Listing text as plain files, graphics, and every Play Console answer in one place | `android/store/` (start at `android/store/README.md`) |
| Build | **Actions > Android app > Run workflow** builds the signed `.aab` | `.github/workflows/android.yml` |
| Upload | Once turned on, the same run uploads the `.aab` to Play's internal or closed track as a **draft** | `publish` job in `android.yml` |
| Review | Declarations, rollout and "Send for review" stay in Play Console, done by the account owner | Play Console |
| Rejection | Follow the steps below and add a line to the log | this file |

## When Google rejects an update

1. **Read the mail and Play Console's issue page.** Note the policy name, the area (Developer account, Store
   listing, App content, the app itself) and the date. Add a row to the log at the bottom.
2. **Find the cause in this table.** If it isn't here, read the policy page linked in the mail.

   | Policy in the mail | Usual cause in this app | Fix |
   |---|---|---|
   | Play Console Requirements (organization account needed) | A financial, health or government answer in **App content**, a Finance or Medical category, or app text that reads as credit, loans, payments held for people, or medical claims | Correct the answers from `android/store/README.md`, set the category to Food & Drink, and take the feature or wording out of the app |
   | User Data / Data safety | The form doesn't match what the app collects. Until it is corrected, it says that the app collects nothing | Redo it from the Data safety table in `android/store/README.md` |
   | Metadata / store listing | Listing text or images promise something the app doesn't do, or keyword stuffing | Edit `android/store/listing/en-US/*` and the images, then re-upload |
   | Broken functionality / app access | The reviewer couldn't get in | Check the four sample accounts in **App content > Sign in details** still sign in on the live site with PIN 2468 |
   | User-generated content | No way to report a listing or block a farm, or no terms agreed before someone lists | All three are in the app since Dec 2026: check they still work |
   | Account deletion | The deletion link doesn't work | Open https://farm-connect-alpha.vercel.app/delete-account and fix it |

3. **Fix the app first if the app is the cause.** Make the change in a pull request. `npm run play:check` must
   pass. Merging deploys the live site, and since the Android app is a Trusted Web Activity, the app changes
   with it: no new build is needed for text or features.
4. **Update the store kit.** Listing text, images and answers in `android/store/` must match the app.
5. **Correct Play Console.** Only the account owner does this, because each App content form is a declaration:
   - **Policy and programs > App content:** fix each answer the table points to.
   - **Grow users > Store presence > Main store listing:** paste the listing files, replace changed images, save.
   - **Store settings:** category Food & Drink.
6. **Resend.** **Publishing overview > Send changes for review.** A new build is only needed if the shell
   changed (name, icon, colours, version).
7. **Appeal only if every answer was already right.** Use **Submit an appeal** in the mail. Replies can take
   7 days or more. Template:

   > Indur Fresh Farms is a marketplace for fresh produce from farmers in Nizamabad, Telangana. It offers no
   > financial, health, government or VPN services. Buyers pay the delivery partner on delivery, by cash or UPI,
   > and the app holds no money and offers no credit. Our App content declarations show no financial or health
   > features and the category is Food & Drink. Please review this decision again.

8. **Log the outcome** below when Google replies.

## Automatic upload (off until set up)

The `publish` job in `.github/workflows/android.yml` uploads each manual build to Play as a draft release.
To turn it on, the account owner:

1. In Google Cloud Console, picks or creates a project, turns on the **Google Play Android Developer API**, and
   creates a **service account** with a JSON key.
2. In Play Console, **Users and permissions > Invite new users**, adds the service account's email with
   access to this app only, and the release permissions (no financial or admin permissions).
3. In the repository's **Settings > Secrets and variables > Actions**, adds the secret
   `PLAY_SERVICE_ACCOUNT_JSON` (the whole JSON key) and the variable `PLAY_UPLOAD_ENABLED` = `true`.

After that, **Run workflow** on Android app, pick `internal` or `alpha` (closed testing), and the draft appears
in Play Console ready to review and roll out. Google requires the first bundle to be uploaded by hand, which
is already done for this app.

## Log

| Date | Policy | Cause | Fix | Resubmitted | Result |
|---|---|---|---|---|---|
| 2026-12-23 | Play Console Requirements (organization account) | The app offered restaurants a 7-day "pay later" with a credit limit, shown on the home page and in the store banner, and possibly a financial answer in App content | Pay later removed for new orders; wording, banner and home screenshot redone; answers set to no financial, health or government features | 2026-12-23 | Approved the same day, for closed testing |
