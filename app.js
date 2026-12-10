(function () {
  "use strict";

  var titleScreen = document.getElementById("titleScreen");
  var gameScreen = document.getElementById("gameScreen");
  var newGameButton = document.getElementById("newGameButton");
  var rulesButton = document.getElementById("rulesButton");
  var rulesDialog = document.getElementById("rulesDialog");
  var closeRulesButton = document.getElementById("closeRulesButton");
  var rulesStartButton = document.getElementById("rulesStartButton");
  var menuButton = document.getElementById("menuButton");
  var restartButton = document.getElementById("restartButton");
  var endRestartButton = document.getElementById("endRestartButton");
  var endMenuButton = document.getElementById("endMenuButton");
  var playCardButton = document.getElementById("playCardButton");
  var game = null;
  var selectedCardId = null;
  var activeHouseId = null;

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

  function showTitle() {
    titleScreen.hidden = false;
    gameScreen.hidden = true;
    newGameButton.focus();
  }

  function showGame() {
    titleScreen.hidden = true;
    gameScreen.hidden = false;
  }

  function startNewGame() {
    game = PigsGame.startGame();
    selectedCardId = null;
    activeHouseId = game.houses.length > 0 ? game.houses[0].id : null;
    showGame();
    render();
    if (game.status === "playing" && game.hand.length > 0) {
      restoreFocus("card", game.hand[0].id);
    } else {
      document.getElementById("endRestartButton").focus();
    }
  }

  function selectedCard() {
    var i;
    if (!game || !selectedCardId) {
      return null;
    }
    for (i = 0; i < game.hand.length; i += 1) {
      if (game.hand[i].id === selectedCardId) {
        return game.hand[i];
      }
    }
    return null;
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

  function renderHouses() {
    var board = document.getElementById("houseBoard");
    var i;
    var j;
    var house;
    var button;
    var image;
    var slots;
    var slot;
    var resourceImage;
    var stateText;
    var countText;
    var isActive;

    board.textContent = "";
    for (i = 0; i < game.houses.length; i += 1) {
      house = game.houses[i];
      isActive = house.id === activeHouseId;
      button = element("button", "house-target" + (isActive ? " is-active" : ""));
      button.type = "button";
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
      button.setAttribute("aria-label", "House " + (i + 1) + ", " +
        house.slots.length + " of 3 " +
        (house.slots.length > 0 ? PigsGame.cardNames[house.slots[0]].toLowerCase() + " materials" : "materials") +
        (isActive ? ", selected" : ", select this house"));
      button.disabled = game.status !== "playing";
      button.setAttribute("data-house-id", house.id);

      image = element("img", "house-art");
      image.src = PigsGame.cardImages.house;
      image.alt = "";
      button.appendChild(image);

      slots = element("span", "house-slots");
      for (j = 0; j < 3; j += 1) {
        slot = element("span", "house-slot");
        if (house.slots[j]) {
          resourceImage = element("img", "slot-card");
          resourceImage.src = PigsGame.cardImages[house.slots[j]];
          resourceImage.alt = PigsGame.cardNames[house.slots[j]];
          slot.appendChild(resourceImage);
        }
        slots.appendChild(slot);
      }
      button.appendChild(slots);

      stateText = house.slots.length === 0 ?
        "Ready for materials" :
        house.slots.length + " of 3 " + PigsGame.cardNames[house.slots[0]].toLowerCase() + " cards";
      countText = "House " + (i + 1) + " · " + stateText;
      button.appendChild(element("span", "house-caption", countText));
      if (house.scoredCount > 0) {
        button.appendChild(element("span", "score-stamp", "Scored " + house.scoredCount + "×"));
      }
      button.addEventListener("click", onHouseClick);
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

    hand.textContent = "";
    document.getElementById("handCount").textContent = String(game.hand.length);

    for (i = 0; i < game.hand.length; i += 1) {
      card = game.hand[i];
      typeName = PigsGame.cardNames[card.type];
      label = card.type === "house" ? "New house" : typeName;
      button = element("button", "hand-card" + (selectedCardId === card.id ? " is-selected" : ""));
      button.type = "button";
      button.disabled = game.status !== "playing";
      button.setAttribute("aria-pressed", selectedCardId === card.id ? "true" : "false");
      button.setAttribute("aria-label", "Select " + label + " card");
      button.setAttribute("data-card-id", card.id);

      image = element("img", "card-art");
      image.src = PigsGame.cardImages[card.type];
      image.alt = "";
      button.appendChild(image);
      button.appendChild(element("span", "card-label", label));
      button.addEventListener("click", onCardClick);
      hand.appendChild(button);
    }
  }

  function renderSelection() {
    var controls = document.getElementById("selectionControls");
    var help = document.getElementById("selectionHelp");
    var button = document.getElementById("playCardButton");
    var card = selectedCard();
    var house = activeHouse();
    var canPlay = game.status === "playing" && card !== null;
    var label;

    controls.hidden = !card;
    if (!card) {
      button.disabled = true;
      return;
    }

    if (card.type === "house") {
      help.textContent = "This adds a new house to your table.";
      label = "Play house card";
    } else if (card.type === "pig") {
      help.textContent = "This adds one pig to your lives.";
      label = "Play pig card";
    } else {
      if (!house) {
        canPlay = false;
        help.textContent = "Select a house on the table first.";
      } else if (house.slots.length > 0 && house.slots[0] !== card.type) {
        canPlay = false;
        help.textContent = "This house needs " +
          PigsGame.cardNames[house.slots[0]].toLowerCase() + ", not " +
          PigsGame.cardNames[card.type].toLowerCase() + ". Choose another house.";
      } else if (house.slots.length >= 3) {
        canPlay = false;
        help.textContent = "That house is full. Choose another house.";
      } else {
        help.textContent = "Add " + PigsGame.cardNames[card.type].toLowerCase() +
          " to House " + (game.houses.indexOf(house) + 1) + ".";
      }
      label = "Play " + PigsGame.cardNames[card.type].toLowerCase();
    }

    button.textContent = label;
    button.disabled = !canPlay;
  }

  function renderStatus() {
    document.getElementById("scoreValue").textContent = String(game.score);
    document.getElementById("pigValue").textContent = String(game.pigs);
    document.getElementById("deckValue").textContent = String(game.deck.length);
    document.getElementById("gameMessage").textContent = game.lastMessage;

    var endPanel = document.getElementById("endPanel");
    var endTitle = document.getElementById("endTitle");
    var endSummary = document.getElementById("endSummary");
    endPanel.hidden = game.status === "playing";
    if (game.status === "lost") {
      endTitle.textContent = "The wolf got the last pig";
      endSummary.textContent = "You scored " + game.finalScore +
        (game.finalScore === 1 ? " point." : " points.") +
        " Start a new run and see how many houses you can score.";
    } else if (game.status === "complete") {
      endTitle.textContent = "The deck is empty";
      endSummary.textContent = "Your final score is " + game.finalScore +
        (game.finalScore === 1 ? " point." : " points.") +
        " Every house you built helped.";
    }
  }

  function restoreFocus(type, id) {
    var selector = type === "card" ? ".hand-card" : ".house-target";
    var nodes = document.querySelectorAll(selector);
    var attribute = type === "card" ? "data-card-id" : "data-house-id";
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
    renderHand();
    renderSelection();
    renderStatus();
    if (focusType && focusId) {
      restoreFocus(focusType, focusId);
    }
  }

  function onCardClick(event) {
    selectedCardId = event.currentTarget.getAttribute("data-card-id");
    render("card", selectedCardId);
  }

  function onHouseClick(event) {
    activeHouseId = event.currentTarget.getAttribute("data-house-id");
    render("house", activeHouseId);
  }

  function playSelectedCard() {
    var card = selectedCard();
    var house = activeHouse();
    var result;

    if (!card) {
      return;
    }

    result = PigsGame.playCard(game, card.id, card.type === "straw" ||
      card.type === "stick" || card.type === "brick" ? (house ? house.id : null) : null);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      selectedCardId = null;
      if (game.houses.length > 0 && !activeHouse()) {
        activeHouseId = game.houses[0].id;
      }
    }
    render();
    if (game.status === "playing") {
      document.getElementById("gameMessage").focus();
    } else {
      document.getElementById("endRestartButton").focus();
    }
  }

  function showRules() {
    if (typeof rulesDialog.showModal === "function") {
      rulesDialog.showModal();
    } else {
      rulesDialog.setAttribute("open", "open");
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

  showTitle();
}());
