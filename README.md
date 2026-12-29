# Al-Quran

A calm place to read the Quran in Arabic with English, Italian and Urdu translations, together with hadith by topic, duas and a library of books, articles, audio and video.

**Live site: https://al-quran.it**

[![Quran translations: QuranEnc.com](https://islamhouse-api.github.io/multilingual-quran-hadith-islamic-content-database-api-hub/assets/badges/quranenc.svg)](https://quranenc.com)
[![Hadith: HadeethEnc.com](https://islamhouse-api.github.io/multilingual-quran-hadith-islamic-content-database-api-hub/assets/badges/hadeethenc.svg)](https://hadeethenc.com)
[![Content: IslamHouse.com](https://islamhouse-api.github.io/multilingual-quran-hadith-islamic-content-database-api-hub/assets/badges/islamhouse.svg)](https://islamhouse.com)

## What it does

* All 114 surahs in the Hafs font, with footnotes, saved verses and copying with the source
* A rosette for every surah with one petal per verse, which fills while you read
* The whole Quran to listen to in five voices: three in Arabic, one with English and one with Urdu
* Recorded English translation, played verse after verse
* Hadith by topic in English, Italian and Urdu, with the Arabic text, grade, source and explanation
* Duas from Hisn al-Muslim, 136 chapters in Arabic with Italian translation and notes. In English and Urdu the source has the book as a PDF, so the site links to it
* Library in English, Italian and Urdu, with a player that keeps going from page to page and remembers where you stopped
* Menus in English, Italian and Urdu, light and dark
* Installs on a phone like an app, and keeps every surah you opened for reading without a connection
* No accounts, no ads and no tracking. Saved items stay on the device

## How the texts are treated

Texts are requested from the source, kept on the device for one day, then requested again, so corrections reach the reader. They are shown unchanged, with the translation title, version and source next to them, and no text is stored in this repository. This project is independent. QuranEnc, HadeethEnc and IslamHouse have not reviewed or approved it.

## How it is built

Plain HTML, CSS and JavaScript modules, with no framework and no build service.

| Path | Purpose |
|---|---|
| `js/app.js` | Pages, reading, saving and listening |
| `js/api.js` | Requests and the copy kept on the device |
| `js/duas.js` | Cuts Hisn al-Muslim into chapters |
| `js/nav.js` | The liquid navigation bar |
| `js/player.js` | The player for library recordings |
| `js/text.js` | Interface wording in three languages |
| `tools/build.mjs` | Writes the 114 surah pages, the sitemap and the service worker version |

After any change, run `node tools/build.mjs` and commit the result. To try it on your computer, run `python -m http.server 8000` in this folder.

## License

| Part | License |
|---|---|
| The code of this site | [MIT](LICENSE) |
| Quran translations, hadith, duas, books, articles, audio and video | They belong to their publishers and are free under the rules in [CONTENT.md](CONTENT.md) |
| Fonts | Their own licenses, in [fonts/licenses](fonts/licenses) |

## Credits

Quran text and translations: [QuranEnc.com](https://quranenc.com). Hafs font: King Fahd Glorious Quran Printing Complex. Hadith: [HadeethEnc.com](https://hadeethenc.com). Library: [IslamHouse.com](https://islamhouse.com). Interface fonts: Literata, Albert Sans and Noto Nastaliq Urdu, under the SIL Open Font License.

Built by Touseef Ahmed, [www.touseefahmed.com](https://www.touseefahmed.com)
