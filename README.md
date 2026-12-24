<div align="center">

<img src="public/logo.png" alt="RunMeCV" width="320">

**Convert your portfolio to a resume.**

Paste a link to your site and get a CV written from what's on it.

[Try it](https://runmecv.pxxl.pro) · [Run it yourself](#run-it-yourself) · [How it works](#how-it-works)

<img src="src/app/opengraph-image.png" alt="A CV being put together from pieces of a website" width="720">

</div>

I was too lazy to write a resume, so I cooked this for my fellow lazy devs.

## What you get

- **A finished CV** in five layouts: Zurich, Milan, Copenhagen, Berlin and New York. Switch between them on the results page without writing it again.
- **Aimed at your field:** tech, finance, healthcare, education or creative.
- **A review of your site**, with a score. It's on by default, and you can turn it off.
- **A PDF with real, selectable text**, saved from your browser's print window.
- **The CV as JSON**, if you want to use it somewhere else.

AI wrote it, so read it through before you send it to anyone.

## Run it yourself

You need Node.js 20.9 or newer and a [Cencori](https://cencori.com) API key.

```sh
git clone https://github.com/ikwerre-dev/runmecv.git
cd runmecv
npm install
cp .env.example .env
```

Put your key in `.env`, then start it:

```sh
npm run dev
```

Open http://localhost:3000. No key yet? **See a sample** on the home page still works.

### Settings

| Variable | Needed | What it does |
|---|---|---|
| `CENCORI_API_KEY` | Yes | Writes the CV and the review. |
| `CENCORI_MODEL` | No | The AI model. Defaults to `gemini-2.5-flash`. |
| `HEADLESS_CHICKEN_URL` | No | The browser that reads portfolios. Defaults to the hosted headless-chicken. |
| `NEXT_PUBLIC_SITE_URL` | No | Your site's address, for link previews. Set it before you build. |

## How it works

1. **Read.** [headless-chicken](https://github.com/ikwerre-dev/headless-chicken) opens the portfolio, runs its JavaScript and pulls out the text, projects, skills and links. It then reads up to 3 more of its pages, such as Projects and About, and up to 6 sites it links to, so the CV can explain the work. If a site's own JavaScript breaks, it reads the page as the server sent it.
2. **Write.** The model you picked on [Cencori](https://cencori.com) turns that into a CV, and reviews the site if you asked for it.
3. **Check.** Employers, projects, tools, years, numbers and contact details that don't appear on the site are removed. Duplicates go too, and long lists are cut.
4. **Lay out.** The strongest section goes first, for example projects when the site only lists job titles. A [Handlebars](https://handlebarsjs.com) template draws it, scaled to fit one A4 page where it can.

The site itself is [Next.js](https://nextjs.org), Tailwind CSS and Framer Motion.

### Why headless-chicken?

It's a small headless browser written in Rust, and it replaced Puppeteer here. There's no Chromium to download, so the app installs and deploys as plain Node.js.

The hosted copy is shared and has its own limits. If you expect real traffic, [run your own](https://github.com/ikwerre-dev/headless-chicken#quick-start) and point `HEADLESS_CHICKEN_URL` at it.

## Deploy it

It runs anywhere Node.js does. The live site is on [Pxxl](https://pxxl.app):

1. Create a project from your copy of this repository.
2. Add the variables above.
3. Deploy. The build command is `npm run build` and the start command is `npm run start`.

### Rate limits

These keep one person from using up your AI credit:

| | Each visitor | Everyone together |
|---|---|---|
| Reading a site | 10 per 10 minutes | 14 a minute |
| Writing a CV | 5 per 10 minutes, 20 a day | 20 a minute, 500 a day |

Change them in [`src/utils/rateLimit.ts`](src/utils/rateLimit.ts). They're counted in memory, so they reset on restart, and each running copy of the app counts separately. Visitors are told apart by the address your proxy passes on, so keep the app behind one you trust, such as Cloudflare.

## Add your own layout

Every layout shares one template, `src/templates/cv.hbs`, so a new one is only a stylesheet.

1. Add it to `src/templates/styles`, such as `tokyo.css`.
2. Add `tokyo` to `STYLES` in `src/data/styles.ts`.
3. Add its Google Fonts to `FONTS` in `src/services/render.ts`.

What goes in a CV, and how much of it, is set in `src/services/cv.ts`.

## Made by

**Robinson Honour** · [Website](https://robinsonhonour.me) · [Twitter](https://twitter.com/honour_can_code) · [GitHub](https://github.com/ikwerre-dev)

If it saved you an afternoon, give it a ⭐️.
