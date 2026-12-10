# Pigs

A single-player card game built around the artwork in `cards/`. The game runs directly in a modern browser and does not require a build step or external packages.

## Play

Open `index.html` in a browser. Choose **New game** to start with one house, one pig, and four cards.

The draw pile and remaining-card count appear beside your hand. Your hand refills automatically after each play.

Choose cards in your hand and drag a card onto a house to play it. You can also drop materials anywhere on the table to use the selected house; drop house and pig cards on the table to play them. Click cards and use the play button as an alternative. Select multiple cards of the same material to drag or play them together; the batch must fit in the house. A house scores when it has three matching materials: straw is worth 1 point, sticks 2, and bricks 4. Wolves are discarded as soon as they're drawn and remove one pig. The run ends when the deck is empty or no pigs remain.

## Tests

On Windows, run the focused game-rule tests from the project folder:

```powershell
cscript //nologo tests\game.test.js
```
