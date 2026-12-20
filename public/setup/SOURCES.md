# Work setup image sources

Real product images from the manufacturers' own sites. Nothing generated or fabricated.
Originals were trimmed to content, white backgrounds flood-filled away from the edges,
given a 1 px alpha feather and 6% transparent padding, then resized to max 900 px and
encoded as WebP (quality 86, alpha quality 100) with sharp. All four share the same
padding ratio and centering.

## Gigabyte Gaming A16 3TH (RTX 5050)
- Local file: `gigabyte-a16.webp` (900x549, alpha)
- Official page: https://www.gigabyte.com/Laptop/GIGABYTE-GAMING-A16-GA63H
- Direct image URL: https://static.gigabyte.com/StaticFile/Image/Global/bd5587a99446573e686959423296faa4/ProductRemoveBg/48749
- Note: official ProductRemoveBg cut-out from the GA63H product page (the page lists
  GIGABYTE GAMING A16 3TH among its SKUs). The screen shows Gigabyte's own wallpaper.

## Furycube IP68S keyboard (Gradient Gray)
- Local file: `furycube-ip68s.webp` (900x616, alpha)
- Source: the owner's screenshot of the IP68S Gradient Gray listing, cropped to the keyboard.
- Note: FURYCUBE publishes no separate product image for the Gradient Gray colorway
  (its site only shows the light "White Contour" photo), so the owner's own colourway
  screenshot is used. The background and shadow were removed with an ML matting model
  (@imgly/background-removal) and the result trimmed, so the keyboard sits directly on
  the card surface without any plate. Replace with a clean owner photo when available.

## Attack Shark R1 mouse
- Local file: `attack-shark-r1.webp` (524x900, alpha)
- Official page: https://attackshark.com/products/attack-shark-r1-mouse
- Direct image URL: https://cdn.shopify.com/s/files/1/0823/5050/6282/files/R1_6.png
- Note: official R1 gallery image, white shell (the owner's colour). White
  background flood-filled to transparency with the same threshold pipeline.

## FIFINE AmpliGame A6T microphone
- Local file: `fifine.webp` (843x900, alpha)
- Official page: https://fifinemicrophone.com/products/fifine-ampligame-a6t-microphone-kit-boom-arm
- Direct image URL: https://fifinemicrophone.com/cdn/shop/files/FIFINE-A6T-microphone.png?v=1777454735
- Note: exact A6T model, black variant, on the boom arm included in the official A6T
  kit - it matches the owner's boom-arm (pantograph) use.
