# Pigs: project context

This file records the current design and decisions for future work. Check the
code and [README](README.md) when changing rules; update this summary when a
decision changes.

## Project

- Pigs is a single-player card game for desktop and mobile, built with plain
  HTML, CSS, and JavaScript. Open `index.html` directly; there is no build step
  or external dependency.
- The creator supplies the artwork in `cards/`, including title and play-screen
  references. Preserve those assets and use the supplied card art.
- An installable progressive web app was an initial goal, but a manifest and
  service worker have not been implemented.
- `game.js` owns game state and rules; `app.js` handles rendering, input,
  dealing timers, and saving; `styles.css` handles layout and visual effects;
  `index.html` provides the screens and rules dialog.
- Windows rule tests run with `cscript //nologo tests\game.test.js`. The test
  runner uses Windows JScript, so keep `game.js` compatible with its older
  JavaScript support. Browser-specific UI code may use modern JavaScript.

## Rules and deck

- A new game starts with one empty, unbuilt house, three exposed pigs, and a hand of five.
  The shuffled 61-card deck contains 4 houses, 11 straw, 9 sticks, 8 bricks,
  8 pigs, 6 wolves, 3 kettles, 2 chimneys, 4 feed, and 6 hammers.
- A house is built using matching materials for its cost (`HOUSE_COSTS`): straw
  costs 1, stick 2, brick 3. Houses get 1, 2, or 3 hitpoints by material
  (`HITPOINTS`). Matching resource cards can be played together if they fit.
- Scoring happens only when a scored item is dragged onto the scoring area
  (`cards/score-area01.png`, right of the house cards); `clearScoredItem` pays
  once and removes the item. Built houses pay `POINTS` (straw 1, stick 2,
  brick 3) plus `PIG_POINTS` (2) per protected pig and `ACCESSORY_POINTS` (1)
  per attached accessory, via `houseClearValue`; the house and its contents
  leave the table. A built house with no pigs or accessories cannot be cleared
  (`houseHasContents`), except a prepaid house from an older save, which may be
  cleared for 0 points to free its slot. Scored feed pays 1; an unattached
  scored chimney pays 2; unattached kettles pay 0.
  Older saves are migrated with `prepaid` flags so already-scored houses and
  feed do not pay again; contents still pay for prepaid houses.
- The table holds at most `TABLE_LIMIT` (6) cards, counted by
  `tableCardCount`: houses, unattached accessories, exposed pigs, and boars.
  Protected pigs and attached accessories are not counted. Table cards cannot
  be played at the limit (`TABLE_FULL_MESSAGE`), but materials can still go to
  houses. Clearing a scored item frees a slot. A full table of unbuildable
  cards can stall until a wolf or drawn card frees a slot; this is accepted.
- Clearing pays points, and so does playing cards: the Nth card played since the
  last discard is worth N points (`recordCardPlayed`), added to the score. Clearing
  a scored item via `clearScoredItem` also calls `recordCardPlayed` once, so it
  counts as a play. Feeding an exposed pig to scored feed (`feedPig`) also counts. Wolves on boars do not call it. The
  `playPoints` counter above the discard button shows that streak and resets to
  zero on discard, but the score keeps the points already earned.
- Points come from clearing and from the play streak. A built house left uncleared when the run
  ends scores nothing.
- A played pig adds a life. Exposed pigs appear as regular table cards and can
  be moved into a built house. A pig card in hand can also be played straight
  into a built house with room (`playCard` with a `houseId`); it counts as a
  play, adds a protected life, and never touches the table. A built house holds up to its current hitpoint
  count in pigs and attached accessories combined: straw 1, stick 2, brick 3, plus
  any hitpoints added by a hammer (up to 3 total). A destroyed house exposes its
  pig and loses its attached accessories.
- Wolves in hand must be played before other cards or table actions. A wolf can
  remove one exposed pig, hit a built house holding a pig for 1 hitpoint (destroyed at zero),
  or hit a boar for 1 hitpoint (destroyed at zero). If no pig is exposed, an
  untargeted wolf cannot harm protected pigs or boars. Losing the last pig and
  boar ends the run. Scoring the last pig from the table (clearing a house whose
  pigs leave none on the table) instead places three new pigs and the run continues.
