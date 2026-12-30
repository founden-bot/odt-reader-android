# ODT Reader for Android

Opens .odt, .ods, .odp and .odg files (LibreOffice, OpenOffice) and .rtf files (Word, WordPad) on the phone: text, spreadsheets with
charts, slides. Reading is free; one purchase adds saving as PDF, Word and CSV, and printing. No account, no ads, and no document ever leaves the device.

- `app/` the app: Kotlin and Compose; `assets/odf.js` turns a file into a page, and a page into a Word file; `OpenFile.kt` runs it and shows the page in a view that can
  load nothing else, `Shelf.kt` keeps the opened files, `Paper.kt` makes PDFs, `Shop.kt` is the purchase.
- `walk/` an app of its own that uses the release build like a person: `Walk` tries everything, `Pictures` takes the store's screens.
- Every push builds and walks on Android 11, 13 and 16 (`.github/workflows/build.yml`); the files are on the release `build-<number>`.

This repository is written from Slashtype's own source: open an issue rather than a pull request, or write to hello@slashtype.co.
