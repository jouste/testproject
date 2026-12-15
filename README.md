# Pigs

A single-player card game built around the artwork in `cards/`. The game runs directly in a modern browser and does not require a build step or external packages.

## Play

Open `index.html` in a browser. Choose **New game** to start with one unbuilt, empty house, three pigs, and five cards; play house cards to add more houses. Saved games keep their existing pigs. The title screen shows your best finished score in the top right.

New games use a 61-card deck: 4 houses, 11 straw, 9 sticks, 8 bricks, 8 pigs, 6 wolves, 3 kettles, 2 chimneys, 4 feed, and 6 hammers. Saved games keep their existing decks.

Choose **View deck** beside the draw pile to see every remaining card grouped by type without revealing the draw order.

Your progress is saved automatically in this browser on this device after each move. Choose **Continue** on the title screen to resume, even after closing the browser. Starting a new game replaces the existing save. Clearing browser data removes it; local storage must be available.

The draw pile and remaining-card count sit at the bottom left, with your fanned hand across the bottom of the screen and the table in the center. Your hand does not refill after a play; it refills when you press discard.

After discarding, cards are dealt one at a time, half a second apart. Wait for the deal to finish before playing; an interrupted deal resumes when you continue your saved game.

The screen shakes briefly when a wolf removes a pig or destroys a house. Reduced-motion settings minimize the effect.

Your exposed lives are shown as full pig cards alongside the houses on the same board. Drag one onto a built house to protect it from wolves; a built house holds pigs and attached accessories combined: straw 1, stick 2, brick 3.

Choose cards in your hand and drag a card onto a house or project to play it. While you drag a material onto a house that can take it, that house previews the art for that material. You can also drop materials anywhere on the table to use the selected target; drop house and pig cards on the table to play them. Drop a pig card onto a built house with room to play it straight into that house, where it is protected. Click cards and use the play button as an alternative. Use the discard button to shuffle your entire hand back into the draw pile, add a wolf at a random place in the deck, and draw five cards; you may draw some of the same cards again. The button is disabled while a wolf is in hand. Every card you play is worth one point plus one for each card already played since your last discard, so the first card is worth 1, the second 2, and so on. Scoring a house or card onto the scoring area also counts as one play. The counter above the discard button shows these points, and pressing discard resets the counter to zero (points already scored stay in your score). Select multiple cards of the same material to drag or play them together; the batch must fit its target. A house is built when it has matching materials for its cost: 1 straw, 2 sticks, or 3 bricks. An empty house shows the blueprint art, switches to the straw, stick, or brick house art once a material is in it, and shows that material's scored-house art when built, with 1 straw, 2 stick, or 3 brick hitpoints. Drag a built house onto the scoring area on the right to clear it, but only if it holds at least one pig or accessory. It scores 1, 2, or 3 points for its material, plus 2 for each pig and 1 for each accessory it holds; then the house and its contents leave the table. The table holds at most 6 cards, so clear scored items to make room. A wolf attack uses one hitpoint; a house with none left is destroyed, and its protected pig becomes exposed. Play a kettle card and score it with 1 brick, or a chimney card and score it with 1 stick and 1 brick, in either order. An unfinished chimney from an older save keeps credit for any brick or stick already played and needs the rest to finish. Scored accessories show their finished artwork; attach them to a built house, where each is worth 1 point when the house is cleared. Unattached scored kettles award no points, and an unattached scored chimney is worth 2 points when cleared. A wolf attacking a built house with both a kettle and chimney wins the game. Attached accessories are lost if the house is destroyed. Score feed with 1 straw, then drag scored feed onto the scoring area for 1 point, or drag an exposed pig onto it to turn the pig into a boar with 2 hitpoints; that feeding counts as a play. The feed is discarded after use; boars remain on the table and count as surviving lives. Drag a boar onto scored feed to heal it by 1 hitpoint, up to its maximum of 2; the feed is discarded and that counts as a play with no points. Untargeted wolves cannot harm boars, but drag a wolf onto a boar to deal 1 damage; the boar is destroyed at zero. Wolves played on boars score no points, and they do not add to the play streak. Each one flips a coin: heads means the wolf is played but the boar keeps its hitpoint, and tails costs the boar one hitpoint as usual. Score a hammer with 1 stick, then drag it onto a built house to add a hitpoint up to 3, or to repair a lost one once the house is at 3; the hammer is used up, that counts as a play, and it awards no points. Wolves go into your hand and must be played before any other card; drag one onto an exposed pig to remove it or onto a built house with a pig inside to damage it. Pigs stay safe in a house until it is destroyed. The run ends when no pigs or boars remain, or when the deck is empty after resolving wolves in your hand. Scoring away your last pig from the table places three new pigs instead, so the run continues.

## Tests

On Windows, run the focused game-rule tests from the project folder:

```powershell
cscript //nologo tests\game.test.js
```
