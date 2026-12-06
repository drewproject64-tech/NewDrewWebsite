# Drew FX website rebuild

Static, responsive HTML/CSS/JS prototype for Drew FX Community. This repository contains source only and is not configured to publish to the live domain.

## Test locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/ and check the desktop and mobile navigation, English/Italian switching, FAQ, disclosure dialogs, and Telegram destinations. The page sends visitors to the existing Telegram checkout bot; no payments are taken by the website. Check the actual checkout separately before launch.

## Before launch

- Confirm the approved community destination and working Telegram checkout terms.
- Replace preview disclosures with the client’s approved legal pages. Add performance figures only when the exact source, dates and permissions are confirmed.
- Remove the no-index tag and restrictive robots file only when the client is ready for public indexing.
- Test deployment on a preview URL before changing anything on drewfxsignals.com.

The chart is an illustration, not a trading signal or actual performance.
