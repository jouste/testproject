(function () {
  "use strict";

  var titleScreen = document.getElementById("titleScreen");
  var gameScreen = document.getElementById("gameScreen");
  var newGameButton = document.getElementById("newGameButton");
  var continueButton = document.getElementById("continueButton");
  var rulesButton = document.getElementById("rulesButton");
  var rulesDialog = document.getElementById("rulesDialog");
  var closeRulesButton = document.getElementById("closeRulesButton");
  var rulesStartButton = document.getElementById("rulesStartButton");
  var menuButton = document.getElementById("menuButton");
  var restartButton = document.getElementById("restartButton");
  var endRestartButton = document.getElementById("endRestartButton");
  var endMenuButton = document.getElementById("endMenuButton");
  var playCardButton = document.getElementById("playCardButton");
  var discardHandButton = document.getElementById("discardHandButton");
  var viewDeckButton = document.getElementById("viewDeckButton");
  var deckDialog = document.getElementById("deckDialog");
  var closeDeckButton = document.getElementById("closeDeckButton");
  var game = null;
  var selectedCardIds = [];
  var selectedPigIndex = null;
  var selectedAccessoryId = null;
  var activeHouseId = null;
  var activeAccessoryId = null;
  var wolfTargetHouseId = null;
  var dragState = null;
  var dragGhost = null;
  var suppressClickCardId = null;
  var cardDrawSoundPath = "sounds/card-draw.mp3";
  var cardPlaySoundPath = "sounds/card-play.mp3";
  var cardSelectSoundPath = "sounds/card-select.mp3";
  var discardSoundPath = "sounds/discard.mp3";
  var houseBuiltSoundPath = "sounds/house-built.mp3";
  var hitpointHitSoundPath = "sounds/hitpoint-hit.mp3";
  var houseDestroyedSoundPath = "sounds/house-destroyed.mp3";
  var pigRemovedSoundPath = "sounds/pig-removed.mp3";
  var pigProtectedSoundPath = "sounds/pig-protected.mp3";
  var feedScoredSoundPath = "sounds/feed-scored.mp3";
  var accessoryAttachedSoundPath = "sounds/accessory-attached.mp3";
  var wolfAppearsSoundPath = "sounds/wolf-appears.mp3";
  var victorySoundPath = "sounds/victory.mp3";
  var defeatSoundPath = "sounds/defeat.mp3";
  var buttonClickSoundPath = "sounds/button-click.mp3";

  function playSound(path) {
    var sound = new Audio(path);
    var playing = sound.play();
    if (playing && typeof playing.then === "function") {
      playing.then(null, function () {});
    }
  }
  var suppressClickPigIndex = null;
  var suppressClickAccessoryId = null;
  var suppressClickHouseId = null;
  var suppressClickUntil = 0;
  var saveKey = "pigs.savedGame.v1";
  var savedGame = null;
  var saveFailed = false;
  var dealTimer = null;
  var dealFrame = null;

  function showSaveNotice(message) {
    var titleNotice = document.getElementById("titleSaveNotice");
    var gameNotice = document.getElementById("gameSaveNotice");
    var endNotice = document.getElementById("endSaveNotice");
    titleNotice.textContent = message;
    gameNotice.textContent = message;
    endNotice.textContent = message;
    titleNotice.hidden = !message;
    gameNotice.hidden = !message;
    endNotice.hidden = !message;
  }

  function readSavedGame() {
    var text = window.localStorage.getItem(saveKey);
    var saved;
    if (text === null) {
      return null;
    }
    saved = JSON.parse(text);
    if (!saved || saved.version !== 1) {
      throw new Error("Unsupported saved game version.");
    }
    return PigsGame.restoreGame(saved.game);
  }

  function refreshSavedGame() {
    try {
      savedGame = readSavedGame();
      continueButton.hidden = !savedGame;
      if (!saveFailed) {
        showSaveNotice("");
      }
    } catch (error) {
      console.error("Could not load the saved game:", error);
      savedGame = null;
      continueButton.hidden = true;
      showSaveNotice("Could not load saved progress. Browser storage may be unavailable or the save may be invalid.");
    }
  }

  var highScoreKey = "pigs.highScore.v1";

  function readHighScore() {
    try {
      var value = parseInt(window.localStorage.getItem(highScoreKey), 10);
      return isNaN(value) ? null : value;
    } catch (error) {
      return null;
    }
  }

  function recordHighScore(score) {
    var best = readHighScore();
    if (best !== null && score <= best) {
      return;
    }
    try {
      window.localStorage.setItem(highScoreKey, String(score));
    } catch (error) {
      console.error("Could not save the high score:", error);
    }
  }

  function showHighScore() {
    var highScore = document.getElementById("highScore");
    var best = readHighScore();
    highScore.textContent = best === null ? "" : "High score: " + best;
    highScore.hidden = best === null;
  }

  function saveGame() {
    try {
      window.localStorage.setItem(saveKey, JSON.stringify({ version: 1, game: game }));
      saveFailed = false;
      showSaveNotice("");
    } catch (error) {
      console.error("Could not save the game:", error);
      saveFailed = true;
      showSaveNotice("Could not save recent progress. Continue will use the last saved game; check your browser storage settings.");
    }
  }

  function countWolves(cards) {
    var count = 0;
    var i;
    for (i = 0; i < cards.length; i += 1) {
      if (cards[i].type === "wolf") {
        count += 1;
      }
    }
    return count;
  }

  function element(tagName, className, text) {
    var node = document.createElement(tagName);
    if (className) {
      node.className = className;
    }
    if (typeof text === "string") {
      node.textContent = text;
    }
    return node;
  }

  var tableTilts = {};

  function tableTilt(key) {
    if (!tableTilts.hasOwnProperty(key)) {
      tableTilts[key] = (Math.random() * 3 - 1.5).toFixed(2) + "deg";
    }
    return tableTilts[key];
  }

  function cancelScheduledDeal() {
    if (dealFrame !== null) {
      window.cancelAnimationFrame(dealFrame);
      dealFrame = null;
    }
    if (dealTimer !== null) {
      window.clearTimeout(dealTimer);
      dealTimer = null;
    }
  }

  function showTitle() {
    cancelScheduledDeal();
    gameScreen.classList.remove("is-wolf-impact");
    refreshSavedGame();
    showHighScore();
    titleScreen.hidden = false;
    gameScreen.hidden = true;
    newGameButton.focus();
  }

  function showGame() {
    titleScreen.hidden = true;
    gameScreen.hidden = false;
  }

  function startNewGame() {
    if ((game && game.status === "playing" || savedGame && savedGame.status === "playing") &&
        !window.confirm("Start a new game? Your saved progress will be replaced.")) {
      return;
    }
    cancelScheduledDeal();
    gameScreen.classList.remove("is-wolf-impact");
    game = PigsGame.startGame();
    savedGame = null;
    saveGame();
    openGame();
  }

  function continueGame() {
    refreshSavedGame();
    if (!savedGame) {
      return;
    }
    game = savedGame;
    openGame();
  }

  function openGame() {
    selectedCardIds = [];
    selectedPigIndex = null;
    selectedAccessoryId = null;
    activeHouseId = game.houses.length > 0 ? game.houses[0].id : null;
    activeAccessoryId = null;
    wolfTargetHouseId = null;
    showGame();
    render();
    if (game.dealing) {
      document.getElementById("gameMessage").focus();
    } else if (game.status === "playing" && game.hand.length > 0) {
      restoreFocus("card", game.hand[0].id);
    } else {
      document.getElementById("endRestartButton").focus();
    }
  }

  function selectedCards() {
    var selected = [];
    var i;
    if (!game) {
      return selected;
    }
    for (i = 0; i < game.hand.length; i += 1) {
      if (selectedCardIds.indexOf(game.hand[i].id) >= 0) {
        selected.push(game.hand[i]);
      }
    }
    return selected;
  }

  function isResource(type) {
    return type === "straw" || type === "stick" || type === "brick";
  }

  function isAccessory(type) {
    return type === "kettle" || type === "chimney" || type === "feed" || type === "hammer";
  }

  function materialName(type) {
    return type === "straw" ? "straw" : (type === "stick" ? "stick" : "brick");
  }

  function houseCostFor(house, material) {
    // An unbuilt house takes its cost from the first material played into it;
    // an empty house shows the largest cost as a placeholder.
    var type = house.slots.length > 0 ? house.slots[0] : material;
    return type ? PigsGame.houseCosts[type] : PigsGame.houseCosts.brick;
  }

  function houseArtKey(house) {
    // Empty houses show the blueprint; a house takes its material's art once
    // a resource is in it, and its scored art once built.
    var material = house.builtMaterial || (house.slots.length > 0 ? house.slots[0] : null);
    var names = { straw: "Straw", stick: "Stick", brick: "Brick" };
    if (!material) {
      return "house";
    }
    return "house" + names[material] + (house.builtMaterial ? "Scored" : "");
  }

  function costIconSrc(material, paid) {
    // Cost icons show a filled icon for a paid unit and the unpaid outline otherwise.
    var names = { straw: "Straw", stick: "Stick", brick: "Brick" };
    return PigsGame.cardImages["cost" + names[material] + (paid ? "" : "Unpaid")];
  }

  function mustPlayWolf() {
    var i;
    if (!game) {
      return false;
    }
    for (i = 0; i < game.hand.length; i += 1) {
      if (game.hand[i].type === "wolf") {
        return true;
      }
    }
    return false;
  }

  function handCardType(cardId) {
    var i;
    if (!game) {
      return null;
    }
    for (i = 0; i < game.hand.length; i += 1) {
      if (game.hand[i].id === cardId) {
        return game.hand[i].type;
      }
    }
    return null;
  }

  function isPigHandDrag(cardIds) {
    return !!game && !!cardIds && cardIds.length === 1 && handCardType(cardIds[0]) === "pig";
  }

  function isWolfDrag(cardIds) {
    if (!game || !cardIds || cardIds.length !== 1) {
      return false;
    }
    return handCardType(cardIds[0]) === "wolf";
  }


  function canDropMaterialsOnAccessory(cardIds, accessory) {
    var type = null;
    var i;
    if (!game || !cardIds || cardIds.length === 0) {
      return false;
    }
    for (i = 0; i < game.hand.length; i += 1) {
      if (game.hand[i].id === cardIds[0]) {
        type = game.hand[i].type;
        break;
      }
    }
    if (!type || !PigsGame.accessoryAccepts(accessory, type)) {
      return false;
    }
    return isMaterialDrag(cardIds, type) &&
      cardIds.length <= PigsGame.accessoryMaterialsLeft(accessory, type);
  }

  function isMaterialDrag(cardIds, material) {
    var i;
    var j;
    var found;
    if (!game || !cardIds || cardIds.length === 0) {
      return false;
    }
    for (i = 0; i < cardIds.length; i += 1) {
      found = false;
      for (j = 0; j < game.hand.length; j += 1) {
        if (game.hand[j].id === cardIds[i]) {
          found = game.hand[j].type === material;
          break;
        }
      }
      if (!found) {
        return false;
      }
    }
    return true;
  }

  function activeHouse() {
    var i;
    if (!game || !activeHouseId) {
      return null;
    }
    for (i = 0; i < game.houses.length; i += 1) {
      if (game.houses[i].id === activeHouseId) {
        return game.houses[i];
      }
    }
    return null;
  }

  function countScoredAccessories(type) {
    var count = 0;
    var i;
    if (!game) {
      return 0;
    }
    for (i = 0; i < game.accessories.length; i += 1) {
      if ((!type || game.accessories[i].type === type) && game.accessories[i].scored) {
        count += 1;
      }
    }
    return count;
  }

  function countBuiltHouses() {
    var count = 0;
    var i;
    if (!game) {
      return 0;
    }
    for (i = 0; i < game.houses.length; i += 1) {
      if (game.houses[i].builtMaterial) {
        count += 1;
      }
    }
    return count;
  }

  function findHouseById(houseId) {
    var i;
    if (!game) {
      return null;
    }
    for (i = 0; i < game.houses.length; i += 1) {
      if (game.houses[i].id === houseId) {
        return game.houses[i];
      }
    }
    return null;
  }

  function findAccessoryById(accessoryId) {
    var i;
    if (!game) {
      return null;
    }
    for (i = 0; i < game.accessories.length; i += 1) {
      if (game.accessories[i].id === accessoryId) {
        return game.accessories[i];
      }
    }
    return null;
  }

  function activeAccessory() {
    var accessory = findAccessoryById(activeAccessoryId);
    return accessory && !accessory.scored ? accessory : null;
  }

  function renderHouses() {
    var board = document.getElementById("houseCards");
    var i;
    var j;
    var house;
    var button;
    var face;
    var image;
    var slots;
    var slot;
    var resourceImage;
    var hitpoints;
    var hitpointImage;
    var protectedPigImage;
    var protectedPigTray;
    var accessoryTray;
    var accessoryImage;
    var accessoryNames;
    var stateText;
    var countText;
    var hitpointsLeft;
    var isActive;

    board.textContent = "";
    for (i = 0; i < game.houses.length; i += 1) {
      house = game.houses[i];
      accessoryNames = [];
      for (j = 0; house.accessories && j < house.accessories.length; j += 1) {
        accessoryNames.push(PigsGame.cardNames[house.accessories[j]]);
      }
      hitpointsLeft = 0;
      for (j = 0; j < house.hitPoints.length; j += 1) {
        if (house.hitPoints[j]) {
          hitpointsLeft += 1;
        }
      }
      isActive = house.id === activeHouseId && !activeAccessoryId;
      button = element("button", "house-target" + (isActive ? " is-active" : ""));
      button.type = "button";
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
      button.setAttribute("aria-label", "House " + (i + 1) + ", " +
        (house.builtMaterial ?
          materialName(house.builtMaterial) + " house, " + hitpointsLeft + " of " +
            house.hitPoints.length + " hitpoints remaining" :
          house.slots.length + " of " + houseCostFor(house, null) + " " +
            (house.slots.length > 0 ? materialName(house.slots[0]) + " materials" : "materials")) +
        (house.protectedPigs > 0 ? ", protects a pig from wolves" : "") +
        (accessoryNames.length > 0 ? ", has " + accessoryNames.join(" and ") : "") +
        (isActive ? ", selected" : ", select this house"));
      button.disabled = game.status !== "playing" || game.dealing;
      button.setAttribute("data-house-id", house.id);
      button.style.setProperty("--table-tilt", tableTilt("house-" + house.id));

      face = element("span", "house-face");
      image = element("img", "house-art");
      image.src = PigsGame.cardImages[houseArtKey(house)];
      image.alt = "";
      image.setAttribute("draggable", "false");
      face.appendChild(image);

      if (accessoryNames.length > 0) {
        accessoryTray = element("span", "house-accessories");
        for (j = 0; j < house.accessories.length; j += 1) {
          accessoryImage = element("img", "house-accessory-art");
          accessoryImage.src = PigsGame.cardImages[house.accessories[j] + "Scored"];
          accessoryImage.alt = PigsGame.cardNames[house.accessories[j]];
          accessoryImage.setAttribute("draggable", "false");
          accessoryTray.appendChild(accessoryImage);
        }
        face.appendChild(accessoryTray);
      }

      if (house.builtMaterial) {
        hitpoints = element("span", "house-hitpoints");
        for (j = 0; j < house.hitPoints.length; j += 1) {
          hitpointImage = element("img", "house-hitpoint");
          hitpointImage.src = house.hitPoints[j] ?
            PigsGame.hitpointImages[house.builtMaterial] :
            PigsGame.hitpointImages.gone;
          hitpointImage.alt = "";
          hitpointImage.setAttribute("draggable", "false");
          hitpointImage.setAttribute("title", house.hitPoints[j] ?
            materialName(house.builtMaterial) + " hitpoint" :
            "Used hitpoint");
          hitpoints.appendChild(hitpointImage);
        }
        face.appendChild(hitpoints);
      } else {
        slots = element("span", "house-slots");
        for (j = 0; j < houseCostFor(house, null); j += 1) {
          slot = element("span", "house-slot");
          if (house.slots.length > 0) {
            resourceImage = element("img", "cost-icon");
            resourceImage.src = costIconSrc(house.slots[0], j < house.slots.length);
            resourceImage.alt = "";
            resourceImage.setAttribute("draggable", "false");
            slot.appendChild(resourceImage);
          }
          slots.appendChild(slot);
        }
        face.appendChild(slots);
      }
      button.appendChild(face);

      if (house.protectedPigs > 0) {
        protectedPigTray = element("span", "protected-pigs");
        for (j = 0; j < house.protectedPigs; j += 1) {
          protectedPigImage = element("img", "protected-pig-card");
          protectedPigImage.src = PigsGame.cardImages.pig;
          protectedPigImage.alt = "Protected pig";
          protectedPigImage.setAttribute("draggable", "false");
          protectedPigTray.appendChild(protectedPigImage);
        }
        button.appendChild(protectedPigTray);
      }

      stateText = house.builtMaterial ?
        materialName(house.builtMaterial) + " · " +
          hitpointsLeft + "/" + house.hitPoints.length + " HP" :
        (house.slots.length === 0 ?
          "Ready for materials" :
          house.slots.length + " of " + houseCostFor(house, null) + " " + materialName(house.slots[0]) + " cards");
      if (house.protectedPigs > 0) {
        stateText += " · " + house.protectedPigs + (house.protectedPigs === 1 ? " pig" : " pigs") + " safe";
      }
      if (accessoryNames.length > 0) {
        stateText += " · " + accessoryNames.join(", ");
      }
      countText = "House " + (i + 1) + " · " + stateText;
      button.appendChild(element("span", "house-caption", countText));
      if (house.builtMaterial && PigsGame.houseClearValue(house) > 0) {
        button.appendChild(element("span", "score-stamp",
          "Score +" + PigsGame.houseClearValue(house)));
      }
      button.setAttribute("draggable", "false");
      button.addEventListener("click", onHouseClick);
      button.addEventListener("pointerdown", onHousePointerDown);
      board.appendChild(button);
    }
  }

  function renderAccessories() {
    var board = document.getElementById("houseCards");
    var i;
    var j;
    var accessory;
    var cost;
    var button;
    var image;
    var slots;
    var slot;
    var materialImage;
    var costSlots;
    var material;
    var caption;
    var isActive;
    var isSelected;

    for (i = 0; i < game.accessories.length; i += 1) {
      accessory = game.accessories[i];
      cost = PigsGame.accessoryTotalSlots(accessory.type);
      material = PigsGame.accessoryNeedText(accessory);
      isActive = accessory.id === activeAccessoryId;
      isSelected = accessory.id === selectedAccessoryId;
      button = element("button", "accessory-target" +
        (isActive ? " is-active" : "") +
        (isSelected ? " is-selected" : ""));
      button.type = "button";
      button.disabled = game.status !== "playing" || game.dealing;
      button.setAttribute("aria-pressed", isActive || isSelected ? "true" : "false");
      button.setAttribute("aria-label", PigsGame.cardNames[accessory.type] + ", " +
        (accessory.scored ?
          (accessory.type === "feed" ?
            "scored, move an exposed pig onto it to make a boar" :
            accessory.type === "hammer" ?
              "scored, select it and then choose a built house to add or repair a hitpoint" :
              "scored, select it and then choose a built house to attach it") :
          accessory.slots.length + " of " + cost + " materials, select to add " + material + " cards"));
      button.setAttribute("data-accessory-id", accessory.id);
      button.style.setProperty("--table-tilt", tableTilt("accessory-" + accessory.id));

      image = element("img", "accessory-art");
      image.src = PigsGame.cardImages[accessory.scored ?
        accessory.type + "Scored" : accessory.type];
      image.alt = "";
      image.setAttribute("draggable", "false");
      button.appendChild(image);

      if (!accessory.scored) {
        slots = element("span", "accessory-slots");
        costSlots = PigsGame.accessoryCostSlots(accessory);
        for (j = 0; j < cost; j += 1) {
          slot = element("span", "accessory-slot");
          materialImage = element("img", "cost-icon");
          materialImage.src = costIconSrc(costSlots[j].material, costSlots[j].paid);
          materialImage.alt = "";
          materialImage.setAttribute("draggable", "false");
          slot.appendChild(materialImage);
          slots.appendChild(slot);
        }
        button.appendChild(slots);
      }

      caption = accessory.scored ?
        (accessory.type === "feed" ? "Feed · Scored · add a pig" :
          accessory.type === "hammer" ? "Hammer · Scored · use on a built house" :
          PigsGame.cardNames[accessory.type] + " · Scored · attach to a built house") :
        PigsGame.cardNames[accessory.type] + " · " + accessory.slots.length +
          "/" + cost + " · add " + material;
      button.appendChild(element("span", "house-caption", caption));
      if (accessory.scored) {
        button.appendChild(element("span", "score-stamp",
          accessory.type === "feed" ? "Score +1" : "Scored"));
      }
      button.addEventListener("click", onAccessoryClick);
      button.addEventListener("pointerdown", onAccessoryPointerDown);
      board.appendChild(button);
    }
  }

  function renderPigs() {
    var board = document.getElementById("houseCards");
    var button;
    var image;
    var hitpointRow;
    var hitpointImage;
    var i;
    var j;

    board.setAttribute("aria-label", "Houses, " + game.accessories.length +
      " project cards, " + game.pigs + " exposed pig cards, and " + game.boarHitPoints.length + " boar cards");
    for (i = 0; i < game.pigs; i += 1) {
      button = element("button", "pig-life-card" +
        (selectedPigIndex === i ? " is-selected" : "") +
        (mustPlayWolf() ? " is-disabled" : ""));
      button.type = "button";
      button.disabled = game.status !== "playing" || game.dealing || mustPlayWolf();
      button.setAttribute("aria-pressed", selectedPigIndex === i ? "true" : "false");
      button.setAttribute("aria-label", "Pig " + (i + 1) + " of " + game.pigs +
        ". Select it, then choose a built house to protect it or scored feed to make a boar.");
      button.setAttribute("data-pig-index", String(i));
      button.style.setProperty("--table-tilt", tableTilt("pig-" + i));
      button.setAttribute("draggable", "false");

      image = element("img", "pig-life-art");
      image.src = PigsGame.cardImages.pig;
      image.alt = "";
      image.setAttribute("draggable", "false");
      button.appendChild(image);
      button.addEventListener("pointerdown", onPigPointerDown);
      button.addEventListener("click", onPigClick);
      board.appendChild(button);
    }
    for (i = 0; i < game.boarHitPoints.length; i += 1) {
      button = element("div", "pig-life-card boar-life-card");
      button.setAttribute("role", "img");
      button.setAttribute("aria-label", "Boar " + (i + 1) + " of " + game.boarHitPoints.length +
        ", " + game.boarHitPoints[i] + " of " + PigsGame.boarHitpoints + " hitpoints remaining");
      button.setAttribute("data-boar-index", String(i));
      button.style.setProperty("--table-tilt", tableTilt("boar-" + i));
      image = element("img", "pig-life-art");
      image.src = PigsGame.cardImages.boar;
      image.alt = "";
      image.setAttribute("draggable", "false");
      button.appendChild(image);
      hitpointRow = element("div", "boar-hitpoints");
      for (j = 0; j < PigsGame.boarHitpoints; j += 1) {
        hitpointImage = element("img", "boar-hitpoint");
        hitpointImage.src = j < game.boarHitPoints[i] ?
          PigsGame.hitpointImages.boar :
          PigsGame.hitpointImages.gone;
        hitpointImage.alt = "";
        hitpointImage.setAttribute("draggable", "false");
        hitpointRow.appendChild(hitpointImage);
      }
      button.appendChild(hitpointRow);
      button.addEventListener("pointerdown", onBoarPointerDown);
      board.appendChild(button);
    }
  }

  function renderHand() {
    var hand = document.getElementById("hand");
    var i;
    var card;
    var button;
    var image;
    var typeName;
    var label;
    var wolfMustPlay = mustPlayWolf();

    hand.textContent = "";

    for (i = 0; i < game.hand.length; i += 1) {
      card = game.hand[i];
      typeName = PigsGame.cardNames[card.type];
      label = card.type === "house" ? "New house" :
        (card.type === "wolf" ? "Wolf - play now" : typeName);
      button = element("button", "hand-card" + (game.dealing ? " is-dealing" : "") +
        (selectedCardIds.indexOf(card.id) >= 0 ? " is-selected" : ""));
      button.type = "button";
      button.disabled = game.status !== "playing" || game.dealing ||
        (wolfMustPlay && card.type !== "wolf");
      button.setAttribute("aria-pressed", selectedCardIds.indexOf(card.id) >= 0 ? "true" : "false");
      button.setAttribute("aria-label", card.type === "wolf" ?
        "Wolf card. You must play it before any other card." :
        (wolfMustPlay ? label + " card. Play the wolf first." : "Select " + label + " card"));
      button.setAttribute("data-card-id", card.id);
      button.setAttribute("draggable", "false");
      button.style.setProperty("--fan-angle", ((i - (game.hand.length - 1) / 2) * 7) + "deg");
      button.style.setProperty("--fan-offset", (Math.abs(i - (game.hand.length - 1) / 2) * 8) + "px");

      image = element("img", "card-art");
      image.src = PigsGame.cardImages[card.type];
      image.alt = "";
      image.setAttribute("draggable", "false");
      button.appendChild(image);
      button.appendChild(element("span", "card-label", label));
      button.addEventListener("click", onCardClick);
      button.addEventListener("pointerdown", onCardPointerDown);
      hand.appendChild(button);
    }
  }

  function renderSelection() {
    var controls = document.getElementById("selectionControls");
    var help = document.getElementById("selectionHelp");
    var button = document.getElementById("playCardButton");
    var cards = selectedCards();
    var card = cards.length > 0 ? cards[0] : null;
    var house = activeHouse();
    var accessory = activeAccessory();
    var canPlay = game.status === "playing" && !game.dealing && card !== null;
    var label;
    var slotsAvailable;
    var houseCost;
    var resourceLabel;
    var accessoryMaterial;

    controls.hidden = !card;
    if (!card) {
      button.disabled = true;
      return;
    }

    if (card.type === "wolf") {
      help.textContent = "Play the wolf before any other card. Drag it onto an exposed pig or built house, or select a house before playing it.";
      label = "Play wolf";
    } else if (card.type === "house") {
      help.textContent = "This adds a new house to your table.";
      label = "Play house card";
    } else if (card.type === "pig") {
      help.textContent = "This adds one pig to your lives.";
      label = "Play pig card";
    } else if (isAccessory(card.type)) {
      accessoryMaterial = PigsGame.accessoryCostText(card.type);
      help.textContent = "Place the " + PigsGame.cardNames[card.type].toLowerCase() +
        ", add " + accessoryMaterial +
        (card.type === "feed" ?
          " to score it, then move an exposed pig onto it." :
          card.type === "hammer" ?
            " to score it, then use it on a built house to add or repair a hitpoint." :
            " to score it, then attach it to a built house.");
      label = "Place " + PigsGame.cardNames[card.type].toLowerCase();
    } else {
      if (accessory) {
        slotsAvailable = PigsGame.accessoryMaterialsLeft(accessory, card.type);
        accessoryMaterial = PigsGame.accessoryMaterialText(accessory.type);
        if (!PigsGame.accessoryAccepts(accessory, card.type)) {
          canPlay = false;
          help.textContent = "Only " + accessoryMaterial + " cards can score a " +
            PigsGame.cardNames[accessory.type].toLowerCase() + ".";
        } else if (cards.length > slotsAvailable) {
          canPlay = false;
          help.textContent = "This " + PigsGame.cardNames[accessory.type].toLowerCase() +
            " needs only " + slotsAvailable + " more " + PigsGame.cardNames[card.type].toLowerCase() +
            (slotsAvailable === 1 ? "" : "s") + ".";
        } else {
          help.textContent = cards.length + " " + PigsGame.cardNames[card.type].toLowerCase() + " card" +
            (cards.length === 1 ? "" : "s") + " selected to score the " +
            PigsGame.cardNames[accessory.type].toLowerCase() + ".";
        }
      } else if (!house) {
        canPlay = false;
        help.textContent = "Select an unfinished house or accessory on the table first.";
      } else if (house.builtMaterial) {
        canPlay = false;
        help.textContent = "This house is already built. Choose an unfinished target.";
      } else if (house.slots.length > 0 && house.slots[0] !== card.type) {
        canPlay = false;
        help.textContent = "This house needs " +
          materialName(house.slots[0]) + ", not " +
          materialName(card.type) + ". Choose another house.";
      } else if (house.slots.length >= houseCostFor(house, card.type)) {
        canPlay = false;
        help.textContent = "That house is full. Choose another house.";
      } else {
        houseCost = houseCostFor(house, card.type);
        slotsAvailable = houseCost - house.slots.length;
        if (cards.length > slotsAvailable) {
          canPlay = false;
          help.textContent = "This house has room for only " + slotsAvailable +
            " more card" + (slotsAvailable === 1 ? "" : "s") +
            ". Deselect a card or choose another house.";
        } else {
          help.textContent = cards.length + " matching " +
            materialName(card.type) +
            " card" + (cards.length === 1 ? "" : "s") +
            " selected. Click a selected card to remove it.";
        }
      }
      resourceLabel = materialName(card.type);
      label = "Play " + cards.length + " " + resourceLabel +
        " card" + (cards.length === 1 ? "" : "s");
    }

    button.setAttribute("aria-label", label);
    button.title = label;
    button.disabled = !canPlay;
  }

  function setCounterText(element, text, pulseAlso) {
    if (element.textContent === text) {
      return;
    }
    element.textContent = text;
    [element, pulseAlso].forEach(function (target) {
      if (target) {
        target.classList.remove("is-changed");
        void target.offsetWidth;
        target.classList.add("is-changed");
      }
    });
  }

  function renderStatus() {
    document.getElementById("scoreValue").textContent = String(game.score);
    setCounterText(document.getElementById("playPoints"), "Plays: " + game.playPoints);
    document.getElementById("deckValue").textContent = String(game.deck.length);
    setCounterText(document.getElementById("wolfCount"), "Wolves: " + countWolves(game.deck),
      document.getElementById("wolfHead"));
    document.getElementById("gameMessage").textContent = game.dealing ?
      "Dealing cards... " + game.hand.length + " of " + PigsGame.handSize + "." : game.lastMessage;
    var tableCount = PigsGame.tableCardCount(game);
    var tableCountText = document.getElementById("tableCount");
    tableCountText.textContent = "Table " + tableCount + " of " + PigsGame.tableLimit;
    if (tableCount >= PigsGame.tableLimit) {
      tableCountText.classList.add("is-full");
    } else {
      tableCountText.classList.remove("is-full");
    }
    discardHandButton.disabled = game.status !== "playing" || game.dealing || mustPlayWolf();
    viewDeckButton.disabled = game.dealing;
    discardHandButton.title = mustPlayWolf() ? "Play the wolf before discarding your hand." : "";
    document.getElementById("drawPile").setAttribute(
      "aria-label",
      "Draw pile. " + game.deck.length + " cards remaining."
    );
    if (game.deck.length === 0) {
      document.getElementById("drawPile").classList.add("is-empty");
    } else {
      document.getElementById("drawPile").classList.remove("is-empty");
    }

    var endPanel = document.getElementById("endPanel");
    var endTitle = document.getElementById("endTitle");
    var endSummary = document.getElementById("endSummary");
    var endArtwork = document.getElementById("endArtwork");
    endPanel.hidden = game.status === "playing";
    if (game.status !== "playing") {
      recordHighScore(game.finalScore);
    }
    endArtwork.hidden = game.status !== "lost" && game.status !== "won";
    if (game.status === "lost") {
      endArtwork.src = PigsGame.endImages.defeat;
      endArtwork.alt = "Defeat";
      endTitle.textContent = "The wolf got the last pig";
      endSummary.textContent = "You scored " + game.finalScore +
        (game.finalScore === 1 ? " point." : " points.") +
        " Start a new run and see how many houses you can score.";
    } else if (game.status === "won") {
      endArtwork.src = PigsGame.endImages.victory;
      endArtwork.alt = "Victory";
      endTitle.textContent = "You win!";
      endSummary.textContent = "The wolf attacked your house protected by a kettle and chimney. You scored " +
        game.finalScore + (game.finalScore === 1 ? " point." : " points.");
    } else if (game.status === "complete") {
      endTitle.textContent = "The deck is empty";
      endSummary.textContent = "Your final score is " + game.finalScore +
        (game.finalScore === 1 ? " point." : " points.") +
        " Every house you built helped.";
    }
  }

  function restoreFocus(type, id) {
    var selector = type === "card" ? ".hand-card" :
      (type === "pig" ? ".pig-life-card" :
        (type === "accessory" ? ".accessory-target" : ".house-target"));
    var nodes = document.querySelectorAll(selector);
    var attribute = type === "card" ? "data-card-id" :
      (type === "pig" ? "data-pig-index" :
        (type === "accessory" ? "data-accessory-id" : "data-house-id"));
    var i;
    for (i = 0; i < nodes.length; i += 1) {
      if (nodes[i].getAttribute(attribute) === id) {
        nodes[i].focus();
        return;
      }
    }
  }

  function render(focusType, focusId) {
    renderHouses();
    renderAccessories();
    renderPigs();
    renderHand();
    renderSelection();
    renderStatus();
    if (focusType && focusId) {
      restoreFocus(focusType, focusId);
    }
    scheduleDeal();
  }

  function scheduleDeal() {
    var dealingGame = game;
    if (!game.dealing || dealFrame !== null || dealTimer !== null || gameScreen.hidden) {
      return;
    }
    dealFrame = window.requestAnimationFrame(function () {
      dealFrame = null;
      if (game !== dealingGame || gameScreen.hidden) {
        return;
      }
      dealTimer = window.setTimeout(function () {
        var result;
        var wolvesBefore;
        dealTimer = null;
        if (game !== dealingGame || gameScreen.hidden) {
          return;
        }
        wolvesBefore = game.wolvesDrawn;
        result = PigsGame.drawNextCard(game);
        if (!result.success) {
          console.error("Could not deal the next card:", result.error);
          document.getElementById("gameMessage").textContent = result.error;
          return;
        }
        playSound(game.wolvesDrawn > wolvesBefore ? wolfAppearsSoundPath : cardDrawSoundPath);
        saveGame();
        render();
        if (game.status !== "playing") {
          document.getElementById("endRestartButton").focus();
        }
      }, 500);
    });
  }

  function onCardClick(event) {
    var cardId = event.currentTarget.getAttribute("data-card-id");
    var card = null;
    var currentSelection;
    var i;
    var selectedType;

    if (suppressClickCardId === cardId && Date.now() <= suppressClickUntil) {
      suppressClickCardId = null;
      return;
    }

    for (i = 0; i < game.hand.length; i += 1) {
      if (game.hand[i].id === cardId) {
        card = game.hand[i];
        break;
      }
    }
    if (!card) {
      return;
    }
    selectedPigIndex = null;
    selectedAccessoryId = null;
    wolfTargetHouseId = null;

    if (isResource(card.type)) {
      currentSelection = selectedCards();
      selectedType = currentSelection.length > 0 && isResource(currentSelection[0].type) ?
        currentSelection[0].type : null;
      if (selectedType && selectedType !== card.type) {
        selectedCardIds = [cardId];
        game.lastMessage = "Selection changed. Only matching material cards can be played together.";
      } else if (currentSelection.length > 0 && !selectedType) {
        selectedCardIds = [cardId];
      } else if (selectedCardIds.indexOf(cardId) >= 0) {
        selectedCardIds.splice(selectedCardIds.indexOf(cardId), 1);
      } else {
        selectedCardIds.push(cardId);
      }
    } else {
      selectedCardIds = selectedCardIds.length === 1 && selectedCardIds[0] === cardId ?
        [] : [cardId];
    }
    if (selectedCardIds.indexOf(cardId) >= 0) {
      playSound(cardSelectSoundPath);
    }
    render("card", cardId);
  }

  function onHouseClick(event) {
    if (suppressClickHouseId === event.currentTarget.getAttribute("data-house-id") &&
        Date.now() <= suppressClickUntil) {
      suppressClickHouseId = null;
      return;
    }
    if (selectedPigIndex !== null) {
      applyPigProtection(event.currentTarget.getAttribute("data-house-id"));
      return;
    }
    if (selectedAccessoryId !== null) {
      applyAccessoryAttach(
        selectedAccessoryId,
        event.currentTarget.getAttribute("data-house-id")
      );
      return;
    }
    activeHouseId = event.currentTarget.getAttribute("data-house-id");
    activeAccessoryId = null;
    wolfTargetHouseId = selectedCards().length === 1 &&
      (selectedCards()[0].type === "wolf" || selectedCards()[0].type === "pig") ?
      activeHouseId : null;
    render("house", activeHouseId);
  }

  function onAccessoryClick(event) {
    var accessoryId = event.currentTarget.getAttribute("data-accessory-id");
    var accessory = findAccessoryById(accessoryId);
    if (suppressClickAccessoryId === accessoryId && Date.now() <= suppressClickUntil) {
      suppressClickAccessoryId = null;
      return;
    }
    if (!accessory) {
      return;
    }
    if (selectedPigIndex !== null && accessory.type === "feed") {
      applyPigFeeding(accessoryId);
      return;
    }

    selectedCardIds = [];
    wolfTargetHouseId = null;
    selectedPigIndex = null;
    if (accessory.scored && accessory.type === "feed") {
      activeAccessoryId = null;
      selectedAccessoryId = null;
      game.lastMessage = "Select an exposed pig, then choose this feed to make a boar.";
    } else if (accessory.scored) {
      activeAccessoryId = null;
      selectedAccessoryId = selectedAccessoryId === accessoryId ? null : accessoryId;
      game.lastMessage = selectedAccessoryId === null ?
        "Accessory selection cleared." :
      (accessory.type === "hammer" ?
        "Select a built house to use the hammer on." :
        "Select a built house to attach the " +
          PigsGame.cardNames[accessory.type].toLowerCase() + ".");
    } else {
      selectedAccessoryId = null;
      activeAccessoryId = activeAccessoryId === accessoryId ? null : accessoryId;
      game.lastMessage = activeAccessoryId === null ?
        "Accessory build target cleared." :
        "Add " + PigsGame.accessoryNeedText(accessory) + " cards to the " +
          PigsGame.cardNames[accessory.type].toLowerCase() + ".";
    }
    render("accessory", accessoryId);
  }

  function onPigClick(event) {
    var pigIndex = Number(event.currentTarget.getAttribute("data-pig-index"));
    if (suppressClickPigIndex === pigIndex && Date.now() <= suppressClickUntil) {
      suppressClickPigIndex = null;
      return;
    }
    selectedCardIds = [];
    selectedAccessoryId = null;
    activeAccessoryId = null;
    wolfTargetHouseId = null;
    selectedPigIndex = selectedPigIndex === pigIndex ? null : pigIndex;
    game.lastMessage = selectedPigIndex === null ?
      "Pig selection cleared." :
      "Pig selected. Choose a built house or scored feed.";
    render("pig", String(pigIndex));
  }

  function applyCardPlay(cardIds, targetId, boarIndex) {
    var cards = [];
    var card = null;
    var targetHouse;
    var targetAccessory;
    var i;
    var j;
    var result;
    var builtBefore = countBuiltHouses();
    var feedBefore = countScoredAccessories("feed");
    var scoredBefore = countScoredAccessories();
    var wolfHitsHouse = false;
    var wolfHitsBoar = false;
    var wolfTakesPig = false;

    for (i = 0; i < cardIds.length; i += 1) {
      for (j = 0; j < game.hand.length; j += 1) {
        if (game.hand[j].id === cardIds[i]) {
          cards.push(game.hand[j]);
          break;
        }
      }
    }
    if (cards.length === 0) {
      return { success: false, error: "Select a card from your hand first." };
    }
    card = cards[0];
    wolfHitsHouse = card.type === "wolf" && !!targetId && !!findHouseById(targetId);
    wolfHitsBoar = card.type === "wolf" && boarIndex !== null && boarIndex !== undefined;
    wolfTakesPig = card.type === "wolf" && !targetId &&
      (boarIndex === null || boarIndex === undefined);

    if (isResource(card.type)) {
      result = PigsGame.playCards(game, cardIds, targetId);
    } else if (cardIds.length > 1) {
      result = { success: false, error: "Only matching material cards can be played together." };
    } else {
      result = PigsGame.playCard(game, card.id,
          card.type === "wolf" || card.type === "pig" ? targetId : null,
        card.type === "wolf" ? boarIndex : undefined);
    }
    if (!result.success) {
      game.lastMessage = result.error;
      selectedCardIds = cardIds.slice(0);
    } else {
      playSound(cardPlaySoundPath);
      if (countBuiltHouses() > builtBefore) {
        playSound(houseBuiltSoundPath);
      }
      if (countScoredAccessories("feed") > feedBefore) {
        playSound(feedScoredSoundPath);
      }
      if (game.status === "won") {
        playSound(victorySoundPath);
      } else if (game.status === "lost") {
        playSound(defeatSoundPath);
      } else if ((wolfHitsHouse || wolfHitsBoar) && game.status === "playing" &&
          result.wolfDestroyedCard === false) {
        playSound(hitpointHitSoundPath);
      } else if (wolfHitsHouse && result.wolfDestroyedCard === true) {
        playSound(houseDestroyedSoundPath);
      } else if (wolfTakesPig && result.wolfDestroyedCard === true) {
        playSound(pigRemovedSoundPath);
      }
      selectedCardIds = [];
      wolfTargetHouseId = null;
      if (card.type === "house") {
        activeHouseId = game.houses[game.houses.length - 1].id;
        activeAccessoryId = null;
      } else if (isAccessory(card.type)) {
        activeAccessoryId = game.accessories[game.accessories.length - 1].id;
        selectedAccessoryId = null;
      } else if (targetId) {
        targetHouse = findHouseById(targetId);
        targetAccessory = findAccessoryById(targetId);
        if (targetHouse) {
          activeHouseId = targetId;
          activeAccessoryId = null;
        } else if (targetAccessory) {
          if (targetAccessory.scored) {
            activeAccessoryId = null;
            selectedAccessoryId = targetAccessory.type === "feed" ? null : targetId;
          } else {
            activeAccessoryId = targetId;
            selectedAccessoryId = null;
          }
        }
      }
      selectedPigIndex = null;
      if (game.houses.length > 0 && !activeHouse()) {
        activeHouseId = game.houses[0].id;
      }
      saveGame();
    }
    render();
    if (result.success && result.wolfDestroyedCard) {
      shakeScreen("is-wolf-impact");
    } else if (result.success && (countBuiltHouses() > builtBefore ||
        countScoredAccessories() > scoredBefore || wolfHitsBoar)) {
      shakeScreen("is-small-impact");
    }
    if (game.status === "playing") {
      document.getElementById("gameMessage").focus();
    } else {
      document.getElementById("endRestartButton").focus();
    }
    return result;
  }

  function discardHand() {
    var result = PigsGame.discardHand(game);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      playSound(discardSoundPath);
      selectedCardIds = [];
      selectedPigIndex = null;
      selectedAccessoryId = null;
      wolfTargetHouseId = null;
      saveGame();
    }
    render();
    if (game.status === "playing") {
      document.getElementById("gameMessage").focus();
    } else {
      document.getElementById("endRestartButton").focus();
    }
    return result;
  }

  function applyPigProtection(houseId) {
    var result = PigsGame.protectPig(game, houseId);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      playSound(pigProtectedSoundPath);
      activeHouseId = houseId;
      selectedCardIds = [];
      selectedPigIndex = null;
      selectedAccessoryId = null;
      activeAccessoryId = null;
      wolfTargetHouseId = null;
      saveGame();
    }
    render();
    document.getElementById("gameMessage").focus();
    return result;
  }

  function applyAccessoryAttach(accessoryId, houseId) {
    var accessory = findAccessoryById(accessoryId);
    var result = accessory && accessory.type === "hammer" ?
      PigsGame.useHammer(game, accessoryId, houseId) :
      PigsGame.attachAccessory(game, accessoryId, houseId);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      playSound(accessoryAttachedSoundPath);
      activeHouseId = houseId;
      activeAccessoryId = null;
      selectedAccessoryId = null;
      selectedCardIds = [];
      selectedPigIndex = null;
      saveGame();
    }
    render();
    document.getElementById("gameMessage").focus();
    return result;
  }

  function shakeScreen(className) {
    gameScreen.classList.remove("is-wolf-impact");
    gameScreen.classList.remove("is-small-impact");
    void gameScreen.offsetWidth;
    gameScreen.classList.add(className);
  }

  function applyBoarFeeding(boarIndex, feedId) {
    var result = PigsGame.feedBoar(game, boarIndex, feedId);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      playSound(feedScoredSoundPath);
      shakeScreen("is-small-impact");
      selectedPigIndex = null;
      selectedAccessoryId = null;
      activeAccessoryId = null;
      selectedCardIds = [];
      saveGame();
    }
    render();
    document.getElementById("gameMessage").focus();
    return result;
  }

  function applyPigFeeding(feedId) {
    var result = PigsGame.feedPig(game, feedId);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      playSound(feedScoredSoundPath);
      shakeScreen("is-small-impact");
      selectedPigIndex = null;
      selectedAccessoryId = null;
      activeAccessoryId = null;
      selectedCardIds = [];
      saveGame();
    }
    render();
    document.getElementById("gameMessage").focus();
    return result;
  }

  function playSelectedCard() {
    if (selectedCardIds.length > 0) {
      var selected = selectedCards();
      var targetId = selected.length === 1 &&
          (selected[0].type === "wolf" || selected[0].type === "pig") ?
        wolfTargetHouseId :
          (activeAccessoryId || activeHouseId);
      applyCardPlay(selectedCardIds.slice(0), targetId);
    }
  }

  function findAncestorWithAttribute(node, attribute) {
    while (node && node !== document) {
      if (node.getAttribute && node.getAttribute(attribute)) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  function isInside(node, ancestor) {
    while (node) {
      if (node === ancestor) {
        return true;
      }
      node = node.parentNode;
    }
    return false;
  }

  function findDropTarget(x, y) {
    var hit = document.elementFromPoint(x, y);
    var houseNode = findAncestorWithAttribute(hit, "data-house-id");
    var accessoryNode = findAncestorWithAttribute(hit, "data-accessory-id");
    var pigNode = findAncestorWithAttribute(hit, "data-pig-index");
    var boarNode = findAncestorWithAttribute(hit, "data-boar-index");
    var tableSection = document.getElementById("tableSection");
    var drawPile = document.getElementById("drawPile");
    if (houseNode) {
      return { houseId: houseNode.getAttribute("data-house-id") };
    }
    if (accessoryNode) {
      return { accessoryId: accessoryNode.getAttribute("data-accessory-id") };
    }
    if (pigNode) {
      if (dragState && dragState.kind === "hand") {
        return { pigIndex: Number(pigNode.getAttribute("data-pig-index")) };
      }
      return null;
    }
    if (boarNode) {
      return { boarIndex: Number(boarNode.getAttribute("data-boar-index")) };
    }
    if (isInside(hit, document.getElementById("scoringArea"))) {
      return { scoringArea: true };
    }
    if (isInside(hit, drawPile)) {
      return { drawPile: true };
    }
    if (isInside(hit, tableSection)) {
      return { houseId: activeHouseId, onTable: true };
    }
    return null;
  }

  function setScoringArt(fileName) {
    var art = document.querySelector("#scoringArea .scoring-area-art");
    var path = "cards/" + fileName;
    if (art && art.getAttribute("src") !== path) {
      art.setAttribute("src", path);
    }
  }

  function setImageSrc(image, path) {
    if (image && image.getAttribute("src") !== path) {
      image.setAttribute("src", path);
    }
  }

  function restoreHouseArt() {
    // Put each house back to its real art, undoing any drag preview.
    var nodes = document.querySelectorAll("[data-house-id]");
    var house;
    var image;
    var i;

    for (i = 0; i < nodes.length; i += 1) {
      house = findHouseById(nodes[i].getAttribute("data-house-id"));
      image = nodes[i].querySelector(".house-art");
      if (house && image) {
        setImageSrc(image, PigsGame.cardImages[houseArtKey(house)]);
      }
    }
  }

  function updateDropHighlight(target) {
    var dropTargets = document.querySelectorAll(
      ".house-target.is-drop-ready, .house-target.is-drop-invalid, " +
      ".pig-life-card.is-drop-ready, .pig-life-card.is-drop-invalid, " +
      ".accessory-target.is-drop-ready, .accessory-target.is-drop-invalid"
    );
    var board = document.getElementById("houseBoard");
    var drawPile = document.getElementById("drawPile");
    var scoringArea = document.getElementById("scoringArea");
    var houseNode;
    var pigNode;
    var boarNode;
    var accessoryNode;
    var accessory;
    var targetHouse;
    var card;
    var materialDrag;
    var previewMaterial;
    var i;
    var j;

    restoreHouseArt();
    for (i = 0; i < dropTargets.length; i += 1) {
      dropTargets[i].classList.remove("is-drop-ready");
      dropTargets[i].classList.remove("is-drop-invalid");
    }
    board.classList.remove("is-drop-ready");
    drawPile.classList.remove("is-drop-invalid");
    scoringArea.classList.remove("is-drop-ready");
    scoringArea.classList.remove("is-drop-invalid");
    setScoringArt("score-area01.png");
    if (!target) {
      return;
    }
    if (target.scoringArea) {
      setScoringArt("score-area02.png");
      scoringArea.classList.add(canClearDrag() ? "is-drop-ready" : "is-drop-invalid");
      return;
    }
    if (typeof target.pigIndex === "number") {
      pigNode = document.querySelector(
        '[data-pig-index="' + target.pigIndex + '"]'
      );
      if (pigNode) {
        pigNode.classList.add(dragState && dragState.kind === "hand" &&
          isWolfDrag(dragState.cardIds) ? "is-drop-ready" : "is-drop-invalid");
      }
      return;
    }
    if (typeof target.boarIndex === "number") {
      boarNode = document.querySelector('[data-boar-index="' + target.boarIndex + '"]');
      if (boarNode) {
        boarNode.classList.add(dragState && dragState.kind === "hand" &&
          isWolfDrag(dragState.cardIds) ? "is-drop-ready" : "is-drop-invalid");
      }
      return;
    }
    if (target.accessoryId) {
      accessoryNode = document.querySelector(
        '[data-accessory-id="' + target.accessoryId + '"]'
      );
      accessory = findAccessoryById(target.accessoryId);
      if (accessoryNode) {
        if (dragState && (dragState.kind === "pig" || dragState.kind === "boar") && accessory &&
            accessory.type === "feed" && accessory.scored && !mustPlayWolf()) {
          accessoryNode.classList.add("is-drop-ready");
        } else if (dragState && dragState.kind === "hand" && accessory &&
            !accessory.scored && canDropMaterialsOnAccessory(dragState.cardIds, accessory)) {
          accessoryNode.classList.add("is-drop-ready");
        } else {
          accessoryNode.classList.add("is-drop-invalid");
        }
      }
      return;
    }
    if (target.drawPile) {
      drawPile.classList.add("is-drop-invalid");
      return;
    }
    if (target.houseId && target.onTable && isPigHandDrag(dragState && dragState.cardIds)) {
      board.classList.add(mustPlayWolf() ? "is-drop-invalid" : "is-drop-ready");
      return;
    }
    if (target.houseId) {
      houseNode = findAncestorWithAttribute(
        document.querySelector('[data-house-id="' + target.houseId + '"]'),
        "data-house-id"
      );
      if (houseNode) {
        targetHouse = null;
        for (i = 0; i < game.houses.length; i += 1) {
          if (game.houses[i].id === target.houseId) {
            targetHouse = game.houses[i];
            break;
          }
        }
        if (dragState && dragState.kind === "house") {
          houseNode.classList.add("is-drop-invalid");
          return;
        }
        if (dragState && dragState.kind === "pig") {
          if (!targetHouse || !targetHouse.builtMaterial ||
              !PigsGame.houseHasRoom(targetHouse) || game.pigs === 0 || mustPlayWolf()) {
            houseNode.classList.add("is-drop-invalid");
            return;
          }
        } else if (dragState && dragState.kind === "hand") {
          if (isPigHandDrag(dragState.cardIds)) {
            if (!targetHouse || !targetHouse.builtMaterial ||
                !PigsGame.houseHasRoom(targetHouse) || mustPlayWolf()) {
              houseNode.classList.add("is-drop-invalid");
              return;
            }
            houseNode.classList.add("is-drop-ready");
            return;
          }
          if (isWolfDrag(dragState.cardIds)) {
            if (!targetHouse || !targetHouse.builtMaterial) {
              houseNode.classList.add("is-drop-invalid");
              return;
            }
            houseNode.classList.add("is-drop-ready");
            return;
          }
          materialDrag = false;
          previewMaterial = null;
          for (i = 0; i < dragState.cardIds.length; i += 1) {
            for (j = 0; j < game.hand.length; j += 1) {
              if (game.hand[j].id === dragState.cardIds[i]) {
                card = game.hand[j];
                if (isResource(card.type)) {
                  materialDrag = true;
                  previewMaterial = previewMaterial || card.type;
                }
                break;
              }
            }
          }
          if (materialDrag && (!targetHouse || targetHouse.builtMaterial)) {
            houseNode.classList.add("is-drop-invalid");
            return;
          }
        } else if (dragState && dragState.kind === "accessory") {
          accessory = findAccessoryById(dragState.accessoryId);
          if (!accessory || accessory.type === "feed" || !accessory.scored || !targetHouse ||
              !targetHouse.builtMaterial ||
              (accessory.type === "hammer" ?
                !PigsGame.houseCanUseHammer(targetHouse) :
                !PigsGame.houseHasRoom(targetHouse))) {
            houseNode.classList.add("is-drop-invalid");
            return;
          }
        }
        if (previewMaterial && targetHouse && !targetHouse.builtMaterial &&
            (targetHouse.slots.length === 0 || targetHouse.slots[0] === previewMaterial)) {
          setImageSrc(houseNode.querySelector(".house-art"),
            PigsGame.cardImages[houseArtKey({ slots: [previewMaterial], builtMaterial: null })]);
        }
        houseNode.classList.add("is-drop-ready");
      }
    } else {
      board.classList.add("is-drop-ready");
    }
  }

  function canClearDrag() {
    var accessory;
    if (!dragState) {
      return false;
    }
    if (dragState.kind === "house") {
      return true;
    }
    if (dragState.kind === "accessory") {
      accessory = findAccessoryById(dragState.accessoryId);
      return !!accessory && accessory.scored;
    }
    return false;
  }

  function clearDrag() {
    var source = dragState ? dragState.source : null;
    if (source) {
      source.classList.remove("is-dragging");
    }
    if (dragGhost && dragGhost.parentNode) {
      dragGhost.parentNode.removeChild(dragGhost);
    }
    dragGhost = null;
    dragState = null;
    document.body.classList.remove("is-dragging");
    updateDropHighlight(null);
  }

  function startDrag(event) {
    var source = dragState.source;
    var cardId;
    var selected;
    var cardIds = [];
    var count;
    var badge;

    dragState.started = true;
    if (dragState.kind === "hand") {
      cardId = source.getAttribute("data-card-id");
      selected = selectedCardIds.indexOf(cardId) >= 0;
      cardIds = selected ? selectedCardIds.slice(0) : [cardId];
      dragState.cardIds = cardIds;
    }
    source.classList.add("is-dragging");
    document.body.classList.add("is-dragging");
    dragGhost = source.cloneNode(true);
    dragGhost.classList.remove("is-dragging");
    dragGhost.classList.add("drag-ghost");
    dragGhost.style.width = source.offsetWidth + "px";
    if (dragState.kind === "pig") {
      dragGhost.classList.add("drag-ghost-pig");
    } else if (dragState.kind === "accessory") {
      dragGhost.classList.add("drag-ghost-accessory");
    }
    dragGhost.setAttribute("aria-hidden", "true");
    dragGhost.removeAttribute("data-card-id");
    dragGhost.removeAttribute("data-accessory-id");
    dragGhost.style.left = event.clientX + "px";
    dragGhost.style.top = event.clientY + "px";
    if (cardIds.length > 1) {
      count = cardIds.length;
      badge = element("span", "drag-ghost-count", "×" + count);
      dragGhost.appendChild(badge);
    }
    document.body.appendChild(dragGhost);
    event.preventDefault();
    updateDrag(event);
  }

  function updateDrag(event) {
    var target;
    if (!dragState || !dragState.started) {
      return;
    }
    if (dragGhost) {
      dragGhost.style.left = event.clientX + "px";
      dragGhost.style.top = event.clientY + "px";
    }
    target = findDropTarget(event.clientX, event.clientY);
    updateDropHighlight(target);
    if (event.cancelable) {
      event.preventDefault();
    }
  }

  function onCardPointerDown(event) {
    if (event.button !== 0 || dragState || game.dealing) {
      return;
    }
    dragState = {
      pointerId: event.pointerId,
      kind: "hand",
      source: event.currentTarget,
      cardId: event.currentTarget.getAttribute("data-card-id"),
      startX: event.clientX,
      startY: event.clientY,
      started: false
    };
  }

  function onAccessoryPointerDown(event) {
    var accessory = findAccessoryById(event.currentTarget.getAttribute("data-accessory-id"));
    if (event.button !== 0 || dragState || game.status !== "playing" || game.dealing) {
      return;
    }
    dragState = {
      pointerId: event.pointerId,
      kind: "accessory",
      source: event.currentTarget,
      accessoryId: event.currentTarget.getAttribute("data-accessory-id"),
      startX: event.clientX,
      startY: event.clientY,
      started: false
    };
  }

  function onHousePointerDown(event) {
    var house = findHouseById(event.currentTarget.getAttribute("data-house-id"));
    if (event.button !== 0 || dragState || game.status !== "playing" || game.dealing ||
        !house || !house.builtMaterial) {
      return;
    }
    dragState = {
      pointerId: event.pointerId,
      kind: "house",
      source: event.currentTarget,
      houseId: house.id,
      startX: event.clientX,
      startY: event.clientY,
      started: false
    };
  }

  function onBoarPointerDown(event) {
    if (event.button !== 0 || dragState || game.status !== "playing" ||
        game.dealing || mustPlayWolf()) {
      return;
    }
    dragState = {
      pointerId: event.pointerId,
      kind: "boar",
      source: event.currentTarget,
      boarIndex: Number(event.currentTarget.getAttribute("data-boar-index")),
      startX: event.clientX,
      startY: event.clientY,
      started: false
    };
  }

  function onPigPointerDown(event) {
    if (event.button !== 0 || dragState || game.status !== "playing" ||
        game.dealing || mustPlayWolf()) {
      return;
    }
    dragState = {
      pointerId: event.pointerId,
      kind: "pig",
      source: event.currentTarget,
      pigIndex: Number(event.currentTarget.getAttribute("data-pig-index")),
      startX: event.clientX,
      startY: event.clientY,
      started: false
    };
  }

  function onPointerMove(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }
    if (!dragState.started) {
      var deltaX = event.clientX - dragState.startX;
      var deltaY = event.clientY - dragState.startY;
      if (Math.sqrt(deltaX * deltaX + deltaY * deltaY) < 8) {
        return;
      }
      startDrag(event);
    } else {
      updateDrag(event);
    }
  }

  function onPointerUp(event) {
    var target;
    var cardIds;
    var cardId;
    var dragKind;
    var accessoryId;
    var houseId;
    var boarIndex;
    var itemId;
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }
    if (!dragState.started) {
      clearDrag();
      return;
    }

    target = findDropTarget(event.clientX, event.clientY);
    dragKind = dragState.kind;
    cardIds = dragKind === "hand" ? dragState.cardIds.slice(0) : [];
    cardId = dragState.cardId;
    accessoryId = dragState.accessoryId;
    houseId = dragState.houseId;
    boarIndex = dragState.boarIndex;
    itemId = dragKind === "house" ? houseId : accessoryId;
    if (event.cancelable) {
      event.preventDefault();
    }
    if (dragKind === "hand") {
      suppressClickCardId = cardId;
      suppressClickUntil = Date.now() + 400;
    } else if (dragKind === "pig") {
      suppressClickPigIndex = dragState.pigIndex;
      suppressClickUntil = Date.now() + 400;
    } else if (dragKind === "house") {
      suppressClickHouseId = houseId;
      suppressClickUntil = Date.now() + 400;
    } else {
      suppressClickAccessoryId = accessoryId;
      suppressClickUntil = Date.now() + 400;
    }
    clearDrag();

    if (target) {
      if (target.scoringArea) {
        if (dragKind === "house" || dragKind === "accessory") {
          applyScoredClear(itemId);
        } else {
          game.lastMessage = "Drag built houses or scored cards onto the scoring area.";
          render();
        }
      } else if (dragKind === "house") {
        game.lastMessage = "Drag the built house onto the scoring area to score it.";
        render();
      } else if (dragKind === "boar") {
        if (target.accessoryId) {
          applyBoarFeeding(boarIndex, target.accessoryId);
        } else {
          game.lastMessage = "Drop a boar onto scored feed to heal it.";
          render();
        }
      } else if (dragKind === "pig") {

        if (target.accessoryId) {
          applyPigFeeding(target.accessoryId);
        } else if (target.houseId) {
          applyPigProtection(target.houseId);
        } else {
          game.lastMessage = "Drop a pig onto a built house or scored feed.";
          render();
        }
      } else if (dragKind === "accessory" && target.houseId) {
        applyAccessoryAttach(accessoryId, target.houseId);
      } else if (dragKind === "hand" && target.drawPile) {
        selectedCardIds = cardIds.slice(0);
        game.lastMessage = "Use the discard button to shuffle your entire hand into the draw pile.";
        render();
        document.getElementById("gameMessage").focus();
      } else if (typeof target.boarIndex === "number") {
        if (isWolfDrag(cardIds)) {
          applyCardPlay(cardIds, null, target.boarIndex);
        } else {
          selectedCardIds = cardIds.slice(0);
          game.lastMessage = "Only a wolf can be dropped on a boar to damage it.";
          render();
          document.getElementById("gameMessage").focus();
        }
      } else if (typeof target.pigIndex === "number") {
        if (isWolfDrag(cardIds)) {
          applyCardPlay(cardIds, null);
        } else {
          selectedCardIds = cardIds.slice(0);
          game.lastMessage = "Only a wolf can be dropped on a pig to remove it.";
          render();
          document.getElementById("gameMessage").focus();
        }
      } else if (dragKind === "hand" && target.accessoryId) {
        applyCardPlay(cardIds, target.accessoryId);
      } else if (dragKind === "hand" && target.onTable && isPigHandDrag(cardIds)) {
        applyCardPlay(cardIds, null);
      } else if (dragKind === "hand") {
        applyCardPlay(cardIds, target.houseId || null);
      } else {
        game.lastMessage = "Drop the scored accessory onto a built house to attach it.";
        render();
      }
    } else {
      if (dragKind === "hand") {
        selectedCardIds = cardIds.slice(0);
        game.lastMessage = "Drop cards onto a house or the table.";
      } else if (dragKind === "accessory") {
        game.lastMessage = "Drop the scored accessory onto a built house to attach it.";
      } else if (dragKind === "house") {
        game.lastMessage = "Drag the built house onto the scoring area to score it.";
      } else if (dragKind === "boar") {
        game.lastMessage = "Drop a boar onto scored feed to heal it.";
      } else {
        game.lastMessage = "Drop a pig onto a built house or scored feed.";
      }
      render();
    }
  }

  function applyScoredClear(itemId) {
    var result = PigsGame.clearScoredItem(game, itemId);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      playSound(feedScoredSoundPath);
      if (activeAccessoryId === itemId) {
        activeAccessoryId = null;
      }
      if (selectedAccessoryId === itemId) {
        selectedAccessoryId = null;
      }
      if (game.houses.length > 0 && !activeHouse()) {
        activeHouseId = game.houses[0].id;
      } else if (game.houses.length === 0) {
        activeHouseId = null;
      }
      selectedCardIds = [];
      selectedPigIndex = null;
      wolfTargetHouseId = null;
      saveGame();
    }
    render();
    if (game.status === "playing") {
      document.getElementById("gameMessage").focus();
    } else {
      document.getElementById("endRestartButton").focus();
    }
    return result;
  }

  function onPointerCancel(event) {
    if (dragState && event.pointerId === dragState.pointerId) {
      clearDrag();
    }
  }

  function showRules() {
    if (typeof rulesDialog.showModal === "function") {
      rulesDialog.showModal();
    } else {
      rulesDialog.setAttribute("open", "open");
    }
  }

  function showDeck() {
    var counts = {};
    var types = Object.keys(PigsGame.cardNames);
    var container = document.getElementById("deckCards");
    var summary = document.getElementById("deckSummary");
    var group;
    var grid;
    var heading;
    var image;
    var type;
    var i;
    var j;

    for (i = 0; i < game.deck.length; i += 1) {
      type = game.deck[i].type;
      counts[type] = (counts[type] || 0) + 1;
    }
    summary.textContent = game.deck.length === 0 ?
      "No cards remain in the draw pile." :
      game.deck.length + " card" + (game.deck.length === 1 ? "" : "s") +
        " remaining, grouped by type. Draw order is hidden.";
    container.textContent = "";
    for (i = 0; i < types.length; i += 1) {
      type = types[i];
      if (!counts[type]) {
        continue;
      }
      group = element("section", "deck-group");
      heading = element("h3", "", PigsGame.cardNames[type] + " (" + counts[type] + ")");
      heading.id = "deck-group-" + type;
      group.setAttribute("aria-labelledby", heading.id);
      group.appendChild(heading);
      grid = element("div", "deck-card-grid");
      for (j = 0; j < counts[type]; j += 1) {
        image = element("img");
        image.src = PigsGame.cardImages[type];
        image.alt = PigsGame.cardNames[type];
        grid.appendChild(image);
      }
      group.appendChild(grid);
      container.appendChild(group);
    }
    if (typeof deckDialog.showModal === "function") {
      deckDialog.showModal();
    } else {
      deckDialog.setAttribute("open", "open");
      closeDeckButton.focus();
    }
  }

  function closeDeck() {
    if (typeof deckDialog.close === "function") {
      deckDialog.close();
    } else {
      deckDialog.removeAttribute("open");
      viewDeckButton.focus();
    }
  }

  function closeRules() {
    if (typeof rulesDialog.close === "function") {
      rulesDialog.close();
    } else {
      rulesDialog.removeAttribute("open");
    }
  }

  newGameButton.addEventListener("click", startNewGame);
  continueButton.addEventListener("click", continueGame);
  rulesStartButton.addEventListener("click", function () {
    closeRules();
    startNewGame();
  });
  rulesButton.addEventListener("click", showRules);
  closeRulesButton.addEventListener("click", closeRules);
  menuButton.addEventListener("click", showTitle);
  endMenuButton.addEventListener("click", showTitle);
  restartButton.addEventListener("click", startNewGame);
  endRestartButton.addEventListener("click", startNewGame);
  playCardButton.addEventListener("click", playSelectedCard);
  discardHandButton.addEventListener("click", discardHand);
  viewDeckButton.addEventListener("click", showDeck);
  closeDeckButton.addEventListener("click", closeDeck);
  [newGameButton, continueButton, rulesStartButton, rulesButton, closeRulesButton,
    menuButton, endMenuButton, restartButton, endRestartButton, viewDeckButton,
    closeDeckButton].forEach(function (button) {
    button.addEventListener("click", function () {
      playSound(buttonClickSoundPath);
    });
  });
  gameScreen.addEventListener("animationend", function (event) {
    if (event.target.classList.contains("game-content") &&
        (event.animationName === "wolf-impact" || event.animationName === "small-impact")) {
      gameScreen.classList.remove("is-wolf-impact");
      gameScreen.classList.remove("is-small-impact");
    }
  });
  document.addEventListener("pointermove", onPointerMove, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerCancel, true);

  showTitle();
}());
