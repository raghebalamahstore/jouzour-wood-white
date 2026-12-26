# Jouzour Wood | جذور للأخشاب

The website of Jouzour Wood in Aadloun, Lebanon. Arabic at `/`, English at `/en`, the admin page at `/admin`.
People order on WhatsApp. There are no customer accounts, no card payment and no delivery.

## Put it online (Cloudflare, free)

1. Upload these files to the GitHub repository, on the branch `main`.
2. In Cloudflare: **Workers & Pages**, then **Create**, then **Import a repository**. Choose the repository.
   - Build command: leave it empty
   - Deploy command: `npx wrangler deploy`
   - Project name: `jouzour-wood`. If you use another name, change `name` in `wrangler.jsonc` too
3. Set the password for the admin page: open the project, then **Settings**, **Variables and Secrets**, **Add**.
   Type **Secret**, name `ADMIN_PASSWORD`, and a password of 12 characters or more. Never write it in the code.
4. Open `/admin` on the website and sign in.

Cloudflare makes the database by itself at the first deploy. The first visit fills it with the 36 starting pieces.
Every push to `main` updates the website. The pieces on the admin page stay as they are.

## The admin page

- Three buttons for each piece: **Available**, **Sold**, **Unavailable**. Only available pieces can be ordered.
- Add, edit and delete pieces. Photos from a phone are made smaller before they are sent.
- Leave the price empty and people are told to ask on WhatsApp.
- After 5 wrong passwords, that visitor waits 15 minutes.
- Forgot the password? Set a new `ADMIN_PASSWORD` in Cloudflare. That also signs everyone out.

## Still to check with the shop

- [ ] Prices of all pieces
- [ ] Do the photos show the real pieces? `half-log-lamp` and `heart-candle` carry a "Meta AI" mark
- [ ] Do all boards come in both sizes?
- [ ] Rackets: real photos and text. Now there is only a sketch
- [ ] Which clocks, knife blocks and decor can be made again?
- [ ] The Arabic and English texts

## Where things are

| Change                                | File                                 |
| ------------------------------------- | ------------------------------------ |
| Phone, Instagram, place, board sizes  | `shared/shop.ts`                     |
| Texts of the website                  | `src/text.ts`                        |
| Titles for Google and WhatsApp        | `shared/titles.ts`                   |
| The pieces of the first day           | `shared/starter.ts`, `public/photos` |
| Colors and fonts                      | `src/style.css`                      |
| The 3D lamp                           | `src/lampScene.ts`, `src/Lamp.tsx`   |
| Server: pages, admin sign-in, storage | `worker/`                            |

## On your own computer

Needs Node.js 22 or newer.

```bash
npm install
```

Make a file `.dev.vars` with one line, `ADMIN_PASSWORD="a password for testing"`. It is never uploaded.

```bash
npm run dev
```

```bash
npm test
```

The fonts are El Messiri and Rubik, and the letters in the logo are Marcellus (all SIL Open Font License).
