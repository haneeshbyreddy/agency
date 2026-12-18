# Fonts

`public-sans-latin.woff2` and `public-sans-latin-ext.woff2` are Public Sans
(© the Public Sans project authors, U.S. Web Design System), the latin and
latin-ext files Google Fonts serves, licensed under the SIL Open Font License
1.1: https://openfontlicense.org. Source: https://github.com/uswds/public-sans.

They are loaded in `src/app/layout.tsx` with a `unicode-range`, so only the
digits (latin) and the rupee sign (latin-ext) are drawn from them inside the
display face. Everywhere else Public Sans comes from `next/font/google`.
