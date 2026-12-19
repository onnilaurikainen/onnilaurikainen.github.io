# Onni – profiilisivusto

Staattinen, kaksikielinen (FI/EN) profiili- ja portfoliosivu. HTML, CSS ja vanilla JavaScript. Ei frameworkeja, build-vaihetta, seurantaa eikä ulkoisia riippuvuuksia (fontit ovat järjestelmäfontteja).

## Tiedostot

| Tiedosto | Tarkoitus |
|---|---|
| `content.json` | **Kaikki sivun tekstit.** Muokkaa tätä. |
| `content.js` | Automaattinen kopio `content.json`:sta, jotta sivu toimii myös avaamalla `index.html` suoraan. Älä muokkaa käsin. |
| `sync-content.sh` | Päivittää `content.js`:n `content.json`:n perusteella. |
| `index.html` | Sivun runko ja meta-tagit (SEO, Open Graph). |
| `styles.css` | Ulkoasu, vaalea ja tumma teema. |
| `app.js` | Lataa sisällön, renderöi sivun, hoitaa kielenvaihdon. |
| `favicon.svg` | Favicon. |
| `og-image.png` | Jakokuva (1200 × 630), joka näkyy esim. LinkedInissä linkin esikatselussa. |
| `images/` | Projektien kuvakaappaukset. |
| `cv/Onni_Laurikainen_CV.pdf` | Ladattava CV (ilman suosittelijoita). Polku on `content.json` → `contact.cv`; jos kenttä on tyhjä, CV-napit piilotetaan. |
| `.nojekyll` | Kertoo GitHub Pagesille, että sivu julkaistaan sellaisenaan. |
| `TODO.md` | Lista puuttuvista tiedoista. |

## Tekstien muokkaaminen (`content.json`)

Tiedoston rakenne on `{ "fi": { ... }, "en": { ... } }`. Molemmilla kielillä on samat avaimet:

- `meta`: selaimen otsikko, hakukoneiden kuvaus ja Open Graph -kieli
- `ui`: navigaation, painikkeiden ja otsikkokenttien tekstit
- `hero`: nimi, yksilauseinen kuvaus (`lead`), tiivistelmä (`summary`), pikatiedot (`facts`) ja profiilikuva (`photo`)
- `achievements.items`: saavutukset; `value` on iso luku, `unit` sen yksikkö ja `label` selitys
- `projects.items`: projektit; kentät `problem`, `role`, `solution`, `result`, `tags`, `links`
- `experience.items` ja `education.items`: aikajanan kohdat (uusin ensin); `"current": true` korostaa kohdan
- `skills`: osaamisryhmät (`name` + `proof` eli missä osaamista on käytetty) ja kielet (`score` 1–4 = pisteiden määrä)
- `about`: kappaleet ja kiinnostuksen kohteet
- `contact`: sähköposti, LinkedIn-URL, sijainti ja suosittelijat

Kun muokkaat:

1. Muuta tekstiä sekä `fi`- että `en`-osioon.
2. Tarkista, että JSON on kelvollinen (lainausmerkit, pilkut). Esim. `python3 -m json.tool content.json > /dev/null`.
3. Aja `sh sync-content.sh`, jotta suoraan avattu `index.html` näyttää samat tekstit.

Kohteita (projekteja, työpaikkoja, saavutuksia) voi lisätä ja poistaa listoista vapaasti. Tyhjä kenttä (`""`) jätetään näyttämättä.

### Puuttuvat tiedot

Kaikki teksti, jossa on `[TIETO PUUTTUU]` tai `[MISSING]` (myös muodossa `[TIETO PUUTTUU: kuvaus]`), korostetaan sivulla keltaisella. Oikeaan alakulmaan tulee laskuri ja "Näytä seuraava" -painike, jolla pääset kohdasta toiseen. Kun kaikki merkinnät on korvattu, laskuri katoaa itsestään. **Älä julkaise sivua ennen kuin laskuria ei enää näy.**

Linkit, joiden osoite puuttuu (sähköposti, LinkedIn, demo), näytetään ei-klikattavina katkoviivapainikkeina, kunnes osoite lisätään.

### Profiilikuva

Lisää kuva kansioon (esim. `img/onni.jpg`, suositus pystykuva 4:5, noin 640 × 800 px) ja täytä molempiin kieliin:

```json
"photo": { "src": "img/onni.jpg", "alt": "Onnin profiilikuva" }
```

Kuva ilmestyy heron oikealle puolelle (mobiilissa ylös).

## Kieli

- Oletuskieli tulee selaimen kieliasetuksesta: suomi, jos selain suosii suomea, muuten englanti.
- Käyttäjän valinta tallennetaan `localStorage`:en (avain `onni.lang`).
- Kielen voi pakottaa linkillä: `?lang=fi` tai `?lang=en`, esim. englanninkielistä hakemusta varten.

## Paikallinen esikatselu

Avaa `index.html` suoraan selaimessa, tai aja paikallinen palvelin kansiossa:

```bash
python3 -m http.server 8000
```

ja avaa http://localhost:8000. Palvelimen kautta sivu lukee `content.json`:n suoraan, joten `sync-content.sh`:ta ei tarvita esikatseluun.

## Julkaisu GitHub Pagesiin

Sivun osoite on https://onnilaurikainen.github.io/ (repository `onnilaurikainen/onnilaurikainen.github.io`).

`TODO.md` on listattu `.gitignore`-tiedostoon, joten se pysyy vain omalla koneella eikä päädy julkiseen repositoryyn. Tiedosto `.nojekyll` kertoo GitHub Pagesille, että sivu julkaistaan sellaisenaan.

### Ensimmäinen julkaisu

1. Aja `sh sync-content.sh` ja tarkista, ettei sivulla ole keltaisia `[TIETO PUUTTUU]`-kohtia.
2. Luo GitHubiin julkinen (*Public*) repository nimeltä `onnilaurikainen.github.io` ilman README-tiedostoa.
3. Vie tiedostot repositoryyn kansiossa:

   ```bash
   git init
   git add .
   git commit -m "Profiilisivu"
   git branch -M main
   git remote add origin https://github.com/onnilaurikainen/onnilaurikainen.github.io.git
   git push -u origin main
   ```

   Kun `git push` kysyy salasanaa, käytä GitHubin *personal access tokenia* (Settings → Developer settings → Personal access tokens), ei tilin salasanaa.
4. GitHubissa: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, valitse `main` ja `/ (root)`, tallenna.
5. Sivu on parin minuutin päästä osoitteessa https://onnilaurikainen.github.io/

### Päivitykset

Muokkaa, aja `sh sync-content.sh`, sitten `git add . && git commit -m "Päivitys" && git push`.

## Saavutettavuus ja tekniikka

- Semanttinen HTML (`header`, `nav`, `main`, `section`, `article`, `dl`, `ol`), "Siirry sisältöön" -linkki, näkyvä focus-tila.
- Värikontrastit WCAG AA -tasolla molemmissa teemoissa.
- Teema seuraa käyttöjärjestelmän asetusta (`prefers-color-scheme`); animaatiot pois, jos `prefers-reduced-motion` on päällä.
- Toimii 360 px leveästä näytöstä ylöspäin.
