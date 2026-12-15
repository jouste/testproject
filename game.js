(function (root) {
  "use strict";

  var CARD_TYPES = ["house", "straw", "stick", "brick", "pig", "wolf", "kettle", "chimney", "feed", "hammer"];
  var HAND_SIZE = 5;
  var HOUSE_COSTS = { straw: 1, stick: 2, brick: 3 };
  var POINTS = { straw: 1, stick: 2, brick: 3 };
  var PIG_POINTS = 2;
  var ACCESSORY_POINTS = 1;
  var LOOSE_CHIMNEY_POINTS = 2;
  var HITPOINTS = { straw: 1, stick: 2, brick: 3 };
  var BOAR_HITPOINTS = 2;
  var MAX_HOUSE_HITPOINTS = 3;
  var TABLE_LIMIT = 6;
  var TABLE_FULL_MESSAGE = "The table is full. Clear a scored item to make room.";
  var ACCESSORY_RECIPES = {
    kettle: { brick: 1 },
    chimney: { stick: 1, brick: 1 },
    feed: { straw: 1 },
    hammer: { stick: 1 }
  };
  var MATERIAL_ORDER = ["straw", "stick", "brick"];
  var MATERIAL_NAMES = { straw: "straw", stick: "stick", brick: "brick" };
  var CARD_NAMES = {
    house: "House",
    straw: "Straw",
    stick: "Sticks",
    brick: "Bricks",
    pig: "Pig",
    wolf: "Wolf",
    kettle: "Kettle",
    chimney: "Chimney",
    feed: "Feed",
    hammer: "Hammer"
  };
  var CARD_IMAGES = {
    house: "cards/pigs_card_house.png",
    houseStraw: "cards/pigs_card_house_straw.png",
    houseStick: "cards/pigs_card_house_stick.png",
    houseBrick: "cards/pigs_card_house_brick.png",
    houseStrawScored: "cards/pigs_card_house_straw_scored.png",
    houseStickScored: "cards/pigs_card_house_stick_scored.png",
    houseBrickScored: "cards/pigs_card_house_brick_scored.png",
    straw: "cards/pigs_card_straw.png",
    stick: "cards/pigs_card_stick.png",
    brick: "cards/pigs_card_brick.png",
    pig: "cards/pigs_card_pig.png",
    boar: "cards/pigs_card_boar.png",
    wolf: "cards/pigs_card_wolf.png",
    kettle: "cards/pigs_card_kettle.png",
    chimney: "cards/pigs_card_chimney.png",
    kettleScored: "cards/pigs_card_kettle_scored.png",
    chimneyScored: "cards/pigs_card_chimney_scored.png",
    feed: "cards/pigs_card_feed.png",
    feedScored: "cards/pigs_card_feed_scored.png",
    hammer: "cards/pigs_card_hammer.png",
    hammerScored: "cards/pigs_card_hammer_scored.png",
    costStraw: "cards/cost-straw.png",
    costStick: "cards/cost-stick.png",
    costBrick: "cards/cost-brick.png",
    costStrawUnpaid: "cards/cost-straw-unpaid.png",
    costStickUnpaid: "cards/cost-stick-unpaid.png",
    costBrickUnpaid: "cards/cost-brick-unpaid.png"
  };
  var END_IMAGES = {
    victory: "cards/pigs_victory.png",
    defeat: "cards/pigs_defeat.png"
  };
  var HITPOINT_IMAGES = {
    straw: "cards/hitpoint_straw.png",
    stick: "cards/hitpoint_stick.png",
    brick: "cards/hitpoint_brick.png",
    boar: "cards/hitpoint_boar.png",
    gone: "cards/hitpoint_gone.png"
  };

  function makeCard(type, id) {
    return { id: id, type: type };
  }

  function createDeck() {
    var counts = [
      ["house", 4],
      ["straw", 11],
      ["stick", 9],
      ["brick", 8],
      ["pig", 8],
      ["wolf", 6],
      ["kettle", 3],
      ["chimney", 2],
      ["feed", 4],
      ["hammer", 6]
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
    return {
      id: id,
      slots: [],
      builtMaterial: null,
      hitPoints: [],
      protectedPigs: 0,
      accessories: []
    };
  }

  function finish(state, status, message) {
    state.status = status;
    state.finalScore = state.score;
    state.lastMessage = message;
  }

  function hasWolfInHand(state) {
    var i;
    for (i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].type === "wolf") {
        return true;
      }
    }
    return false;
  }

  function protectedPigCount(state) {
    var count = 0;
    var i;
    for (i = 0; i < state.houses.length; i += 1) {
      count += state.houses[i].protectedPigs;
    }
    return count;
  }

  // Houses, loose accessories, exposed pigs, and boars share the table limit.
  function tableCardCount(state) {
    return state.houses.length + state.accessories.length + state.pigs +
      state.boarHitPoints.length;
  }

  // Each card played from the hand is worth one more point than the card before it
  // since the last discard: 1, then 2, then 3, and so on.
  function recordCardPlayed(state) {
    var points = state.cardsSinceDiscard + 1;
    state.cardsSinceDiscard += 1;
    state.playPoints += points;
    state.score += points;
  }

  function drawNextCard(state) {
    var card;
    if (!state.dealing || state.status !== "playing") {
      return { success: false, error: "There are no cards waiting to be dealt." };
    }
    if (state.hand.length < HAND_SIZE && state.deck.length > 0) {
      card = state.deck.pop();
      if (card.type === "wolf") {
        state.wolvesDrawn += 1;
        state.lastMessage = "A wolf is in your hand. Play it before any other card.";
      }
      state.hand.push(card);
    }
    state.dealing = state.hand.length < HAND_SIZE && state.deck.length > 0;
    finishIfDeckExhausted(state);
    return { success: true };
  }

  function finishIfDeckExhausted(state) {
    if (state.status === "playing" && !state.dealing && state.deck.length === 0 && !hasWolfInHand(state)) {
      finish(state, "complete", "The deck is empty. Your final score is " + state.score + ".");
    }
  }

  // Playing a held wolf can empty the last wolf from the hand, which may end the run.
  function playCardEndingIfExhausted(state, cardId, houseId, boarIndex) {
    var result = playCard(state, cardId, houseId, boarIndex);
    if (result.success) {
      finishIfDeckExhausted(state);
    }
    return result;
  }

  function playCardsEndingIfExhausted(state, cardIds, targetId) {
    var result = playCards(state, cardIds, targetId);
    if (result.success) {
      finishIfDeckExhausted(state);
    }
    return result;
  }

  function refillHand(state) {
    state.dealing = true;
    drawNextCard(state);
  }

  function startGame(options) {
    var random = options && options.random ? options.random : Math.random;
    var deck = options && options.deck ? copyDeck(options.deck) : shuffle(createDeck(), random);
    var state = {
      deck: deck,
      random: random,
      hand: [],
      houses: [createHouse("house-1")],
      accessories: [],
      pigs: 3,
      boarHitPoints: [],
      dealing: false,
      score: 0,
      playPoints: 0,
      cardsSinceDiscard: 0,
      finalScore: null,
      status: "playing",
      discardCount: 0,
      wolvesDrawn: 0,
      wolvesAdded: 0,
      nextHouseNumber: 2,
      lastMessage: "Choose a card from your hand."
    };

    refillHand(state);
    return state;
  }

  function restoreGame(state) {
    var i;
    var j;
    var card;
    var house;
    var accessory;
    var cards;
    if (state && state.boarHitPoints === undefined) {
      state.boarHitPoints = [];
      for (i = 0; typeof state.boars === "number" && i < state.boars; i += 1) {
        state.boarHitPoints.push(BOAR_HITPOINTS);
      }
      delete state.boars;
    }
    if (state && state.dealing === undefined) {
      state.dealing = false;
    }
    if (state && state.playPoints === undefined) {
      state.playPoints = 0;
      state.cardsSinceDiscard = 0;
    }
    if (state && state.wolvesAdded === undefined) {
      state.wolvesAdded = 0;
    }
    if (!state || state.status !== "playing" && state.status !== "won" &&
        state.status !== "lost" && state.status !== "complete" ||
        Object.prototype.toString.call(state.deck) !== "[object Array]" ||
        Object.prototype.toString.call(state.hand) !== "[object Array]" ||
        Object.prototype.toString.call(state.houses) !== "[object Array]" ||
        Object.prototype.toString.call(state.accessories) !== "[object Array]" ||
        typeof state.pigs !== "number" ||
        Object.prototype.toString.call(state.boarHitPoints) !== "[object Array]" ||
        typeof state.dealing !== "boolean" ||
        (state.dealing && (state.status !== "playing" ||
          state.hand.length >= HAND_SIZE || state.deck.length === 0)) ||
        typeof state.score !== "number" ||
        typeof state.playPoints !== "number" || typeof state.cardsSinceDiscard !== "number" ||
        typeof state.discardCount !== "number" || typeof state.wolvesDrawn !== "number" ||
        typeof state.wolvesAdded !== "number" ||
        typeof state.nextHouseNumber !== "number" || typeof state.lastMessage !== "string" ||
        (state.status !== "playing" && typeof state.finalScore !== "number")) {
      throw new Error("The saved game has an invalid format.");
    }
    for (i = 0; i < state.boarHitPoints.length; i += 1) {
      if (typeof state.boarHitPoints[i] !== "number" || state.boarHitPoints[i] % 1 !== 0 ||
          state.boarHitPoints[i] < 1 || state.boarHitPoints[i] > BOAR_HITPOINTS) {
        throw new Error("The saved game contains an invalid boar.");
      }
    }
    cards = state.deck.concat(state.hand);
    for (i = 0; i < cards.length; i += 1) {
      card = cards[i];
      if (!card || typeof card.id !== "string" || !CARD_NAMES[card.type]) {
        throw new Error("The saved game contains an invalid card.");
      }
    }
    for (i = 0; i < state.houses.length; i += 1) {
      house = state.houses[i];
      if (!house || typeof house.id !== "string" ||
          Object.prototype.toString.call(house.slots) !== "[object Array]" ||
          Object.prototype.toString.call(house.hitPoints) !== "[object Array]" ||
          Object.prototype.toString.call(house.accessories) !== "[object Array]" ||
          typeof house.protectedPigs !== "number" ||
          (house.builtMaterial !== null && HITPOINTS[house.builtMaterial] === undefined)) {
        throw new Error("The saved game contains an invalid house.");
      }
      for (j = 0; j < house.slots.length; j += 1) {
        if (POINTS[house.slots[j]] === undefined) {
          throw new Error("The saved game contains an invalid house material.");
        }
      }
      if (!house.builtMaterial && house.slots.length > 0 &&
          house.slots.length >= HOUSE_COSTS[house.slots[0]]) {
        // Older saves used a fixed three-card house cost, so finish any house that
        // now meets its smaller variable cost.
        house.builtMaterial = house.slots[0];
        state.score += POINTS[house.builtMaterial];
        state.discardCount += HOUSE_COSTS[house.builtMaterial];
        house.slots = [];
        house.hitPoints = [];
        for (j = 0; j < HITPOINTS[house.builtMaterial]; j += 1) {
          house.hitPoints.push(true);
        }
      }
      for (j = 0; j < house.hitPoints.length; j += 1) {
        if (typeof house.hitPoints[j] !== "boolean") {
          throw new Error("The saved game contains an invalid hitpoint.");
        }
      }
      for (j = 0; j < house.accessories.length; j += 1) {
        if (house.accessories[j] !== "kettle" && house.accessories[j] !== "chimney") {
          throw new Error("The saved game contains an invalid attached accessory.");
        }
      }
    }
    for (i = 0; i < state.accessories.length; i += 1) {
      accessory = state.accessories[i];
      if (!accessory || typeof accessory.id !== "string" ||
          ACCESSORY_RECIPES[accessory.type] === undefined ||
          Object.prototype.toString.call(accessory.slots) !== "[object Array]" ||
          typeof accessory.scored !== "boolean") {
        throw new Error("The saved game contains an invalid accessory.");
      }
      for (j = 0; j < accessory.slots.length; j += 1) {
        if (!accessoryAccepts(accessory, accessory.slots[j])) {
          throw new Error("The saved game contains an invalid accessory material.");
        }
      }
    }
    if (state.pointsOnClear === undefined) {
      // Older saves paid points when a house or feed was scored. Keep that score
      // and flag those items so clearing them does not pay again.
      for (i = 0; i < state.houses.length; i += 1) {
        if (state.houses[i].builtMaterial) {
          state.houses[i].prepaid = true;
        }
      }
      for (i = 0; i < state.accessories.length; i += 1) {
        if (state.accessories[i].scored && state.accessories[i].type === "feed") {
          state.accessories[i].prepaid = true;
        }
      }
      state.pointsOnClear = true;
    }
    state.random = Math.random;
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

  function findAccessory(state, accessoryId) {
    var i;
    for (i = 0; i < state.accessories.length; i += 1) {
      if (state.accessories[i].id === accessoryId) {
        return state.accessories[i];
      }
    }
    return null;
  }

  function accessoryMaterialList(type) {
    var materials = [];
    var i;
    for (i = 0; i < MATERIAL_ORDER.length; i += 1) {
      if (ACCESSORY_RECIPES[type][MATERIAL_ORDER[i]]) {
        materials.push(MATERIAL_ORDER[i]);
      }
    }
    return materials;
  }

  function joinNames(names, conjunction) {
    if (names.length <= 1) {
      return names.join("");
    }
    return names.slice(0, -1).join(", ") + " " + conjunction + " " + names[names.length - 1];
  }

  function accessoryTotalSlots(type) {
    var materials = accessoryMaterialList(type);
    var total = 0;
    var i;
    for (i = 0; i < materials.length; i += 1) {
      total += ACCESSORY_RECIPES[type][materials[i]];
    }
    return total;
  }

  function accessoryAccepts(accessory, material) {
    return ACCESSORY_RECIPES[accessory.type][material] !== undefined;
  }

  function accessoryMaterialsLeft(accessory, material) {
    var needed = ACCESSORY_RECIPES[accessory.type][material] || 0;
    var have = 0;
    var i;
    for (i = 0; i < accessory.slots.length; i += 1) {
      if (accessory.slots[i] === material) {
        have += 1;
      }
    }
    return Math.max(0, needed - have);
  }

  function accessoryNeedText(accessory) {
    var names = [];
    var materials = accessoryMaterialList(accessory.type);
    var i;
    for (i = 0; i < materials.length; i += 1) {
      if (accessoryMaterialsLeft(accessory, materials[i]) > 0) {
        names.push(MATERIAL_NAMES[materials[i]]);
      }
    }
    return joinNames(names, "and");
  }

  function accessoryCostSlots(accessory) {
    // One entry per cost unit, in recipe order: paid units first, then unpaid.
    var result = [];
    var materials = accessoryMaterialList(accessory.type);
    var i;
    var j;
    var needed;
    var unpaid;
    for (i = 0; i < materials.length; i += 1) {
      needed = ACCESSORY_RECIPES[accessory.type][materials[i]];
      unpaid = accessoryMaterialsLeft(accessory, materials[i]);
      for (j = 0; j < needed; j += 1) {
        result.push({ material: materials[i], paid: j < needed - unpaid });
      }
    }
    return result;
  }

  function accessoryMaterialText(type) {
    var names = [];
    var materials = accessoryMaterialList(type);
    var i;
    for (i = 0; i < materials.length; i += 1) {
      names.push(MATERIAL_NAMES[materials[i]]);
    }
    return joinNames(names, "or");
  }

  function accessoryCostText(type) {
    var parts = [];
    var materials = accessoryMaterialList(type);
    var count;
    var i;
    for (i = 0; i < materials.length; i += 1) {
      count = ACCESSORY_RECIPES[type][materials[i]];
      parts.push(count + " " + MATERIAL_NAMES[materials[i]] + (count === 1 ? "" : "s"));
    }
    return joinNames(parts, "and");
  }

  function playCard(state, cardId, houseId, boarIndex) {
    var handIndex = -1;
    var card;
    var house;
    var i;
    var hitpointIndex;
    var hitpointsLeft;
    var hasKettle;
    var hasChimney;
    var pigTaken;
    var boarDestroyed;
    var message;

    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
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
    if (hasWolfInHand(state) && card.type !== "wolf") {
      return { success: false, error: "Play the wolf before any other card." };
    }

    if (card.type === "wolf") {
      if (boarIndex !== null && boarIndex !== undefined) {
        if (typeof boarIndex !== "number" || boarIndex % 1 !== 0 ||
            boarIndex < 0 || boarIndex >= state.boarHitPoints.length) {
          return { success: false, error: "That boar is no longer on the table." };
        }

        state.hand.splice(handIndex, 1);
        state.discardCount += 1;
        if (state.random() < 0.5) {
          state.lastMessage = "Heads! The wolf was played, but the boar was not hurt.";
          return { success: true, message: state.lastMessage, wolfDestroyedCard: false };
        }
        state.boarHitPoints[boarIndex] -= 1;
        boarDestroyed = state.boarHitPoints[boarIndex] <= 0;
        if (boarDestroyed) {
          state.boarHitPoints.splice(boarIndex, 1);
          message = "Tails! The wolf destroyed a boar.";
          if (state.pigs === 0 && protectedPigCount(state) === 0 &&
              state.boarHitPoints.length === 0) {
            state.lastMessage = message;
            finish(state, "lost", "The wolf destroyed your last boar. Your run is over.");
            return { success: true, message: state.lastMessage, wolfDestroyedCard: true };
          }
        } else {
          message = "Tails! The wolf hit a boar. " + state.boarHitPoints[boarIndex] +
            " hitpoint" + (state.boarHitPoints[boarIndex] === 1 ? "" : "s") + " remain.";
        }
        state.lastMessage = message;
        return { success: true, message: state.lastMessage, wolfDestroyedCard: boarDestroyed };
      }

      if (houseId !== null && houseId !== undefined) {
        house = findHouse(state, houseId);
        if (!house || !house.builtMaterial) {
          return { success: false, error: "Wolves can only attack built houses." };
        }
        if (!(house.protectedPigs > 0)) {
          return { success: false, error: "Wolves can only attack a house with a pig inside." };
        }
        hasKettle = false;
        hasChimney = false;
        for (i = 0; house.accessories && i < house.accessories.length; i += 1) {
          hasKettle = hasKettle || house.accessories[i] === "kettle";
          hasChimney = hasChimney || house.accessories[i] === "chimney";
        }
        if (hasKettle && hasChimney) {
          state.hand.splice(handIndex, 1);
          state.discardCount += 1;
          recordCardPlayed(state);
          finish(state, "won",
            "The wolf attacked a house with a kettle and chimney. You win!");
          return { success: true, message: state.lastMessage, wolfDestroyedCard: false };
        }
        hitpointIndex = -1;
        for (i = 0; i < house.hitPoints.length; i += 1) {
          if (house.hitPoints[i]) {
            hitpointIndex = i;
            break;
          }
        }
        if (hitpointIndex < 0) {
          return { success: false, error: "That house has no hitpoints left." };
        }

        state.hand.splice(handIndex, 1);
        state.discardCount += 1;
        recordCardPlayed(state);
        house.hitPoints[hitpointIndex] = false;
        hitpointsLeft = 0;
        for (i = 0; i < house.hitPoints.length; i += 1) {
          if (house.hitPoints[i]) {
            hitpointsLeft += 1;
          }
        }

        if (hitpointsLeft === 0) {
          if (house.protectedPigs > 0) {
            state.pigs += house.protectedPigs;
          }
          for (i = 0; i < state.houses.length; i += 1) {
            if (state.houses[i].id === house.id) {
              state.houses.splice(i, 1);
              break;
            }
          }
          message = house.protectedPigs > 0 ?
            "The wolf destroyed the house. Its " +
              (house.protectedPigs === 1 ? "pig is" : "pigs are") + " exposed." :
            "The wolf destroyed the house.";
        } else {
          message = "The wolf damaged the house. " + hitpointsLeft +
            " hitpoint" + (hitpointsLeft === 1 ? "" : "s") + " remain.";
        }
        state.lastMessage = message;
        return { success: true, message: state.lastMessage, wolfDestroyedCard: hitpointsLeft === 0 };
      }

      state.hand.splice(handIndex, 1);
      state.discardCount += 1;
      recordCardPlayed(state);
      pigTaken = state.pigs > 0;
      if (state.pigs > 0) {
        state.pigs -= 1;
      }
      if (state.pigs === 0 && protectedPigCount(state) === 0 && state.boarHitPoints.length === 0) {
        finish(state, "lost", "A wolf took your last unprotected pig. Your run is over.");
        return { success: true, message: state.lastMessage, wolfDestroyedCard: pigTaken };
      }
      state.lastMessage = pigTaken ?
        "You played the wolf. It took one unprotected pig." :
        "You played the wolf. Your protected pigs and boars are safe.";
      return { success: true, message: state.lastMessage, wolfDestroyedCard: pigTaken };
    }

    if (POINTS[card.type] !== undefined) {
      return playCards(state, [cardId], houseId);
    }

    if (card.type === "house") {
      if (tableCardCount(state) >= TABLE_LIMIT) {
        return { success: false, error: TABLE_FULL_MESSAGE };
      }
      state.hand.splice(handIndex, 1);
      house = createHouse("house-" + state.nextHouseNumber);
      recordCardPlayed(state);
      state.nextHouseNumber += 1;
      state.houses.push(house);
      message = "You added a new house to the table.";
    } else if (ACCESSORY_RECIPES[card.type] !== undefined) {
      if (tableCardCount(state) >= TABLE_LIMIT) {
        return { success: false, error: TABLE_FULL_MESSAGE };
      }
      state.hand.splice(handIndex, 1);
      recordCardPlayed(state);
      state.accessories.push({
        id: card.id,
        type: card.type,
        slots: [],
        scored: false
      });
      message = "You placed a " + CARD_NAMES[card.type].toLowerCase() +
        ". Add " + accessoryCostText(card.type) + " to score it.";
    } else if (card.type === "pig") {
      if (houseId !== null && houseId !== undefined) {
        house = findHouse(state, houseId);
        if (!house || !house.builtMaterial) {
          return { success: false, error: "Only a built house can protect a pig." };
        }
        if (!houseHasRoom(house)) {
          return { success: false, error: "This house has no room for another pig or accessory." };
        }
        state.hand.splice(handIndex, 1);
        recordCardPlayed(state);
        house.protectedPigs += 1;
        state.discardCount += 1;
        state.lastMessage = "You played a pig into a built house. It is safe there.";
        return { success: true, message: state.lastMessage };
      }
      if (tableCardCount(state) >= TABLE_LIMIT) {
        return { success: false, error: TABLE_FULL_MESSAGE };
      }
      state.hand.splice(handIndex, 1);
      recordCardPlayed(state);
      state.pigs += 1;
      state.discardCount += 1;
      message = "You played a pig and gained one life.";
    } else {
      return { success: false, error: "That card cannot be played." };
    }

    state.lastMessage = message;
    return { success: true, message: state.lastMessage };
  }

  function discardHand(state) {
    var i;

    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before discarding your hand." };
    }
    for (i = 0; i < state.hand.length; i += 1) {
      state.deck.push(state.hand[i]);
    }
    state.hand = [];
    state.cardsSinceDiscard = 0;
    state.playPoints = 0;
    shuffle(state.deck, state.random);
    state.wolvesAdded += 1;
    state.deck.splice(Math.floor(state.random() * (state.deck.length + 1)), 0,
      makeCard("wolf", "wolf-added-" + state.wolvesAdded));
    state.lastMessage = "You shuffled your hand into the draw pile, added a wolf to the deck, and drew a new hand.";
    refillHand(state);
    return { success: true, message: state.lastMessage };
  }

  function playCards(state, cardIds, targetId) {
    var house;
    var accessory;
    var cards = [];
    var card;
    var cardType;
    var i;
    var j;
    var slotsAvailable;
    var completed;
    var requiredSlots;
    var message;

    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before any other card." };
    }
    if (!cardIds || cardIds.length === 0) {
      return { success: false, error: "Select at least one material card." };
    }

    house = findHouse(state, targetId);
    accessory = findAccessory(state, targetId);
    if (!house && !accessory) {
      return { success: false, error: "Choose a house or accessory before playing materials." };
    }
    if (house && house.builtMaterial) {
      return { success: false, error: "That house is already built." };
    }
    if (accessory && accessory.scored) {
      return { success: false, error: "That accessory is already scored." };
    }

    for (i = 0; i < cardIds.length; i += 1) {
      for (j = 0; j < i; j += 1) {
        if (cardIds[i] === cardIds[j]) {
          return { success: false, error: "A card can only be played once." };
        }
      }

      for (j = 0; j < state.hand.length; j += 1) {
        if (state.hand[j].id === cardIds[i]) {
          cards.push(state.hand[j]);
          break;
        }
      }
      if (cards.length !== i + 1) {
        return { success: false, error: "A selected card is no longer in your hand." };
      }

      if (POINTS[cards[i].type] === undefined) {
        return { success: false, error: "Only material cards can be played together." };
      }
      if (i > 0 && cards[i].type !== cardType) {
        return { success: false, error: "Only matching materials can be played together." };
      }
      cardType = cards[i].type;
    }

    if (house && house.slots.length > 0 && house.slots[0] !== cardType) {
      return {
        success: false,
        error: "A house needs matching materials. Choose another house or card."
      };
    }
    requiredSlots = house ?
      HOUSE_COSTS[house.slots.length > 0 ? house.slots[0] : cardType] :
      accessoryTotalSlots(accessory.type);
    if (accessory && !accessoryAccepts(accessory, cardType)) {
      return { success: false, error: "Only " + accessoryMaterialText(accessory.type) +
        " cards can score a " + CARD_NAMES[accessory.type].toLowerCase() + "." };
    }
    slotsAvailable = house ?
      requiredSlots - house.slots.length :
      accessoryMaterialsLeft(accessory, cardType);
    if (cardIds.length > slotsAvailable) {
      return {
        success: false,
        error: "That target has room for only " + slotsAvailable + " more material card" +
          (slotsAvailable === 1 ? "" : "s") + "."
      };
    }
    for (i = state.hand.length - 1; i >= 0; i -= 1) {
      for (j = 0; j < cardIds.length; j += 1) {
        if (state.hand[i].id === cardIds[j]) {
          state.hand.splice(i, 1);
          break;
        }
      }
    }
    for (i = 0; i < cards.length; i += 1) {
      recordCardPlayed(state);
      if (house) {
        house.slots.push(cardType);
      } else {
        accessory.slots.push(cardType);
      }
    }

    completed = house ? house.slots.length === requiredSlots :
      accessory.slots.length === requiredSlots;
    if (completed && house) {
      state.discardCount += requiredSlots;
      house.slots = [];
      house.builtMaterial = cardType;
      house.hitPoints = [];
      for (i = 0; i < HITPOINTS[cardType]; i += 1) {
        house.hitPoints.push(true);
      }
      message = MATERIAL_NAMES[cardType] + " house built. Drag it onto the scoring area to score " +
        POINTS[cardType] + " point" + (POINTS[cardType] === 1 ? "" : "s") + ".";
    } else if (completed) {
      state.discardCount += requiredSlots;
      accessory.scored = true;
      if (accessory.type === "feed") {
        message = "Feed scored. Drag it onto the scoring area to score 1 point, " +
          "or move an exposed pig onto it to make a boar.";
      } else if (accessory.type === "hammer") {
        message = "Hammer scored. Drag it onto a built house to add a hitpoint or repair one.";
      } else {
        message = CARD_NAMES[accessory.type] +
          " scored. Choose a built house to attach it.";
      }
    } else if (house) {
      message = cards.length + " " + MATERIAL_NAMES[cardType] +
        " card" + (cards.length === 1 ? "" : "s") + " added to the house.";
    } else {
      message = cards.length + " " + MATERIAL_NAMES[cardType] + " card" +
        (cards.length === 1 ? "" : "s") + " added to the " +
        CARD_NAMES[accessory.type].toLowerCase() + ".";
    }

    state.lastMessage = message;
    return { success: true, message: state.lastMessage };
  }

  function houseHasRoom(house) {
    var occupied = (house.protectedPigs || 0) + (house.accessories ? house.accessories.length : 0);
    return occupied < (house.builtMaterial && house.hitPoints ? house.hitPoints.length : 0);
  }

  function protectPig(state, houseId) {
    var house;
    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before protecting a pig." };
    }
    house = findHouse(state, houseId);
    if (!house) {
      return { success: false, error: "Choose a house for the pig." };
    }
    if (!house.builtMaterial) {
      return { success: false, error: "Only a built house can protect a pig." };
    }
    if (!houseHasRoom(house)) {
      return { success: false, error: "This house has no room for another pig or accessory." };
    }
    if (state.pigs === 0) {
      return { success: false, error: "There are no unprotected pigs to move." };
    }

    state.pigs -= 1;
    house.protectedPigs += 1;
    state.lastMessage = "A pig is safe in this built house.";
    return { success: true, message: state.lastMessage };
  }

  function attachAccessory(state, accessoryId, houseId) {
    var accessory;
    var house;
    var i;

    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before attaching an accessory." };
    }
    accessory = findAccessory(state, accessoryId);
    if (!accessory || !accessory.scored || accessory.type === "feed" || accessory.type === "hammer") {
      return { success: false, error: "Only a scored kettle or chimney can be attached." };
    }
    house = findHouse(state, houseId);
    if (!house || !house.builtMaterial) {
      return { success: false, error: "Choose a built house for the accessory." };
    }
    if (!houseHasRoom(house)) {
      return { success: false, error: "This house has no room for another pig or accessory." };
    }

    if (!house.accessories) {
      house.accessories = [];
    }
    house.accessories.push(accessory.type);
    for (i = 0; i < state.accessories.length; i += 1) {
      if (state.accessories[i].id === accessoryId) {
        state.accessories.splice(i, 1);
        break;
      }
    }
    state.lastMessage = "The " + CARD_NAMES[accessory.type].toLowerCase() +
      " was attached to the house.";
    return { success: true, message: state.lastMessage };
  }

  function houseHasContents(house) {
    return (house.protectedPigs || 0) > 0 || (house.accessories ? house.accessories.length : 0) > 0;
  }

  // Points a built house pays when cleared: its material, plus its contents.
  function houseClearValue(house) {
    var pigs = house.protectedPigs || 0;
    var accessories = house.accessories ? house.accessories.length : 0;
    var points = pigs * PIG_POINTS + accessories * ACCESSORY_POINTS;
    if (!house.prepaid && house.builtMaterial) {
      points += POINTS[house.builtMaterial];
    }
    return points;
  }

  function clearScoredItem(state, itemId) {
    var house;
    var accessory;
    var points = 0;
    var contentPigs = 0;
    var contentAccessories = 0;
    var i;
    var message;

    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before clearing the table." };
    }

    house = findHouse(state, itemId);
    if (house) {
      if (!house.builtMaterial) {
        return { success: false, error: "Only a built house can be scored and cleared." };
      }
      if (!houseHasContents(house) && !house.prepaid) {
        return { success: false, error: "Only a built house holding a pig or accessory can be scored." };
      }
      points = houseClearValue(house);
      contentPigs = house.protectedPigs;
      contentAccessories = house.accessories ? house.accessories.length : 0;
      for (i = 0; i < state.houses.length; i += 1) {
        if (state.houses[i].id === house.id) {
          state.houses.splice(i, 1);
          break;
        }
      }
      state.discardCount += 1 + contentAccessories;
      message = MATERIAL_NAMES[house.builtMaterial] + " house cleared for " + points +
        " point" + (points === 1 ? "" : "s") + ".";
      if (contentPigs > 0 || contentAccessories > 0) {
        message += " It held " + contentPigs + (contentPigs === 1 ? " pig" : " pigs") +
          " and " + contentAccessories + (contentAccessories === 1 ? " accessory" : " accessories") +
          ".";
      }
    } else {
      accessory = findAccessory(state, itemId);
      if (!accessory || !accessory.scored) {
        return { success: false, error: "Only a built house or scored card can be cleared." };
      }
      if (accessory.type === "feed" && !accessory.prepaid) {
        points = 1;
      }
      if (accessory.type === "chimney" && !accessory.prepaid) {
        points = LOOSE_CHIMNEY_POINTS;
      }
      for (i = 0; i < state.accessories.length; i += 1) {
        if (state.accessories[i].id === itemId) {
          state.accessories.splice(i, 1);
          break;
        }
      }
      state.discardCount += 1;
      message = CARD_NAMES[accessory.type] + " cleared" +
        (points > 0 ? " for " + points + " point" + (points === 1 ? "" : "s") : "") + ".";
    }

    recordCardPlayed(state);
    state.score += points;
    if (state.pigs === 0 && protectedPigCount(state) === 0 && state.boarHitPoints.length === 0) {
      state.pigs = Math.min(3, TABLE_LIMIT - tableCardCount(state));
      state.lastMessage = "You cleared away your last pig. " + state.pigs +
        (state.pigs === 1 ? " new pig appears" : " new pigs appear") + " on the table.";
    } else {
      state.lastMessage = message;
    }
    return { success: true, message: state.lastMessage, points: points };
  }

  function feedPig(state, feedId) {
    var feed;
    var i;
    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before feeding a pig." };
    }
    feed = findAccessory(state, feedId);
    if (!feed || feed.type !== "feed" || !feed.scored) {
      return { success: false, error: "Choose a scored feed card for the pig." };
    }
    if (state.pigs === 0) {
      return { success: false, error: "There are no exposed pigs to feed." };
    }
    state.pigs -= 1;
    state.boarHitPoints.push(BOAR_HITPOINTS);
    for (i = 0; i < state.accessories.length; i += 1) {
      if (state.accessories[i].id === feedId) {
        state.accessories.splice(i, 1);
        break;
      }
    }
    state.discardCount += 1;
    recordCardPlayed(state);
    state.lastMessage = "The pig ate the feed and became a boar with " + BOAR_HITPOINTS + " hitpoints.";
    return { success: true, message: state.lastMessage };
  }

  function feedBoar(state, boarIndex, feedId) {
    var feed;
    var i;
    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before feeding a boar." };
    }
    if (typeof boarIndex !== "number" || boarIndex % 1 !== 0 ||
        boarIndex < 0 || boarIndex >= state.boarHitPoints.length) {
      return { success: false, error: "That boar is no longer on the table." };
    }
    feed = findAccessory(state, feedId);
    if (!feed || feed.type !== "feed" || !feed.scored) {
      return { success: false, error: "Choose a scored feed card for the boar." };
    }
    if (state.boarHitPoints[boarIndex] >= BOAR_HITPOINTS) {
      return { success: false, error: "That boar is already at full hitpoints." };
    }
    state.boarHitPoints[boarIndex] += 1;
    for (i = 0; i < state.accessories.length; i += 1) {
      if (state.accessories[i].id === feedId) {
        state.accessories.splice(i, 1);
        break;
      }
    }
    state.discardCount += 1;
    recordCardPlayed(state);
    state.lastMessage = "The boar ate the feed and regained a hitpoint. It now has " +
      state.boarHitPoints[boarIndex] + " hitpoint" +
      (state.boarHitPoints[boarIndex] === 1 ? "" : "s") + ".";
    return { success: true, message: state.lastMessage };
  }

  function houseCanUseHammer(house) {
    var i;
    if (!house || !house.builtMaterial) {
      return false;
    }
    if (house.hitPoints.length < MAX_HOUSE_HITPOINTS) {
      return true;
    }
    for (i = 0; i < house.hitPoints.length; i += 1) {
      if (!house.hitPoints[i]) {
        return true;
      }
    }
    return false;
  }

  function useHammer(state, hammerId, houseId) {
    var hammer;
    var house;
    var i;
    var lostIndex = -1;
    var message;

    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    if (hasWolfInHand(state)) {
      return { success: false, error: "Play the wolf before using a hammer." };
    }
    hammer = findAccessory(state, hammerId);
    if (!hammer || hammer.type !== "hammer" || !hammer.scored) {
      return { success: false, error: "Choose a scored hammer for the house." };
    }
    house = findHouse(state, houseId);
    if (!house || !house.builtMaterial) {
      return { success: false, error: "Choose a built house for the hammer." };
    }
    if (!houseCanUseHammer(house)) {
      return { success: false, error: "That house is already at full hitpoints." };
    }

    if (house.hitPoints.length < MAX_HOUSE_HITPOINTS) {
      house.hitPoints.push(true);
      message = "The hammer added a hitpoint to the house.";
    } else {
      for (i = 0; i < house.hitPoints.length; i += 1) {
        if (!house.hitPoints[i]) {
          lostIndex = i;
          break;
        }
      }
      house.hitPoints[lostIndex] = true;
      message = "The hammer repaired a lost hitpoint on the house.";
    }

    for (i = 0; i < state.accessories.length; i += 1) {
      if (state.accessories[i].id === hammerId) {
        state.accessories.splice(i, 1);
        break;
      }
    }
    state.discardCount += 1;
    recordCardPlayed(state);
    state.lastMessage = message;
    return { success: true, message: state.lastMessage };
  }

  function consumeHitpoint(state, houseId, hitpointIndex) {
    var house;
    if (state.status !== "playing") {
      return { success: false, error: "This run has ended. Start a new game to play again." };
    }
    if (state.dealing) {
      return { success: false, error: "Wait until the cards have been dealt." };
    }
    house = findHouse(state, houseId);
    if (!house || !house.builtMaterial) {
      return { success: false, error: "Only a built house has hitpoints." };
    }
    if (typeof hitpointIndex !== "number" || hitpointIndex % 1 !== 0 ||
        hitpointIndex < 0 || hitpointIndex >= house.hitPoints.length) {
      return { success: false, error: "That hitpoint does not exist." };
    }
    if (!house.hitPoints[hitpointIndex]) {
      return { success: false, error: "That hitpoint has already been used." };
    }

    house.hitPoints[hitpointIndex] = false;
    state.lastMessage = "A " + MATERIAL_NAMES[house.builtMaterial] + " house hitpoint was used.";
    return { success: true, message: state.lastMessage };
  }

  root.PigsGame = {
    cardImages: CARD_IMAGES,
    cardNames: CARD_NAMES,
    handSize: HAND_SIZE,
    endImages: END_IMAGES,
    accessoryAccepts: accessoryAccepts,
    accessoryCostSlots: accessoryCostSlots,
    accessoryCostText: accessoryCostText,
    accessoryMaterialText: accessoryMaterialText,
    accessoryMaterialsLeft: accessoryMaterialsLeft,
    accessoryNeedText: accessoryNeedText,
    accessoryTotalSlots: accessoryTotalSlots,
    attachAccessory: attachAccessory,
    clearScoredItem: clearScoredItem,
    createDeck: createDeck,
    consumeHitpoint: consumeHitpoint,
    discardHand: discardHand,
    drawNextCard: drawNextCard,
    feedBoar: feedBoar,
    feedPig: feedPig,
    houseCanUseHammer: houseCanUseHammer,
    useHammer: useHammer,
    hitpointImages: HITPOINT_IMAGES,
    hitpoints: HITPOINTS,
    houseCosts: HOUSE_COSTS,
    houseHasRoom: houseHasRoom,
    boarHitpoints: BOAR_HITPOINTS,
    playCard: playCardEndingIfExhausted,
    playCards: playCardsEndingIfExhausted,
    protectPig: protectPig,
    points: POINTS,
    pigPoints: PIG_POINTS,
    accessoryPoints: ACCESSORY_POINTS,
    houseClearValue: houseClearValue,
    restoreGame: restoreGame,
    startGame: startGame,
    tableCardCount: tableCardCount,
    tableLimit: TABLE_LIMIT
  };
}(typeof window !== "undefined" ? window : this));
