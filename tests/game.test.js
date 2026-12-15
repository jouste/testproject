(function () {
  var fso = new ActiveXObject("Scripting.FileSystemObject");
  var testDirectory = fso.GetParentFolderName(WScript.ScriptFullName);
  var rootDirectory = fso.GetParentFolderName(testDirectory);
  var sourceFile = fso.OpenTextFile(rootDirectory + "\\game.js", 1);
  var source = sourceFile.ReadAll();
  var appFile = fso.OpenTextFile(rootDirectory + "\\app.js", 1);
  var appSource = appFile.ReadAll();
  sourceFile.Close();
  appFile.Close();
  var passed = 0;

  eval(source);

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message);
    }
  }

  function assertEqual(actual, expected, message) {
    assert(actual === expected, message + " (expected " + expected + ", got " + actual + ")");
  }

  var startGameStep = PigsGame.startGame;
  var playCardStep = PigsGame.playCard;
  var playCardsStep = PigsGame.playCards;
  var discardHandStep = PigsGame.discardHand;

  function finishDealing(state) {
    while (state.dealing) {
      assert(PigsGame.drawNextCard(state).success, "pending card should be dealt");
    }
  }

  // Rule tests begin with the starting house (house-1) that a new game provides.
  PigsGame.startGame = function (options) {
    var state = startGameStep(options);
    finishDealing(state);
    return state;
  };
  PigsGame.playCard = function (state, cardId, targetId, boarIndex) {
    var result = playCardStep(state, cardId, targetId, boarIndex);
    finishDealing(state);
    return result;
  };
  PigsGame.playCards = function (state, cardIds, targetId) {
    var result = playCardsStep(state, cardIds, targetId);
    finishDealing(state);
    return result;
  };
  PigsGame.discardHand = function (state) {
    var result = discardHandStep(state);
    finishDealing(state);
    return result;
  };

  function createDeckWithTopCards(topCards) {
    var deck = [];
    var i;
    for (i = 0; i < 10; i += 1) {
      deck.push("brick");
    }
    for (i = topCards.length - 1; i >= 0; i -= 1) {
      deck.push(topCards[i]);
    }
    return deck;
  }

  function createFullDeckWithSafeTop() {
    var deck = PigsGame.createDeck();
    var card;
    var i;
    for (i = 0; i < PigsGame.handSize; i += 1) {
      card = deck[i];
      deck[i] = deck[deck.length - PigsGame.handSize + i];
      deck[deck.length - PigsGame.handSize + i] = card;
    }
    return deck;
  }

  function test(name, callback) {
    callback();
    passed += 1;
    WScript.Echo("PASS " + name);
  }

  test("creates the specified 61-card deck", function () {
    var deck = PigsGame.createDeck();
    var counts = {};
    var i;
    for (i = 0; i < deck.length; i += 1) {
      counts[deck[i].type] = (counts[deck[i].type] || 0) + 1;
    }
    assertEqual(deck.length, 61, "deck size");
    assertEqual(counts.hammer, 6, "hammer count");
    assertEqual(counts.house, 4, "house count");
    assertEqual(counts.straw, 11, "straw count");
    assertEqual(counts.stick, 9, "stick count");
    assertEqual(counts.brick, 8, "brick count");
    assertEqual(counts.pig, 8, "pig count");
    assertEqual(counts.wolf, 6, "wolf count");
    assertEqual(counts.kettle, 3, "kettle count");
    assertEqual(counts.chimney, 2, "chimney count");
    assertEqual(counts.feed, 4, "feed count");
  });

  test("browser interface script parses", function () {
    new Function(appSource);
  });

  test("deals the opening hand one card at a time and blocks actions until finished", function () {
    var state = startGameStep({
      deck: createDeckWithTopCards(["straw", "wolf", "pig", "stick", "straw"])
    });
    var deckSize = state.deck.length;
    assertEqual(state.hand.length, 1, "first card is dealt immediately");
    assert(state.dealing, "additional cards are pending");
    assert(!playCardStep(state, state.hand[0].id, state.houses[0].id).success,
      "cannot play during a deal");
    assert(!discardHandStep(state).success, "cannot discard during a deal");
    assert(!PigsGame.protectPig(state, state.houses[0].id).success, "cannot move pigs during a deal");
    assert(PigsGame.drawNextCard(state).success, "second card is dealt");
    assertEqual(state.hand.length, 2, "one card is added");
    assertEqual(state.deck.length, deckSize - 1, "one card leaves the deck");
    assertEqual(state.hand[1].type, "wolf", "wolf is dealt in deck order");
    assertEqual(state.wolvesDrawn, 1, "wolf is counted when drawn");
    state = PigsGame.restoreGame(state);
    assert(state.dealing, "an interrupted deal survives restore");
    assert(PigsGame.drawNextCard(state).success, "third card is dealt after restore");
    assertEqual(state.hand.length, 3, "third card added");
    assert(PigsGame.drawNextCard(state).success, "fourth card is dealt");
    assertEqual(state.hand.length, 4, "fourth card added");
    assert(PigsGame.drawNextCard(state).success, "fifth card is dealt");
    assertEqual(state.hand.length, PigsGame.handSize, "hand is full");
    assert(!state.dealing, "deal is finished");
    assert(!playCardStep(state, state.hand[0].id, state.houses[0].id).success,
      "wolf must still be played first");
    assert(!PigsGame.drawNextCard(state).success, "cannot draw an extra card");
  });

  test("playing cards does not draw replacements; discarding fills the hand and adds a wolf", function () {
    var state = startGameStep({
      deck: createDeckWithTopCards(["stick", "stick", "straw", "straw", "stick"])
    });
    var stickIds = [];
    var totalBefore;
    var i;
    finishDealing(state);
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "stick") {
        stickIds.push(state.hand[i].id);
      }
    }
    stickIds = stickIds.slice(0, 2);
    assert(playCardsStep(state, stickIds, state.houses[0].id).success, "batch plays");
    assertEqual(state.hand.length, 3, "playing does not draw a replacement");
    assert(!state.dealing, "playing does not start a deal");
    totalBefore = state.hand.length + state.deck.length;
    assert(PigsGame.discardHand(state).success, "whole hand is discarded");
    assertEqual(state.hand.length, PigsGame.handSize, "discard fills the hand");
    assertEqual(state.hand.length + state.deck.length, totalBefore + 1,
      "discarding adds one wolf to the deck");
    assert(!state.dealing, "deal is complete");
  });

  test("playing a card leaves the deck unchanged and the hand short until discard", function () {
    var types = ["house", "pig", "straw", "wolf"];
    var state;
    var deckSize;
    var i;
    var card;
    for (i = 0; i < types.length; i += 1) {
      state = startGameStep({
        deck: createDeckWithTopCards([types[i], "brick", "stick", "house"])
      });
      finishDealing(state);
      card = state.hand[0];
      deckSize = state.deck.length;
      assert(playCardStep(state, card.id, types[i] === "straw" ? state.houses[0].id : null).success,
        types[i] + " should play");
      assertEqual(state.hand.length, 4, "no immediate replacement for " + types[i]);
      assertEqual(state.deck.length, deckSize, "deck unchanged after " + types[i]);
      assert(!state.dealing, "no deal starts after " + types[i]);
    }
  });

  test("finishes an exhausted deal only after the final card is drawn", function () {
    var state = startGameStep({ deck: ["pig", "straw"] });
    assertEqual(state.status, "playing", "run remains active while a card is pending");
    assert(PigsGame.drawNextCard(state).success, "last card is dealt");
    assertEqual(state.status, "complete", "empty deck ends run after the last draw");
    state = startGameStep({ deck: ["wolf", "pig"] });
    assert(PigsGame.drawNextCard(state).success, "last wolf is dealt");
    assertEqual(state.status, "playing", "wolf must be resolved before ending");
    assert(!state.dealing, "no additional cards remain");
    assert(playCardStep(state, state.hand[1].id).success, "last wolf can be played");
    assertEqual(state.status, "complete", "empty deck ends without waiting for a nonexistent card");
  });

  test("starts with one empty house, three pigs, and a five-card hand", function () {
    var state = startGameStep({
      deck: createFullDeckWithSafeTop()
    });
    finishDealing(state);
    assertEqual(state.houses.length, 1, "starting houses");
    assertEqual(state.houses[0].slots.length, 0, "starting house is empty");
    assertEqual(state.score, 0, "starting house does not score a play");
    assertEqual(state.pigs, 3, "starting pigs");
    assertEqual(state.hand.length, PigsGame.handSize, "starting hand");
    assertEqual(state.deck.length, 56, "remaining deck");
    assertEqual(state.status, "playing", "run status");
  });

  test("restores game state and the random source needed to discard", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"])
    });
    var deckSize = state.deck.length;
    state.pigs = 1;
    state.houses[0].slots.push("stick");
    state.accessories.push({ id: "saved-kettle", type: "kettle", slots: ["brick"], scored: true });
    state.random = null;
    delete state.dealing;
    state = PigsGame.restoreGame(state);
    assertEqual(state.houses[0].slots[0], "stick", "house progress is preserved");
    assertEqual(state.pigs, 1, "saved pigs are not reset to the new starting count");
    assert(!state.dealing, "old saves do not start a new deal");
    assert(state.accessories[0].scored, "scored accessory is preserved");
    assertEqual(state.deck.length, deckSize, "deck is preserved");
    assert(PigsGame.discardHand(state).success, "restored game can shuffle its hand");
  });

  test("rejects malformed saved game data", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"])
    });
    var rejected = false;
    state.houses[0].hitPoints = null;
    try {
      PigsGame.restoreGame(state);
    } catch (error) {
      rejected = true;
    }
    assert(rejected, "invalid saved house should be rejected");
  });

  test("shuffles the entire hand and an added wolf into the deck, then draws a full hand", function () {
    var randomCalls = 0;
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"]),
      random: function () {
        randomCalls += 1;
        return 0.5;
      }
    });
    var originalHand = state.hand.slice(0);
    var deckBefore = state.deck.length;
    var totalBefore = state.hand.length + state.deck.length;
    var occurrences;
    var replacementCount = 0;
    var wasInHand;
    var i;
    var j;
    var result;

    result = PigsGame.discardHand(state);
    assert(result.success, "hand should be discarded");
    assertEqual(state.hand.length, 5, "refilled hand");
    assertEqual(state.deck.length, deckBefore + 1, "deck gains the added wolf after discard and refill");
    assertEqual(state.hand.length + state.deck.length, totalBefore + 1, "total cards plus the wolf");
    assert(randomCalls > 0, "discarded hand should be shuffled into the deck");
    for (i = 0; i < originalHand.length; i += 1) {
      occurrences = 0;
      for (j = 0; j < state.deck.length; j += 1) {
        if (state.deck[j].id === originalHand[i].id) {
          occurrences += 1;
        }
      }
      for (j = 0; j < state.hand.length; j += 1) {
        if (state.hand[j].id === originalHand[i].id) {
          occurrences += 1;
        }
      }
      assertEqual(occurrences, 1, "each discarded card remains in the game exactly once");
    }
    for (i = 0; i < state.hand.length; i += 1) {
      wasInHand = false;
      for (j = 0; j < originalHand.length; j += 1) {
        if (state.hand[i].id === originalHand[j].id) {
          wasInHand = true;
        }
      }
      if (!wasInHand) {
        replacementCount += 1;
      }
    }
    assert(replacementCount > 1, "the whole hand is replaced, not just one card");
  });

  test("rejects discarding the hand while a wolf is held", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["wolf", "pig", "brick", "house"])
    });
    var handBefore = state.hand.length;
    var deckBefore = state.deck.length;
    var handBeforeCards = state.hand.slice(0);
    var i;
    assert(!PigsGame.discardHand(state).success, "wolf blocks discarding the hand");
    assertEqual(state.hand.length, handBefore, "hand after rejected discards");
    assertEqual(state.deck.length, deckBefore, "deck after rejected discards");
    for (i = 0; i < handBefore; i += 1) {
      assertEqual(state.hand[i].id, handBeforeCards[i].id, "hand is unchanged");
    }
  });

  test("a wolf drawn after discarding must be played before discarding again", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"])
    });
    state.hand = [];
    state.deck = [{ id: "new-wolf", type: "wolf" }];
    assert(PigsGame.discardHand(state).success, "an empty hand can be discarded to draw a new one");
    assertEqual(state.hand.length, 2, "the deck wolf and the added wolf are drawn");
    assert(state.hand[0].type === "wolf" && state.hand[1].type === "wolf", "both drawn cards are wolves");
    assert(!PigsGame.discardHand(state).success, "held wolves block another discard");
  });

  test("hand discard draws every available card and rejects ended games", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"])
    });
    state.deck = [state.deck[0]];
    state.hand = state.hand.slice(0, 2);
    assert(PigsGame.discardHand(state).success, "remaining cards can be shuffled and drawn");
    assertEqual(state.hand.length, 4, "draw every card that is available");
    assertEqual(state.deck.length, 0, "deck is empty after the draw");
    state.status = "lost";
    assert(!PigsGame.discardHand(state).success, "cannot discard after the run ends");
  });

  test("rejects a mismatched material without changing the house", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["stick", "stick", "straw", "stick"])
    });
    var stickCard;
    var strawCard;
    var i;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "stick" && !stickCard) {
        stickCard = state.hand[i];
      } else if (state.hand[i].type === "straw") {
        strawCard = state.hand[i];
      }
    }
    result = PigsGame.playCard(state, stickCard.id, state.houses[0].id);
    assert(result.success, "first stick should play");
    assertEqual(state.hand.length, 4, "playing does not refill the hand");
    result = PigsGame.playCard(state, strawCard.id, state.houses[0].id);
    assert(!result.success, "mismatched straw should be rejected");
    assertEqual(state.houses[0].slots.length, 1, "house material count");
    assertEqual(state.houses[0].slots[0], "stick", "house material type");
  });

  test("scores a single straw and permanently builds the house", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "straw", "straw", "stick"])
    });
    var card = null;
    var i;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "straw") {
        card = state.hand[i];
        break;
      }
    }
    assert(card !== null, "straw card should be available");
    result = PigsGame.playCard(state, card.id, state.houses[0].id);
    assert(result.success, "straw card should play");

    assertEqual(state.score, state.playPoints, "building earns only play points until the house is cleared");
    assertEqual(state.houses[0].slots.length, 0, "cleared house");
    assertEqual(state.houses[0].builtMaterial, "straw", "built material");
    assertEqual(state.houses[0].hitPoints.length, 1, "straw house hitpoints");
    assert(state.houses[0].hitPoints[0], "straw hitpoint should be unused");
    state.hand.push({ id: "extra-straw", type: "straw" });
    result = PigsGame.playCard(state, "extra-straw", state.houses[0].id);
    assert(!result.success, "built house should reject additional materials");
  });

  test("plays matching material cards together and scores in one action", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["stick", "stick", "stick", "straw"])
    });
    var stickIds = [];
    var deckBefore = state.deck.length;
    var handSizeBefore = state.hand.length;
    var i;
    var j;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "stick") {
        stickIds.push(state.hand[i].id);
      }
    }
    stickIds = stickIds.slice(0, 2);

    result = PigsGame.playCards(state, stickIds, state.houses[0].id);
    assert(result.success, "two sticks should play together");
    assertEqual(state.score, state.playPoints, "batch stick score earns only play points");
    assertEqual(state.houses[0].slots.length, 0, "completed house slots");
    assertEqual(state.houses[0].builtMaterial, "stick", "built material");
    assertEqual(state.houses[0].hitPoints.length, 2, "stick house hitpoints");
    assertEqual(state.hand.length, handSizeBefore - stickIds.length, "playing does not refill the hand");
    for (i = 0; i < state.hand.length; i += 1) {
      for (j = 0; j < stickIds.length; j += 1) {
        assert(state.hand[i].id !== stickIds[j], "played stick cards should leave the hand");
      }
    }
    assertEqual(state.deck.length, deckBefore, "deck unchanged after batch");
  });

  test("rejects a matching batch that does not fit without changing state", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["stick", "stick", "stick", "stick"])
    });
    var stickIds = [];
    var i;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "stick") {
        stickIds.push(state.hand[i].id);
      }
    }
    result = PigsGame.playCards(state, stickIds.slice(0, 1), state.houses[0].id);
    assert(result.success, "first stick should play");
    assertEqual(state.houses[0].slots.length, 1, "filled slots");

    result = PigsGame.playCards(state, stickIds.slice(1, 4), state.houses[0].id);
    assert(!result.success, "overflowing batch should be rejected");
    assertEqual(state.houses[0].slots.length, 1, "slots after rejection");
    assertEqual(state.hand.length, 4, "hand after rejection");
  });

  test("rejects batches with different material types without changing state", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var strawId;
    var stickId;
    var i;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "straw") {
        strawId = state.hand[i].id;
      } else if (state.hand[i].type === "stick") {
        stickId = state.hand[i].id;
      }
    }
    result = PigsGame.playCards(state, [strawId, stickId], state.houses[0].id);
    assert(!result.success, "mixed materials should be rejected");
    assertEqual(state.houses[0].slots.length, 0, "house after rejection");
    assertEqual(state.hand.length, 5, "hand after rejection");
  });

  test("scores stick and brick houses at their variable costs", function () {
    var materials = ["stick", "brick"];
    var expectedCost = [2, 3];
    var m;
    var state;
    var i;
    var card;
    var result;
    var plays;

    for (m = 0; m < materials.length; m += 1) {
      state = PigsGame.startGame({
        deck: createDeckWithTopCards([
          materials[m], materials[m], materials[m], "straw"
        ])
      });
      plays = 0;
      while (plays < expectedCost[m]) {
        card = null;
        for (i = 0; i < state.hand.length; i += 1) {
          if (state.hand[i].type === materials[m]) {
            card = state.hand[i];
            break;
          }
        }
        assert(card !== null, materials[m] + " card should be available");
        result = PigsGame.playCard(state, card.id, state.houses[0].id);
        assert(result.success, materials[m] + " card should play");
        plays += 1;
      }
      assertEqual(state.score, state.playPoints, materials[m] + " build earns only play points");
      assertEqual(state.houses[0].builtMaterial, materials[m], materials[m] + " built material");
      assertEqual(state.houses[0].hitPoints.length, expectedCost[m],
        materials[m] + " house hitpoints");
      assert(state.houses[0].hitPoints[0], materials[m] + " hitpoints should start unused");
    }
  });

  test("consumes house hitpoints once and rejects invalid hitpoint requests", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["stick", "stick", "stick", "brick"])
    });
    var stickIds = [];
    var i;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "stick") {
        stickIds.push(state.hand[i].id);
      }
    }
    assert(PigsGame.playCards(state, stickIds.slice(0, 2), state.houses[0].id).success,
      "two sticks should build a house");
    result = PigsGame.consumeHitpoint(state, state.houses[0].id, 0);
    assert(result.success, "unused hitpoint should be consumed");
    assert(!state.houses[0].hitPoints[0], "consumed hitpoint should be marked used");
    assert(state.houses[0].hitPoints[1], "other hitpoint should remain unused");
    assert(!PigsGame.consumeHitpoint(state, state.houses[0].id, 0).success,
      "consumed hitpoint should not be consumed twice");
    assert(!PigsGame.consumeHitpoint(state, state.houses[0].id, 2).success,
      "out-of-range hitpoint should be rejected");
  });

  test("scores kettle with a brick and chimney with a stick and a brick", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["kettle", "chimney", "straw", "stick"])
    });
    var kettle;
    var chimney;
    var result;
    var i;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "kettle") {
        kettle = state.hand[i];
      } else if (state.hand[i].type === "chimney") {
        chimney = state.hand[i];
      }
    }
    assert(PigsGame.playCard(state, kettle.id).success, "kettle should be placed");
    assert(PigsGame.playCard(state, chimney.id).success, "chimney should be placed");
    assertEqual(state.accessories.length, 2, "placed accessories");
    assert(!PigsGame.attachAccessory(state, kettle.id, state.houses[0].id).success,
      "unscored accessories cannot be attached");

    state.hand.push(
      { id: "test-brick-1", type: "brick" },
      { id: "test-brick-2", type: "brick" },
      { id: "test-stick-1", type: "stick" },
      { id: "test-stick-2", type: "stick" }
    );
    assert(!PigsGame.playCards(state, ["test-stick-1"], kettle.id).success,
      "sticks cannot score a kettle");
    result = PigsGame.playCards(state, ["test-brick-1"], kettle.id);
    assert(result.success, "one brick should score a kettle");
    result = PigsGame.playCards(state, ["test-stick-1"], chimney.id);
    assert(result.success, "first stick should be accepted");
    assert(!state.accessories[1].scored, "one stick does not score a chimney");
    assert(!PigsGame.playCards(state, ["test-stick-2"], chimney.id).success,
      "a chimney takes only one stick");
    state = PigsGame.restoreGame(state);
    result = PigsGame.playCards(state, ["test-brick-2"], chimney.id);
    assert(result.success, "a brick should score a chimney holding a stick");
    assert(state.accessories[0].scored, "kettle should be scored");
    assert(state.accessories[1].scored, "chimney should be scored");
    assertEqual(state.score, state.playPoints, "accessories should not award points");
    assert(!PigsGame.attachAccessory(state, kettle.id, state.houses[0].id).success,
      "accessories require a built house");

    state.houses[0].builtMaterial = "straw";
    state.houses[0].hitPoints = [true];
    result = PigsGame.attachAccessory(state, kettle.id, state.houses[0].id);
    assert(result.success, "scored kettle should attach to a built house");
    assertEqual(state.houses[0].accessories[0], "kettle", "attached accessory");
    assertEqual(state.accessories.length, 1, "attached kettle leaves the table");
  });

  test("saved chimneys keep brick progress and accept sticks to finish", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["stick", "straw", "brick", "pig"])
    });
    var stick;
    var i;
    state.accessories.push({ id: "old-chimney", type: "chimney", slots: ["brick"], scored: false });
    state.accessories.push({ id: "old-scored", type: "chimney", slots: ["brick", "brick"], scored: true });
    state = PigsGame.restoreGame(state);
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "stick") {
        stick = state.hand[i];
      }
    }
    assert(PigsGame.playCard(state, stick.id, "old-chimney").success,
      "stick should finish the saved chimney");
    assert(state.accessories[0].scored, "partially paid chimney scores");
    assertEqual(state.accessories[0].slots[0], "brick", "previous brick is preserved");
    assertEqual(state.accessories[0].slots[1], "stick", "remaining cost uses a stick");
    assert(state.accessories[1].scored, "previously scored chimney is preserved");
    assert(PigsGame.restoreGame(state).accessories[0].scored, "mixed-material save remains loadable");
  });

  test("chimney needs one stick and one brick, added in either order", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["stick", "stick", "brick", "chimney", "pig"])
    });
    var sticks = [];
    var brick;
    var chimney;
    var i;
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "stick") {
        sticks.push(state.hand[i].id);
      } else if (state.hand[i].type === "brick") {
        brick = state.hand[i];
      } else if (state.hand[i].type === "chimney") {
        chimney = state.hand[i];
      }
    }
    assert(PigsGame.playCard(state, chimney.id).success, "chimney should be placed");
    assert(!PigsGame.playCards(state, sticks, chimney.id).success,
      "two sticks cannot score a chimney");
    assert(PigsGame.playCards(state, [sticks[0]], chimney.id).success, "one stick should be accepted");
    assert(!state.accessories[0].scored, "a stick alone does not score a chimney");
    assert(!PigsGame.playCards(state, [sticks[1]], chimney.id).success, "a second stick should be refused");
    assert(PigsGame.playCards(state, [brick.id], chimney.id).success, "a brick should finish the chimney");
    assert(state.accessories[0].scored, "chimney should be scored");
  });

  test("scores feed with straw and uses it once to turn a pig into a boar", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["feed", "straw", "brick", "stick"])
    });
    var feedId;
    var strawId;
    var brickId;
    var i;
    var discardBefore;
    var playBefore;
    var scoreBefore;
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "feed") {
        feedId = state.hand[i].id;
      } else if (state.hand[i].type === "straw") {
        strawId = state.hand[i].id;
      } else if (state.hand[i].type === "brick") {
        brickId = state.hand[i].id;
      }
    }
    assert(PigsGame.playCard(state, feedId).success, "feed should be placed");
    assert(!PigsGame.feedPig(state, feedId).success, "unscored feed cannot transform a pig");
    assert(!PigsGame.playCard(state, brickId, feedId).success, "brick cannot score feed");
    assertEqual(state.pigs, 3, "pigs remain after invalid actions");
    assert(PigsGame.playCard(state, strawId, feedId).success, "straw should score feed");
    assert(state.accessories[0].scored, "feed is scored");
    assertEqual(state.score, state.playPoints, "feed earns only play points until cleared");
    state.hand.push({ id: "extra-feed-straw", type: "straw" });
    assert(!PigsGame.playCard(state, "extra-feed-straw", feedId).success,
      "scored feed cannot score again");
    assertEqual(state.score, state.playPoints, "feed scores only once");
    state.houses[0].builtMaterial = "straw";
    assert(!PigsGame.attachAccessory(state, feedId, state.houses[0].id).success,
      "feed cannot attach to a house");
    discardBefore = state.discardCount;
    playBefore = state.playPoints;
    scoreBefore = state.score;
    assert(PigsGame.feedPig(state, feedId).success, "scored feed should transform pig");
    assert(state.playPoints > playBefore, "feeding a pig counts as a play in the streak");
    assertEqual(state.score - scoreBefore, state.playPoints - playBefore, "streak play is added to the score");
    assertEqual(state.pigs, 2, "one pig is consumed by transformation");
    assertEqual(state.boarHitPoints.length, 1, "boar is created");
    assertEqual(state.boarHitPoints[0], PigsGame.boarHitpoints, "new boar has full hitpoints");
    assertEqual(state.accessories.length, 0, "feed leaves the table");
    assertEqual(state.discardCount, discardBefore + 1, "feed is discarded");
    assert(!PigsGame.feedPig(state, feedId).success, "used feed cannot be reused");
  });

  test("scored feed restores one boar hitpoint and is consumed", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"])
    });
    var scoreBefore;
    var playBefore;
    state.hand = [];
    state.accessories.push({ id: "boar-feed", type: "feed", slots: ["straw"], scored: true });
    state.accessories.push({ id: "raw-feed", type: "feed", slots: [], scored: false });
    state.boarHitPoints = [1];
    assert(!PigsGame.feedBoar(state, 0, "raw-feed").success, "unscored feed cannot heal a boar");
    assert(!PigsGame.feedBoar(state, 3, "boar-feed").success, "missing boar cannot be fed");
    scoreBefore = state.score;
    playBefore = state.playPoints;
    assert(PigsGame.feedBoar(state, 0, "boar-feed").success, "scored feed should heal a boar");
    assertEqual(state.boarHitPoints[0], 2, "boar regains one hitpoint");
    assertEqual(state.accessories.length, 1, "only the used feed leaves the table");
    assert(state.playPoints > playBefore, "feeding a boar counts as a play");
    assertEqual(state.score - scoreBefore, state.playPoints - playBefore, "boar feeding awards no extra points");
    state.accessories.push({ id: "second-feed", type: "feed", slots: [], scored: true });
    assert(!PigsGame.feedBoar(state, 0, "second-feed").success, "full-health boar cannot be fed");
    assertEqual(state.boarHitPoints[0], 2, "boar hitpoints are capped at the maximum");
  });

  test("a hammer paid for with one stick can add or repair house hitpoints up to three", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["brick", "brick", "brick", "house"])
    });
    var house = state.houses[0];
    var playBefore;
    state.hand = [{ id: "stick-for-hammer", type: "stick" }];
    house.builtMaterial = "straw";
    house.slots = [];
    house.hitPoints = [true];
    state.accessories.push({ id: "raw-hammer", type: "hammer", slots: [], scored: false });
    state.accessories.push({ id: "scored-hammer", type: "hammer", slots: ["stick"], scored: true });
    state.accessories.push({ id: "second-hammer", type: "hammer", slots: ["stick"], scored: true });
    state.accessories.push({ id: "third-hammer", type: "hammer", slots: ["stick"], scored: true });
    state.accessories.push({ id: "fourth-hammer", type: "hammer", slots: ["stick"], scored: true });

    assert(!PigsGame.useHammer(state, "raw-hammer", house.id).success, "unscored hammer cannot be used");
    assert(PigsGame.playCards(state, ["stick-for-hammer"], "raw-hammer").success, "one stick should score a hammer");
    assertEqual(state.accessories[0].scored, true, "a completed hammer is scored");
    assert(!PigsGame.attachAccessory(state, "scored-hammer", house.id).success, "hammers cannot attach like kettles");

    playBefore = state.playPoints;
    assert(PigsGame.useHammer(state, "scored-hammer", house.id).success, "hammer should add a hitpoint");
    assertEqual(house.hitPoints.length, 2, "straw house gains a hitpoint");
    house.accessories = ["kettle"];
    assert(PigsGame.houseHasRoom(house), "reinforced straw house has room for a second item");
    house.accessories.push("chimney");
    assert(!PigsGame.houseHasRoom(house), "house is full at its hitpoint count");
    house.accessories = [];
    assert(state.playPoints > playBefore, "using a hammer counts as a play");
    assert(PigsGame.useHammer(state, "second-hammer", house.id).success, "hammer should add a third hitpoint");
    assertEqual(house.hitPoints.length, 3, "hitpoints are capped at three");
    assert(!PigsGame.useHammer(state, "third-hammer", house.id).success, "full house refuses an extra hammer");

    house.hitPoints[0] = false;
    assert(PigsGame.useHammer(state, "third-hammer", house.id).success, "hammer should repair a lost hitpoint");
    assertEqual(house.hitPoints[0], true, "lost hitpoint is repaired");
    assert(!PigsGame.useHammer(state, "fourth-hammer", house.id).success, "full house refuses repair with no losses");
  });

  test("a wolf played on a boar only hurts it when the coin lands tails", function () {
    var heads = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"]),
      random: function () { return 0.1; }
    });
    var tails = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"]),
      random: function () { return 0.9; }
    });

    heads.hand = [{ id: "wolf-heads", type: "wolf" }];
    heads.boarHitPoints = [2];
    assert(PigsGame.playCard(heads, "wolf-heads", null, 0).success, "wolf can be played on a boar");
    assertEqual(heads.boarHitPoints[0], 2, "heads leaves the boar unhurt");
    assertEqual(heads.hand.length, 0, "heads still uses up the wolf");

    tails.hand = [{ id: "wolf-tails", type: "wolf" }];
    tails.boarHitPoints = [2];
    assert(PigsGame.playCard(tails, "wolf-tails", null, 0).success, "wolf can be played on a boar");
    assertEqual(tails.boarHitPoints[0], 1, "tails costs the boar one hitpoint");
  });

  test("untargeted wolves cannot harm boars and targeted wolves deal 1 damage", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"]),
      random: function () { return 0.9; }
    });
    var result;
    state.accessories.push({ id: "ready-feed", type: "feed", slots: ["straw"], scored: true });
    state.hand.push({ id: "wolf-before-feed", type: "wolf" });
    assert(!PigsGame.feedPig(state, "ready-feed").success, "wolf blocks feeding");
    state.pigs = 1;
    state.boarHitPoints = [2];
    result = PigsGame.playCard(state, "wolf-before-feed");
    assert(result.success && result.wolfDestroyedCard, "taking a pig reports a destroyed card");
    assertEqual(state.pigs, 0, "exposed pig was taken");
    assertEqual(state.boarHitPoints.length, 1, "untargeted wolf cannot remove a boar");
    assertEqual(state.status, "playing", "boar keeps the run alive");
    assert(!PigsGame.feedPig(state, "ready-feed").success, "no exposed pig to feed");

    var scoreBeforeBoarHits = state.score;
    state.hand.push({ id: "wolf-against-boar", type: "wolf" });
    result = PigsGame.playCard(state, "wolf-against-boar", null, 0);
    assert(result.success && !result.wolfDestroyedCard, "first wolf hit leaves the boar alive");
    assertEqual(state.boarHitPoints[0], 1, "targeted wolf deals 1 damage to a boar");
    assertEqual(state.status, "playing", "run continues with a damaged boar");

    state.hand.push({ id: "second-wolf-against-boar", type: "wolf" });
    result = PigsGame.playCard(state, "second-wolf-against-boar", null, 0);
    assert(result.success && result.wolfDestroyedCard, "second wolf hit destroys the boar");
    assertEqual(state.boarHitPoints.length, 0, "destroyed boar leaves the table");
    assertEqual(state.score, scoreBeforeBoarHits, "wolves played on boars score no points");
    assertEqual(state.status, "lost", "losing the last boar with no pigs ends the run");
  });

  test("restores old boar counts and rejects invalid boar hitpoints", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "house"])
    });
    var rejected = false;
    delete state.boarHitPoints;
    state.boars = 2;
    PigsGame.restoreGame(state);
    assertEqual(state.boarHitPoints.length, 2, "old boar count migrates to boars");
    assertEqual(state.boarHitPoints[1], PigsGame.boarHitpoints, "migrated boars have full hitpoints");
    assertEqual(state.boars, undefined, "old boar count field is removed");
    state.accessories.push({ id: "saved-feed", type: "feed", slots: ["straw"], scored: true });
    PigsGame.restoreGame(state);
    assert(state.accessories[0].scored, "scored feed survives restore");
    state.boarHitPoints = [0];
    try {
      PigsGame.restoreGame(state);
    } catch (error) {
      rejected = true;
    }
    assert(rejected, "boars with no hitpoints are rejected");
  });

  test("wolves damage houses and expose protected pigs when a house is destroyed", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];
    var firstWolf = { id: "test-wolf-1", type: "wolf" };
    var secondWolf = { id: "test-wolf-2", type: "wolf" };
    var result;

    house.builtMaterial = "stick";
    house.hitPoints = [true, true];
    house.protectedPigs = 1;
    house.accessories = ["kettle"];
    state.pigs = 0;
    state.hand.push(firstWolf, secondWolf);

    result = PigsGame.playCard(state, firstWolf.id, house.id);
    assert(result.success, "wolf should damage a built house");
    assert(!result.wolfDestroyedCard, "nonfatal damage does not destroy a card");
    assertEqual(house.hitPoints[0], false, "one hitpoint should be used");
    assertEqual(house.hitPoints[1], true, "one hitpoint should remain");
    assertEqual(state.pigs, 0, "protected pig stays safe until destruction");

    result = PigsGame.playCard(state, secondWolf.id, house.id);
    assert(result.success, "wolf should destroy the house on its last hitpoint");
    assert(result.wolfDestroyedCard, "destroyed house reports a destroyed card");
    assertEqual(state.houses.length, 0, "destroyed house leaves the board");
    assertEqual(state.pigs, 1, "protected pig becomes exposed");
    assertEqual(state.score, state.playPoints, "destroying a house does not roll back its score");
  });

  test("wins when a wolf attacks a house with a kettle and chimney", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];
    var wolf = { id: "winning-wolf", type: "wolf" };
    var result;

    house.builtMaterial = "brick";
    house.hitPoints = [true, true, true];
    house.protectedPigs = 1;
    state.score = 4;
    state.accessories = [
      { id: "scored-kettle", type: "kettle", slots: ["brick"], scored: true },
      { id: "scored-chimney", type: "chimney", slots: ["stick", "stick"], scored: true }
    ];
    assert(PigsGame.attachAccessory(state, "scored-kettle", house.id).success,
      "scored kettle should attach");
    assert(PigsGame.attachAccessory(state, "scored-chimney", house.id).success,
      "scored chimney should attach");
    state.hand.push(wolf);

    result = PigsGame.playCard(state, wolf.id, house.id);
    assert(result.success, "wolf attack should be accepted");
    assert(!result.wolfDestroyedCard, "winning attack does not destroy a card");
    assertEqual(state.status, "won", "game status");
    assertEqual(state.finalScore, state.score, "final score includes the played wolf");
    assertEqual(state.houses[0], house, "winning house remains intact");
    assertEqual(house.hitPoints[0], true, "winning attack does not damage the house");
  });

  test("wolves cannot attack a built house without a pig inside", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];
    var wolf = { id: "empty-house-wolf", type: "wolf" };

    house.builtMaterial = "straw";
    house.hitPoints = [true];
    house.protectedPigs = 0;
    state.hand.push(wolf);

    assert(!PigsGame.playCard(state, wolf.id, house.id).success,
      "wolf should be rejected for a house with no pig");
    assertEqual(house.hitPoints[0], true, "rejected wolf does not damage the house");
    assertEqual(state.hand[state.hand.length - 1].id, wolf.id, "rejected wolf stays in hand");
  });

  test("accessories on different houses do not trigger victory", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];
    house.builtMaterial = "stick";
    house.hitPoints = [true, true];
    house.protectedPigs = 1;
    house.accessories = ["chimney"];
    state.houses.push({
      id: "other-house",
      slots: [],
      builtMaterial: "straw",
      hitPoints: [true],
      protectedPigs: 1,
      accessories: ["kettle"]
    });
    state.hand.push({ id: "test-wolf-split", type: "wolf" });

    assert(PigsGame.playCard(state, "test-wolf-split", house.id).success,
      "wolf should attack the house");
    assertEqual(state.status, "playing", "split accessories do not win");
    assertEqual(house.hitPoints[0], false, "normal attack damages the house");
  });

  test("adds houses and gains a pig when those cards are played", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["pig", "house", "straw", "stick", "straw"])
    });
    var houseCard;
    var pigCard;
    var i;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "house") {
        houseCard = state.hand[i];
      } else if (state.hand[i].type === "pig") {
        pigCard = state.hand[i];
      }
    }
    assert(PigsGame.playCard(state, houseCard.id).success, "house should play");
    assertEqual(state.houses.length, 2, "board houses");
    assert(PigsGame.playCard(state, pigCard.id).success, "pig should play");
    assertEqual(state.pigs, 4, "pig lives");
  });

  test("puts a drawn wolf in hand and requires it to be played first", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "straw", "straw", "wolf"])
    });
    var wolfCard;
    var strawCard;
    var result;
    var i;

    state.pigs = 1;
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "wolf") {
        wolfCard = state.hand[i];
      } else if (state.hand[i].type === "straw") {
        strawCard = state.hand[i];
      }
    }
    assert(wolfCard !== null && wolfCard !== undefined, "wolf should be in hand");
    assertEqual(state.wolvesDrawn, 1, "wolves drawn");
    assertEqual(state.pigs, 1, "pigs before playing wolf");
    state.houses[0].builtMaterial = "straw";
    state.houses[0].hitPoints = [true];
    result = PigsGame.protectPig(state, state.houses[0].id);
    assert(!result.success, "pigs cannot be protected before the wolf is played");
    assertEqual(state.pigs, 1, "pig count after blocked protection");
    result = PigsGame.playCard(state, strawCard.id, state.houses[0].id);
    assert(!result.success, "other cards should be blocked while a wolf is held");
    result = PigsGame.playCards(state, [strawCard.id], state.houses[0].id);
    assert(!result.success, "material batches should be blocked while a wolf is held");
    assertEqual(state.houses[0].slots.length, 0, "house after blocked play");
    result = PigsGame.playCard(state, wolfCard.id);
    assert(result.success, "wolf should play");
    assert(result.wolfDestroyedCard, "losing the final pig reports a destroyed card");
    assertEqual(state.pigs, 0, "remaining pigs");
    assertEqual(state.status, "lost", "run status");
  });

  test("a wolf removes one pig and continues while another remains", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["wolf", "pig", "straw", "straw", "straw", "straw"])
    });
    var wolfCard;
    var i;
    var result;

    assertEqual(state.wolvesDrawn, 1, "wolves drawn");
    assertEqual(state.pigs, 3, "pigs before wolf is played");
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "wolf") {
        wolfCard = state.hand[i];
      }
    }
    assert(wolfCard !== null && wolfCard !== undefined, "wolf should be in hand");
    result = PigsGame.playCard(state, wolfCard.id);
    assert(result.success, "wolf should play");
    assertEqual(state.pigs, 2, "remaining exposed pigs");
    assertEqual(state.status, "playing", "run status");
  });

  test("moves a pig into a scored house and keeps it safe from wolves", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["wolf", "pig", "straw", "straw", "brick"])
    });
    var pigCard;
    var strawIds = [];
    var brickCard;
    var wolfResult = null;
    var i;
    var result;

    state.pigs = 2;
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "wolf") {
        wolfResult = PigsGame.playCard(state, state.hand[i].id);
        break;
      }
    }
    assert(wolfResult && wolfResult.success, "opening wolf should play");
    assertEqual(state.pigs, 1, "wolf removes one exposed pig");
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "pig") {
        pigCard = state.hand[i];
      }
    }
    assert(PigsGame.playCard(state, pigCard.id).success, "pig card should add a life");
    assertEqual(state.pigs, 2, "pig card adds an exposed pig");

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "straw") {
        strawIds.push(state.hand[i].id);
      }
    }
    assertEqual(strawIds.length, 2, "straw cards available");
    result = PigsGame.protectPig(state, state.houses[0].id);
    assert(!result.success, "unscored house should not protect a pig");
    assert(PigsGame.playCards(state, strawIds.slice(0, 1), state.houses[0].id).success,
      "straw house should score");
    assertEqual(state.houses[0].builtMaterial, "straw", "built material");
    assertEqual(state.pigs, 2, "exposed pigs before protection");

    result = PigsGame.protectPig(state, state.houses[0].id);
    assert(result.success, "scored house should protect a pig");
    assertEqual(state.pigs, 1, "one exposed pig remains after protection");
    assertEqual(state.houses[0].protectedPigs, 1, "protected pigs");
    result = PigsGame.protectPig(state, state.houses[0].id);
    assert(!result.success, "house should not protect a second pig");

    state.houses.push({
      id: "house-2",
      slots: [],
      builtMaterial: null,
      hitPoints: [],
      protectedPigs: 0
    });
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "brick") {
        brickCard = state.hand[i];
        break;
      }
    }
    assert(PigsGame.playCard(state, brickCard.id, "house-2").success,
      "brick should play on a separate unfinished house");
    assertEqual(state.status, "playing", "protected pig keeps run alive");
  });

  test("houses hold only as many pigs and accessories as their material allows", function () {
    var state = PigsGame.startGame({
      deck: ["straw", "stick", "straw", "stick", "straw", "stick", "straw", "stick"]
    });
    var house = state.houses[0];

    house.builtMaterial = "brick";
    house.hitPoints = [true, true, true];
    state.pigs = 3;
    state.accessories.push({ id: "kettle-1", type: "kettle", scored: true, slots: [] });
    state.accessories.push({ id: "chimney-1", type: "chimney", scored: true, slots: [] });
    assert(PigsGame.protectPig(state, house.id).success, "first pig should fit");
    assert(PigsGame.protectPig(state, house.id).success, "second pig should fit");
    assert(PigsGame.attachAccessory(state, "kettle-1", house.id).success, "accessory should fit");
    assert(!PigsGame.protectPig(state, house.id).success, "brick house should reject a fourth occupant");
    assert(!PigsGame.attachAccessory(state, "chimney-1", house.id).success, "brick house should reject an accessory");
    assertEqual(state.pigs, 1, "rejected pig stays exposed");
    assertEqual(state.accessories.length, 1, "rejected accessory stays on the table");
  });

  test("a pig in hand can be played straight into a built house with room", function () {
    var state = PigsGame.startGame({
      deck: ["straw", "stick", "straw", "stick", "straw", "stick"]
    });
    var house = state.houses[0];
    var playBefore;
    var pigsBefore;

    house.builtMaterial = "straw";
    house.hitPoints = [true];
    state.hand = [{ id: "pig-hand-1", type: "pig" }, { id: "pig-hand-2", type: "pig" }];
    playBefore = state.playPoints;
    pigsBefore = state.pigs;

    assert(PigsGame.playCard(state, "pig-hand-1", house.id).success, "pig should enter a built house");
    assertEqual(house.protectedPigs, 1, "pig is protected inside the house");
    assertEqual(state.pigs, pigsBefore, "a hand pig does not become an exposed pig");
    assertEqual(state.hand.length, 1, "played pig leaves the hand");
    assert(state.playPoints > playBefore, "playing a pig into a house counts as a play");
    assert(!PigsGame.playCard(state, "pig-hand-2", house.id).success, "full straw house rejects a second pig");
    assertEqual(state.hand.length, 1, "rejected pig stays in hand");
  });

  test("a hand pig cannot be played into an unbuilt house", function () {
    var state = PigsGame.startGame({
      deck: ["straw", "stick", "straw", "stick", "straw", "stick"]
    });
    state.hand = [{ id: "pig-hand", type: "pig" }];

    assert(!PigsGame.playCard(state, "pig-hand", state.houses[0].id).success,
      "unbuilt house should refuse a hand pig");
    assertEqual(state.hand.length, 1, "refused pig stays in hand");
  });

  test("clearing a scored item awards its points once and removes what it held", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];

    house.builtMaterial = "stick";
    house.hitPoints = [true, true];
    house.protectedPigs = 1;
    house.accessories = ["kettle"];
    state.pigs = 2;
    state.accessories.push({ id: "scored-feed", type: "feed", slots: ["straw"], scored: true });

    assert(!PigsGame.clearScoredItem(state, "missing").success, "unknown items cannot be cleared");
    assert(PigsGame.clearScoredItem(state, house.id).success, "built house should clear");
    assertEqual(state.score, 6, "stick house pays 5 and clearing counts as a play worth 1");
    assertEqual(state.houses.length, 0, "cleared house leaves the table");
    assertEqual(state.pigs, 2, "protected pig is scored rather than exposed");
    assert(PigsGame.clearScoredItem(state, "scored-feed").success, "scored feed should clear");
    assertEqual(state.score, 9, "feed pays one point and counts as the second play worth 2");
    assertEqual(state.playPoints, 3, "clearing items adds to the play counter");
    assertEqual(state.accessories.length, 0, "feed leaves the table");
    assert(!PigsGame.clearScoredItem(state, "scored-feed").success, "cleared feed cannot clear again");
  });

  test("clearing the last pig places new pigs up to the table limit", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];
    var i;

    house.builtMaterial = "straw";
    house.hitPoints = [true];
    house.protectedPigs = 1;
    state.pigs = 0;
    for (i = 0; i < 4; i += 1) {
      state.accessories.push({ id: "feed-" + i, type: "feed", slots: ["straw"], scored: true });
    }
    assert(PigsGame.clearScoredItem(state, house.id).success, "house with the last pig should clear");
    assertEqual(state.status, "playing", "run continues after the last pig is scored");
    assertEqual(state.pigs, 2, "new pigs are capped by the table limit");
    assertEqual(PigsGame.tableCardCount(state), 6, "table holds no more than the limit");
  });

  test("pigs and accessories in a cleared house are worth points", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];

    house.builtMaterial = "brick";
    house.hitPoints = [true, true, true];
    house.protectedPigs = 3;
    house.accessories = ["kettle", "chimney"];
    assertEqual(PigsGame.houseClearValue(house), 3 + 3 * 2 + 2 * 1, "brick house with contents");
    house.prepaid = true;
    assertEqual(PigsGame.houseClearValue(house), 3 * 2 + 2 * 1, "prepaid house pays only contents");
  });

  test("an empty built house cannot be cleared for points", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];

    house.builtMaterial = "straw";
    house.hitPoints = [true];
    assert(!PigsGame.clearScoredItem(state, house.id).success, "empty house should not clear");
    assertEqual(state.score, 0, "empty house pays nothing");
    assertEqual(state.houses.length, 1, "empty house stays on the table");
    house.protectedPigs = 1;
    assert(PigsGame.clearScoredItem(state, house.id).success, "house with a pig should clear");
  });

  test("loose scored chimneys pay 2 when cleared and loose kettles pay nothing", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });

    state.accessories.push({ id: "scored-chimney", type: "chimney", slots: [], scored: true });
    state.accessories.push({ id: "scored-kettle", type: "kettle", slots: [], scored: true });
    assert(PigsGame.clearScoredItem(state, "scored-chimney").success, "scored chimney should clear");
    assertEqual(state.score, 3, "loose chimney pays 2 and counts as a play worth 1");
    assert(PigsGame.clearScoredItem(state, "scored-kettle").success, "scored kettle should clear");
    assertEqual(state.score, 5, "loose kettle pays nothing but still counts as a play worth 2");
  });

  test("each card played is worth one more point than the last until the hand is discarded", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["pig", "pig", "pig", "pig"])
    });

    state.hand = [{ id: "p1", type: "pig" }, { id: "p2", type: "pig" }];
    assert(PigsGame.playCard(state, "p1").success, "first pig should play");
    assert(PigsGame.playCard(state, "p2").success, "second pig should play");
    assertEqual(state.playPoints, 3, "cards are worth 1 and then 2 points");
    assertEqual(state.score, 3, "play points add to the score");

    assert(PigsGame.discardHand(state).success, "hand should be discarded");
    assertEqual(state.playPoints, 0, "discarding resets the play counter");
    assertEqual(state.score, 3, "discarding keeps points already earned");

    state.pigs = 0;
    state.hand = [{ id: "p3", type: "pig" }];
    assert(PigsGame.playCard(state, "p3").success, "pig after discard should play");
    assertEqual(state.playPoints, 1, "the streak starts again at 1 point");
  });

  test("older saves without a play counter load with it set to zero", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });

    delete state.playPoints;
    delete state.cardsSinceDiscard;
    state = PigsGame.restoreGame(state);
    assertEqual(state.playPoints, 0, "missing play points default to zero");
    assertEqual(state.cardsSinceDiscard, 0, "missing card streak defaults to zero");
  });

  test("older saves do not pay again for houses and feed they already scored", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });

    state.houses[0].builtMaterial = "brick";
    state.houses[0].hitPoints = [true, true, true];
    state.accessories.push({ id: "old-feed", type: "feed", slots: ["straw"], scored: true });
    state.score = 4;
    delete state.pointsOnClear;
    state = PigsGame.restoreGame(state);

    assert(PigsGame.clearScoredItem(state, state.houses[0].id).success, "old house should clear");
    assert(PigsGame.clearScoredItem(state, "old-feed").success, "old feed should clear");
    assertEqual(state.score, 7, "saved points are not paid again; each clear still counts as a play (1 + 2)");
  });

  test("a full table blocks new table cards but still accepts materials for houses", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "stick", "brick", "pig"])
    });
    var house = state.houses[0];

    state.pigs = 3;
    state.accessories.push({ id: "loose-kettle", type: "kettle", slots: [], scored: false });
    state.accessories.push({ id: "loose-chimney", type: "chimney", slots: [], scored: false });
    state.hand.push({ id: "table-house", type: "house" });
    state.hand.push({ id: "table-pig", type: "pig" });
    state.hand.push({ id: "table-straw", type: "straw" });
    assertEqual(PigsGame.tableCardCount(state), PigsGame.tableLimit, "table is full");
    assert(!PigsGame.playCard(state, "table-house").success, "full table rejects a house");
    assert(!PigsGame.playCard(state, "table-pig").success, "full table rejects a pig");
    assert(PigsGame.playCard(state, "table-straw", house.id).success,
      "materials still go onto an existing house");
    assertEqual(house.builtMaterial, "straw", "straw house built");
    house.protectedPigs = 1;
    assert(PigsGame.clearScoredItem(state, house.id).success, "built house should clear");
    assert(PigsGame.playCard(state, "table-house").success, "clearing frees room for a house");
  });


  test("resolves wolves before ending a run with an empty deck", function () {
    var state = PigsGame.startGame({
      deck: ["straw", "pig", "brick", "stick", "wolf"]
    });
    var wolfCard = null;
    var i;

    assertEqual(state.deck.length, 0, "deal empties the deck");
    assertEqual(state.status, "playing", "run waits for wolf");
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "wolf") {
        wolfCard = state.hand[i];
      }
    }
    assert(wolfCard !== null && wolfCard !== undefined, "wolf should be in hand");
    assert(PigsGame.playCard(state, wolfCard.id).success, "wolf should play");
    assertEqual(state.status, "complete", "run ends after wolf is resolved");
  });

  test("ends with the final score when the deck empties", function () {
    var state = PigsGame.startGame({
      deck: ["straw", "stick", "brick", "pig"]
    });
    assertEqual(state.status, "complete", "run status");
    assertEqual(state.finalScore, 0, "final score");
  });

  WScript.Echo("Passed " + passed + " game tests.");
}());
