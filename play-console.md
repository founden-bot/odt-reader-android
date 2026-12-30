# ODT Reader on Google Play: every answer the Console asks for

- **Package** `co.slashtype.opendocument`. App, free, with one in-app product. Default language en-US.
- **Category** Productivity. **Email** hello@slashtype.co. **Website** https://slashtype.co/open-odt-file. No phone number.
- **Privacy policy** https://slashtype.co/legal/privacy.
- **Countries** all. **Ads** none. **App access** no account and no sign-in anywhere. Saving as PDF, Word and CSV
  and printing are sold (`full`), so for the reviewers: an access code that opens them without paying, on any device, offline, as often as they
  like and without an end. The code goes to the holder of the Play account in a message, never into this file, which is public.
  Steps to give Google with it: 1. Open the app. 2. Tap the headline "Open your ODT and RTF files here" five times. 3. Type the code, tap OK:
  it says "Everything is open on this device." Tap OK. 4. Get the example files `samples/` of this package onto the device (each has an address
  below), open them with "Open Files…". 5. The three dots at the top right of an open document hold saving as PDF, as Word, as CSV and printing.
  Once documents are in the list, the headline to tap is "ODT Reader" at the top of it.
  Example files: https://github.com/founden-bot/odt-reader-android/raw/play/samples/sample.odt, and the same with .ods, .odp, .rtf.
- **Target age** 18 and over. Not aimed at children.
- **Content rating** category Utility, Productivity, Communication or Other. No to every question (no user interaction, no sharing of
  location, no purchases of physical goods; digital purchase: yes, through Google Play).
- **News app** no. **Government app** no. **Financial features** none. **Health** none. **Advertising ID** not used.
- **Permissions** only INTERNET, ACCESS_NETWORK_STATE and com.android.vending.BILLING, all three for Google Play's own billing library. No file or media permission:
  a file comes from another app's "Open with" or Share, or from Android's own file window.

## In-app product (one-time, not a subscription)

`full`, bought once, never consumed. Price US$4.99. Other countries: `prices.json`, in US dollars by each country's price level: convert with
Play's own rate and round to what looks natural there. Title and description per language: `product` in `listing.json`. The app reads this id;
it must be active before the first release is reviewed.

## Data safety

- Collects data: **no**. Shares data: **no**. The opened documents stay in the app's own folder on the device, left out of backups, until the
  person deletes them. The app has no server, no account, no analytics and no crash reporter. (Google Play's own handling of the purchase is
  not declared here, as Google's guidance says.)

## Store page

- Texts: `listing.json`, one entry a store language. Pictures: `pictures/<language>/1.png ... ` in that order, `pictures` in each entry says
  which folder; `icon.png` (512), `feature.png` (1024x500) for every language.
- Tablets: the phone pictures may stand for them.
