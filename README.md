# سكينة | Sakinah

Installable Arabic Quran player for small landscape car displays and phones. Open https://baselghanem.github.io/Quran/ in Chrome and choose **تثبيت التطبيق**. Choose “حفظ السورة” while online to store its full audio and timing on that device. A saved surah plays offline; other surahs stream online. Saved files can be removed individually, and may be evicted by the browser if space is low. Reading and setup are meant for when the vehicle is stopped.

- Recitation: [Nasser Alqatami, Hafs murattal (MP3Quran)](https://www.mp3quran.net/ar/qtm), full audio streamed directly from its original provider; no audio files are republished here.
- Reading mode: hide/show the surah list without changing playback. The illuminated panel follows the active ayah with sufficient room for the calligraphic marks.
- With long ayahs, moving display follows the progress of the entire ayah, not individual words. The device’s reduced-motion setting uses accessible page controls; there is no alternate display toggle.
- Parts: the part picker starts at the reference listed in the official [Tanzil Quran Metadata](https://tanzil.net/docs/quran_metadata). After the first Play tap, playback automatically advances through the surahs. It stops at the end of the Quran or when offline and the next surah is not saved.
- Timing: [MP3Quran](https://www.mp3quran.net/ar/timing-api), read ID 86, which identifies the exact same audio folder. Missing or invalid per-ayah timestamps never trigger guessed highlighting.
- Quran text: [Tanzil Project](https://tanzil.net/download/), Uthmani 1.1 UTF-8, downloaded from the official site. The gzip file contains the verbatim download including its copyright and terms; the browser verifies its SHA-256 before display. The renderer separates the unnumbered opening basmala from verse one where applicable, following [Tanzil’s documentation](https://tanzil.net/docs/a_note_on_bismillah).
- The small refresh icon beside About checks the network and reopens the latest version without clearing the saved listening position.
- Browsers without native gzip streaming use the bundled MIT-licensed fflate 0.8.2 decoder. Both paths verify the same Tanzil text checksum before display; no unverified text is substituted.
