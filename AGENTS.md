# Agent Notes


## Writing rule: no accessibility or audio marketing talk

This applies to everything you write: READMEs, store and site descriptions,
release notes, changelogs, forum posts (audiogames.net and similar), commit
messages, PR text, and docs.

- Never describe a game or app as audio-first, blind-first, accessibility-first,
  truly accessible, designed with accessibility at the forefront, crafted for
  keyboard and screen reader use, specifically optimized for screen reader
  users, or anything that means the same thing.
- Exception for games: a game may say once, plainly, that it is an audio game
  for blind and visually impaired players (for example "An audio trucking game
  for blind and visually impaired players."). Say it one time, in the opening
  description, and nothing beyond that.
- Skip audio puffery too: "rich and immersive soundscapes", "a game designed to
  be heard", "sounds like you're really there", "your eyes don't matter, only
  your ears do", and the like.
- Why: the audience already takes accessibility and audio for granted. Saying
  so is filler. Describe what the thing actually does instead: its features,
  content, controls, and what changed.
- Facts are fine when they are specific and useful, for example "works with
  NVDA and JAWS" in a requirements list or a note about which keys open a menu.

## Shipping user-facing features requires a What's New entry

CI enforces this on every push and PR to `dev` and `main` (the
"Announcement check" job in `.github/workflows/ci.yml`): if the commit
range contains a conventional `feat:` commit that is user-facing, the
range must also touch `data/whats-new.json`, or the build fails before
any deploy.

When you ship a feature, add an entry to `data/whats-new.json`:

- `id`: `YYYY-MM-DD-short-slug` (lowercase letters, digits, hyphens — the
  format is regex-enforced)
- `date`: strict `YYYY-MM-DD`
- `project`: e.g. "The Midnight Signal", "Freight Fate", "Site"
- `title`: must read well in a bare list of headings
- `body`: array of non-empty plain-prose paragraphs
- optional `link`: `href` + `label`; the label must be descriptive and at
  least 15 characters ("Read more" and friends fail the build)
- optional `draft: true`: an entry for a feature behind a switch is a draft
  until the switch is on. A draft is validated but left off the page and the
  feed; at launch, remove `draft` and set `date` to that day.

The entry format is validated twice — by `lib/whats-new.test.ts` in the
Test step and by `lib/whats-new.ts` during `next build` — and it feeds
both the `/whats-new` page and the RSS feed at `/whats-new/feed.xml`.

Escape hatches:

- Internal-scope feats are exempt automatically: `feat(ci)`, `feat(build)`,
  `feat(deps)`, `feat(dev)`, `feat(infra)`, `feat(test)`, `feat(tests)`,
  `feat(tooling)`.
- A genuinely non-user-facing feature in another scope can append
  `[skip-news]` to the commit subject. Use it honestly.

## Accessibility

This site's owner and much of its audience use screen readers. UI changes
go through the accessibility review process (see the repo history for the
pattern: design consult before writing UI, delta review after). Never
ship UI without it.

**No redundant text** (owner rule, 2026-09-21). Every sentence on a page is
one a screen reader user sits through. Do not describe what the page already
does ("this list updates itself", "refreshes automatically"), restate a
heading, or explain something the controls make obvious. If a line tells the
reader nothing they need, delete it.

## Branches and pull requests

Pull requests are disabled on this repository (owner rule, 2026-10-23).
Never open one, or try to. Commit to `dev` and push it directly; `main` is
the release branch.

## Translations

Some pages exist in the game's eleven other languages, at addresses with a
prefix: `/es/freight-fate`, `/pt-br/freight-fate/downloads`, `/ja`. English
addresses have no prefix and do not change.

- English text lives in `messages/en/<namespace>.json`, a flat map of key to
  text. The English pages read it too, so there is one source.
- Each language has `messages/<language>/<namespace>.json`. Every key holds
  the English it was translated from (`en`) and the translation (`t`).
- Placeholders are written `{name}`. A link or emphasis inside a sentence is
  a tag, `<about>about page</about>`, mapped to a component by the page.
  Never build a sentence from separate pieces: word order differs.
- A plural takes one key per form (`key#one`, `key#other`, and `#few` or
  `#many` where a language needs them). `t.plural()` picks the form.
- Pages use `getTranslator(locale, namespace)` from `lib/i18n/messages.ts`.
  The shell's client components (header, footer) use `useClientT()` and the
  `client` namespace. A page's own client components (its forms) use
  `usePageT(namespace, english)` from `components/i18n/PageMessages.tsx`:
  the page's server component wraps them in `PageMessagesProvider` with
  `getMessages(locale, namespace)`, so the browser gets only that page's
  text in one language. With no provider the text is English.
- Links go through `linkTo()` in `lib/i18n/links.ts`. A link to a page that
  is not translated yet goes to the English page and says so.
- A page joins the translated site with its route under `app/[lang]/`, its
  message files, and its address in `TRANSLATED_PAGES` (`lib/i18n/pages.ts`).
- Changing English text on a translated page means updating the same key in
  all eleven language files in the same change. `node scripts/i18n-sync.mjs`
  adds and removes keys. Then `npm test` runs the check
  (`lib/i18n/translations.test.ts`): it fails on a missing, extra, empty or
  stale line, a lost placeholder or tag, or a missing plural form.
- Game words follow the game's glossaries (`lang/glossary/` in the
  freight-fate repository) and the game's form of address.
- The driver pages name achievements, cargo and trucks with the game's own
  translations, in `messages/*/ff-game-words.json`. Run
  `node scripts/ff-game-words.mjs <freight-fate checkout>/lang` by hand
  whenever the profile exports in `data/` or the game's `.po` files change;
  it lists the words the game has not translated, which need a hand
  translation.
- Text that stays English inside a translated page, such as release notes or
  weather lines, is marked `lang="en"`.