- A kettle costs 1 brick and a chimney costs 1 stick and 1 brick. Score each separately,
  then attach it to a built house; unattached, a chimney is worth 2 points and a
  kettle awards none. Attached ones are worth 1 point each when the house is cleared (see above) and appear as small
  cards on the house. A wolf attacking a house with both wins the game. Older
  unfinished chimneys retain credit for previously supplied materials (bricks or sticks).
- A hammer costs 1 stick and scores like other accessories. A scored hammer is dragged or selected and then used on a built house: it adds a hitpoint up to 3 total, or repairs one lost hitpoint once the house is at 3. It is consumed, counts as a play (`useHammer`), and a loose scored hammer pays 0. Hammers cannot be attached like kettles or chimneys.
- Feed costs 1 straw and is worth 1 point when cleared. Move an exposed pig onto scored feed
  to make a boar with 2 hitpoints (`state.boarHitPoints`); the feed is discarded
  after one use. Boars remain exposed on the table, count as surviving lives,
  and are shown with the boar hitpoint graphic. Only a wolf dropped onto a boar
  can damage it, and wolves played on boars score no points. Each wolf played on a
  boar flips a coin (`state.random`): heads plays the wolf without damage, tails
  deals the usual 1 damage. Dragging a boar onto
  scored feed (`feedBoar`) restores 1 hitpoint up to the maximum, consumes the
  feed, counts as a play, and awards no points; a full-health boar is refused. Boars cannot be
  targeted by clicking.
- When the draw pile becomes empty, resolve wolves in hand before ending the
  run with its final score. Victory and defeat use the supplied end artwork.

## Interaction and persistence decisions

- Support pointer dragging and click-based alternatives on desktop and mobile.
  The hand is fanned, selected cards brighten, and dragged cards grow by 10%.
  A wolf destroying a house or removing a pig shakes the screen for 400 ms; a
  wolf hit that leaves a boar alive gives a small, quick shake. Respect
  reduced-motion settings.
- Players discard the whole hand, not individual cards. The cards are shuffled
  back into the draw pile, a wolf is inserted at a random position, then five
  are drawn; the same cards may reappear. Plays never draw replacements, so the
  hand stays short until discard. Discarding is disabled while a wolf is held.
- The deck viewer shows every remaining draw-pile card grouped by type,
  without revealing draw order.
- Draw cards individually, 500 ms apart, only as part of a discard. Block game
  actions during a deal. Each drawn
  card plays `sounds/card-draw.mp3` (a drawn wolf plays `sounds/wolf-appears.mp3`
  instead), and each successfully played card or
  batch plays `sounds/card-play.mp3`, and selecting a hand card plays
  `sounds/card-select.mp3`, discarding the hand plays `sounds/discard.mp3`, and
  a house becoming built plays `sounds/house-built.mp3`, a wolf that damages a
  built house without destroying it plays `sounds/hitpoint-hit.mp3`, as does a
  wolf that hits a boar without destroying it, and a wolf
  that destroys a built house plays `sounds/house-destroyed.mp3`, and a wolf
  that removes an unprotected pig plays `sounds/pig-removed.mp3`, and a pig
  moved into a built house plays `sounds/pig-protected.mp3`, and feed being
  scored or an exposed pig becoming a boar plays `sounds/feed-scored.mp3`; all
  are triggered from `app.js`. Attaching a scored kettle or chimney to a built
  house plays `sounds/accessory-attached.mp3`. A wolf attack that wins the game
  plays `sounds/victory.mp3` instead of the house-destroyed sound, and a wolf
  that ends the run by taking the last pig or boar plays `sounds/defeat.mp3`
  instead of the wolf hit sound. Menu, rules, new game, continue, restart,
  and deck-viewer buttons play `sounds/button-click.mp3`; the play and discard
  buttons do not, since their card sounds already play.
- Progress is saved in browser local storage and can be continued later.
  The best finished score is stored separately under `pigs.highScore.v1` and
  shown in the top right of the title screen; it updates when a run ends.
  Preserve existing saves and deck contents when rules or the deck change;
  `restoreGame` migrates older save fields. Save each deal step so an interrupted
  deal can resume. New games confirm before replacing an unfinished save.
