(function (root) {
  "use strict";

  var CARD_TYPES = ["house", "straw", "stick", "brick", "pig", "wolf"];
  var POINTS = { straw: 1, stick: 2, brick: 4 };
  var CARD_NAMES = {
    house: "House",
    straw: "Straw",
    stick: "Sticks",
    brick: "Bricks",
    pig: "Pig",
    wolf: "Wolf"
  };
  var CARD_IMAGES = {
    house: "cards/pigs_card_house.png",
    straw: "cards/pigs_card_straw.png",
    stick: "cards/pigs_card_stick.png",
    brick: "cards/pigs_card_brick.png",
    pig: "cards/pigs_card_pig.png",
    wolf: "cards/pigs_card_wolf.png"
  };

  function makeCard(type, id) {
    return { id: id, type: type };
  }

  function createDeck() {
    var counts = [
      ["house", 4],
      ["straw", 10],
      ["stick", 8],
      ["brick", 6],
      ["pig", 8],
      ["wolf", 4]
    ];
    var deck = [];
    var i;
    var j;
    var id = 0;

    for (i = 0; i < counts.length; i += 1) {
      for (j = 0; j < counts[i][1]; j += 1) {
        deck.push(makeCard(counts[i][0], counts[i][0] + "-" + id));
        id += 1;
      }
    }

    return deck;
  }

  function shuffle(deck, random) {
    var i;
    var j;
    var card;

    for (i = deck.length - 1; i > 0; i -= 1) {
      j = Math.floor(random() * (i + 1));
      card = deck[i];
      deck[i] = deck[j];
      deck[j] = card;
    }

    return deck;
  }

  function copyDeck(deck) {
    var copy = [];
    var card;
    var type;
    var i;
    var validType;
    var j;

    for (i = 0; i < deck.length; i += 1) {
      card = deck[i];
      type = typeof card === "string" ? card : card.type;
      validType = false;
      for (j = 0; j < CARD_TYPES.length; j += 1) {
        if (CARD_TYPES[j] === type) {
          validType = true;
          break;
        }
      }
      if (!validType) {
        throw new Error("Unknown card type in deck: " + type);
      }
      copy.push(makeCard(type, type + "-" + i));
    }

    return copy;
  }

  function createHouse(id) {
    return { id: id, slots: [], scoredCount: 0 };
  }

  function finish(state, status, message) {
    state.status = status;
    state.finalScore = state.score;
    state.lastMessage = message;
  }

  function refillHand(state) {
    var card;

    while (state.status === "playing" && state.hand.length < 4 && state.deck.length > 0) {
      card = state.deck.pop();
      if (card.type === "wolf") {
        state.discardCount += 1;
        state.wolvesDrawn += 1;
        state.pigs -= 1;
        if (state.pigs <= 0) {
          state.pigs = 0;
          finish(state, "lost", "A wolf took your last pig. Your run is over.");
        } else {
          state.lastMessage = "A wolf was drawn. You lost one pig.";
        }
      } else {
        state.hand.push(card);
      }
    }

    if (state.status === "playing" && state.deck.length === 0) {
      finish(state, "complete", "The deck is empty. Your final score is " + state.score + ".");
    }
  }

  function startGame(options) {
    var random = options && options.random ? options.random : Math.random;
    var deck = options && options.deck ? copyDeck(options.deck) : shuffle(createDeck(), random);
    var state = {
      deck: deck,
      hand: [],
      houses: [createHouse("house-0")],
      pigs: 1,
      score: 0,
      finalScore: null,
      status: "playing",
      discardCount: 0,
      wolvesDrawn: 0,
      nextHouseNumber: 1,
      lastMessage: "Choose a card from your hand."
    };

    refillHand(state);
    return state;
  }

  function findHouse(state, houseId) {
    var i;
    for (i = 0; i < state.houses.length; i += 1) {
      if (state.houses[i].id === houseId) {
        return state.houses[i];
      }
    }
    return null;
  }

  function playCard(state, cardId, houseId) {
    var handIndex = -1;
    var card;
    var house;
    var i;
    var message;
    var completedResource;

    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }

    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].id === cardId) {
        handIndex = i;
        break;
      }
    }
    if (handIndex < 0) {
      return { success: false, error: "That card is no longer in your hand." };
    }

    card = state.hand[handIndex];
    if (card.type === "wolf") {
      return { success: false, error: "Wolves are resolved as soon as they are drawn." };
    }

    if (card.type === "house") {
      state.hand.splice(handIndex, 1);
      house = createHouse("house-" + state.nextHouseNumber);
      state.nextHouseNumber += 1;
      state.houses.push(house);
      message = "You added a new house to the table.";
    } else if (card.type === "pig") {
      state.hand.splice(handIndex, 1);
      state.pigs += 1;
      state.discardCount += 1;
      message = "You played a pig and gained one life.";
    } else {
      house = findHouse(state, houseId);
      if (!house) {
        return { success: false, error: "Choose a house before playing a material." };
      }
      if (house.slots.length >= 3) {
        return { success: false, error: "That house is already full." };
      }
      if (house.slots.length > 0 && house.slots[0] !== card.type) {
        return {
          success: false,
          error: "A house needs three matching materials. Choose another house or card."
        };
      }

      state.hand.splice(handIndex, 1);
      house.slots.push(card.type);
      message = CARD_NAMES[card.type] + " added to the house.";

      if (house.slots.length === 3) {
        completedResource = house.slots[0];
        state.score += POINTS[completedResource];
        state.discardCount += 3;
        house.slots = [];
        house.scoredCount += 1;
        message = CARD_NAMES[completedResource] + " house scored +" +
          POINTS[completedResource] + " point" +
          (POINTS[completedResource] === 1 ? "" : "s") + ". The house is ready to build again.";
      }
    }

    state.lastMessage = message;
    refillHand(state);
    return { success: true, message: state.lastMessage };
  }

  root.PigsGame = {
    cardImages: CARD_IMAGES,
    cardNames: CARD_NAMES,
    createDeck: createDeck,
    playCard: playCard,
    points: POINTS,
    startGame: startGame
  };
}(typeof window !== "undefined" ? window : this));
