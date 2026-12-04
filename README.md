# MD-chan Multi-Ripper

Lekka aplikacja webowa (100% front-end: HTML + CSS + Vanilla JS) do pobierania materiałów wideo i audio z mediów społecznościowych bez reklam, backendu i instalacji.

## Obsługiwane platformy
* **X / Twitter** (`x.com`, `twitter.com`) — przez API FixTweet (`fxtwitter`) z automatycznym fallbackiem na `vxtwitter`.
* **TikTok, Instagram, YouTube / Shorts, Reddit, Pinterest, Vimeo, SoundCloud** — przez otwarte API **Cobalt (v10)** z auto-rotacją publicznych instancji oraz możliwością podania własnego endpointu.

## Funkcje
* Pobieranie pojedynczych oraz wielu linków naraz (jeden link na linię).
* Osobne przyciski **Odtwórz** (podgląd w nowej karcie) oraz **Pobierz** (bezpośredni zapis na dysk).
* Wybór trybu **Wideo (MP4)** lub **Tylko dźwięk (MP3)** dla silnika Cobalt.
* Interaktywna maskotka **MD-chan** reagująca na postęp pobierania.
