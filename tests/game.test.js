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
    for (i = 0; i < 4; i += 1) {
      card = deck[i];
      deck[i] = deck[36 + i];
      deck[36 + i] = card;
    }
    return deck;
  }

  function test(name, callback) {
    callback();
    passed += 1;
    WScript.Echo("PASS " + name);
  }

  test("creates the specified 40-card deck", function () {
    var deck = PigsGame.createDeck();
    var counts = {};
    var i;
    for (i = 0; i < deck.length; i += 1) {
      counts[deck[i].type] = (counts[deck[i].type] || 0) + 1;
    }
    assertEqual(deck.length, 40, "deck size");
    assertEqual(counts.house, 4, "house count");
    assertEqual(counts.straw, 10, "straw count");
    assertEqual(counts.stick, 8, "stick count");
    assertEqual(counts.brick, 6, "brick count");
    assertEqual(counts.pig, 8, "pig count");
    assertEqual(counts.wolf, 4, "wolf count");
  });

  test("browser interface script parses", function () {
    new Function(appSource);
  });

  test("starts with one house, one pig, and a four-card hand", function () {
    var state = PigsGame.startGame({
      deck: createFullDeckWithSafeTop()
    });
    assertEqual(state.houses.length, 1, "starting houses");
    assertEqual(state.pigs, 1, "starting pigs");
    assertEqual(state.hand.length, 4, "starting hand");
    assertEqual(state.deck.length, 36, "remaining deck");
    assertEqual(state.status, "playing", "run status");
  });

  test("rejects a mismatched material without changing the house", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "straw", "straw", "stick"])
    });
    var strawCard;
    var stickCard;
    var i;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "straw" && !strawCard) {
        strawCard = state.hand[i];
      } else if (state.hand[i].type === "stick") {
        stickCard = state.hand[i];
      }
    }
    result = PigsGame.playCard(state, strawCard.id, state.houses[0].id);
    assert(result.success, "first straw should play");
    assertEqual(state.hand.length, 4, "refilled hand");
    result = PigsGame.playCard(state, stickCard.id, state.houses[0].id);
    assert(!result.success, "mismatched stick should be rejected");
    assertEqual(state.houses[0].slots.length, 1, "house material count");
    assertEqual(state.houses[0].slots[0], "straw", "house material type");
  });

  test("scores three matching resources and clears the house for reuse", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "straw", "straw", "stick"])
    });
    var plays = 0;
    var i;
    var card;
    var result;

    while (plays < 3) {
      card = null;
      for (i = 0; i < state.hand.length; i += 1) {
        if (state.hand[i].type === "straw") {
          card = state.hand[i];
          break;
        }
      }
      assert(card !== null, "straw card should be available");
      result = PigsGame.playCard(state, card.id, state.houses[0].id);
      assert(result.success, "straw card should play");
      plays += 1;
    }

    assertEqual(state.score, 1, "straw score");
    assertEqual(state.houses[0].slots.length, 0, "cleared house");
    assertEqual(state.houses[0].scoredCount, 1, "completed house count");
  });

  test("scores stick and brick houses at their specified values", function () {
    var materials = ["stick", "brick"];
    var expected = [2, 4];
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
      while (plays < 3) {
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
      assertEqual(state.score, expected[m], materials[m] + " score");
    }
  });

  test("adds houses and gains a pig when those cards are played", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["pig", "house", "straw", "stick"])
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
    assertEqual(state.pigs, 2, "pig lives");
  });

  test("loses the last pig when a wolf is drawn", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["straw", "straw", "straw", "straw", "wolf"])
    });
    var card = state.hand[0];
    var result = PigsGame.playCard(state, card.id, state.houses[0].id);
    assert(result.success, "played card should succeed");
    assertEqual(state.pigs, 0, "remaining pigs");
    assertEqual(state.wolvesDrawn, 1, "wolves drawn");
    assertEqual(state.status, "lost", "run status");
  });

  test("a wolf removes one pig and continues while another remains", function () {
    var state = PigsGame.startGame({
      deck: createDeckWithTopCards(["pig", "straw", "straw", "straw", "wolf"])
    });
    var pigCard;
    var i;
    var result;

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "pig") {
        pigCard = state.hand[i];
      }
    }
    assert(PigsGame.playCard(state, pigCard.id).success, "pig should play");
    assertEqual(state.pigs, 1, "remaining pigs");
    assertEqual(state.wolvesDrawn, 1, "wolves drawn");
    assertEqual(state.status, "playing", "run status");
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
