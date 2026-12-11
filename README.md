# Pigs

A single-player card game built around the artwork in `cards/`. The game runs directly in a modern browser and does not require a build step or external packages.

## Play

Open `index.html` in a browser. Choose **New game** to start with one house, one pig, and four cards.

New games use a 51-card deck: 4 houses, 11 straw, 9 sticks, 8 bricks, 8 pigs, 6 wolves, 3 kettles, and 2 chimneys. Saved games keep their existing decks.

Your progress is saved automatically in this browser on this device after each move. Choose **Continue** on the title screen to resume, even after closing the browser. Starting a new game replaces the existing save. Clearing browser data removes it; local storage must be available.

The draw pile and remaining-card count appear beside your hand. Your hand refills automatically after each play.

Your exposed lives are shown as full pig cards alongside the houses on the same board. Drag one onto a built house to protect it from wolves; each built house protects one pig.

Choose cards in your hand and drag a card onto a house or accessory to play it. You can also drop materials anywhere on the table to use the selected target; drop house and pig cards on the table to play them. Click cards and use the play button as an alternative. Select one card and choose **Discard selected card**, or drag it back onto the draw pile. It is shuffled into the deck and your hand refills; wolves must be played and cannot be discarded. Select multiple cards of the same material to drag or play them together; the batch must fit its target. A house scores when it has three matching materials: straw is worth 1 point, sticks 2, and bricks 4. Scoring permanently builds that house and shows its scored-house artwork with 1 straw, 2 stick, or 3 brick hitpoints. A wolf attack uses one hitpoint; a house with none left is destroyed, and its protected pig becomes exposed. Play a kettle card and score it with 1 brick, or a chimney card and score it with 2 sticks. An unfinished chimney from an older save keeps credit for any brick already played; finish it with sticks. Scored accessories show their finished artwork and award no points; attach them to a built house. A wolf attacking a built house with both a kettle and chimney wins the game. Attached accessories are lost if the house is destroyed. Wolves go into your hand and must be played before any other card; drag one onto an exposed pig to remove it or onto a built house to damage it. Pigs stay safe in a house until it is destroyed. The run ends when no pigs remain, or when the deck is empty after resolving wolves in your hand.

## Tests

On Windows, run the focused game-rule tests from the project folder:

```powershell
cscript //nologo tests\game.test.js
```
