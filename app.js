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
  var discardCardButton = document.getElementById("discardCardButton");
  var game = null;
  var selectedCardIds = [];
  var selectedPigIndex = null;
  var activeHouseId = null;
  var dragState = null;
  var dragGhost = null;
  var suppressClickCardId = null;
  var suppressClickPigIndex = null;
  var suppressClickUntil = 0;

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
    selectedCardIds = [];
    selectedPigIndex = null;
    activeHouseId = game.houses.length > 0 ? game.houses[0].id : null;
    showGame();
    render();
    if (game.status === "playing" && game.hand.length > 0) {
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

  function materialName(type) {
    return type === "straw" ? "straw" : (type === "stick" ? "stick" : "brick");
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

  function isWolfDrag(cardIds) {
    var i;
    if (!game || !cardIds || cardIds.length !== 1) {
      return false;
    }
    for (i = 0; i < game.hand.length; i += 1) {
      if (game.hand[i].id === cardIds[0]) {
        return game.hand[i].type === "wolf";
      }
    }
    return false;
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
    var stateText;
    var countText;
    var hitpointsLeft;
    var isActive;

    board.textContent = "";
    for (i = 0; i < game.houses.length; i += 1) {
      house = game.houses[i];
      hitpointsLeft = 0;
      for (j = 0; j < house.hitPoints.length; j += 1) {
        if (house.hitPoints[j]) {
          hitpointsLeft += 1;
        }
      }
      isActive = house.id === activeHouseId;
      button = element("button", "house-target" + (isActive ? " is-active" : ""));
      button.type = "button";
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
      button.setAttribute("aria-label", "House " + (i + 1) + ", " +
        (house.builtMaterial ?
          materialName(house.builtMaterial) + " house, " + hitpointsLeft + " of " +
            house.hitPoints.length + " hitpoints remaining" :
          house.slots.length + " of 3 " +
            (house.slots.length > 0 ? materialName(house.slots[0]) + " materials" : "materials")) +
        (house.protectedPigs > 0 ? ", protects a pig from wolves" : "") +
        (isActive ? ", selected" : ", select this house"));
      button.disabled = game.status !== "playing";
      button.setAttribute("data-house-id", house.id);

      face = element("span", "house-face");
      image = element("img", "house-art");
      image.src = house.builtMaterial ?
        PigsGame.cardImages.scoredHouse : PigsGame.cardImages.house;
      image.alt = "";
      face.appendChild(image);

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
        face.appendChild(slots);
      }
      button.appendChild(face);

      if (house.protectedPigs > 0) {
        protectedPigImage = element("img", "protected-pig-card");
        protectedPigImage.src = PigsGame.cardImages.pig;
        protectedPigImage.alt = "Protected pig";
        protectedPigImage.setAttribute("draggable", "false");
        button.appendChild(protectedPigImage);
      }

      stateText = house.builtMaterial ?
        materialName(house.builtMaterial) + " · " +
          hitpointsLeft + "/" + house.hitPoints.length + " HP" :
        (house.slots.length === 0 ?
          "Ready for materials" :
          house.slots.length + " of 3 " + materialName(house.slots[0]) + " cards");
      if (house.protectedPigs > 0) {
        stateText += " · pig safe";
      }
      countText = "House " + (i + 1) + " · " + stateText;
      button.appendChild(element("span", "house-caption", countText));
      if (house.builtMaterial) {
        button.appendChild(element("span", "score-stamp",
          "Built +" + PigsGame.points[house.builtMaterial]));
      }
      button.addEventListener("click", onHouseClick);
      board.appendChild(button);
    }
  }

  function renderPigs() {
    var board = document.getElementById("houseCards");
    var button;
    var image;
    var i;

    board.setAttribute("aria-label", "Houses and " + game.pigs + " exposed pig cards");
    for (i = 0; i < game.pigs; i += 1) {
      button = element("button", "pig-life-card" +
        (selectedPigIndex === i ? " is-selected" : "") +
        (mustPlayWolf() ? " is-disabled" : ""));
      button.type = "button";
      button.disabled = game.status !== "playing" || mustPlayWolf();
      button.setAttribute("aria-pressed", selectedPigIndex === i ? "true" : "false");
      button.setAttribute("aria-label", "Pig " + (i + 1) + " of " + game.pigs +
        ". Select it, then choose a built house to protect it.");
      button.setAttribute("data-pig-index", String(i));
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
    document.getElementById("handCount").textContent = String(game.hand.length);

    for (i = 0; i < game.hand.length; i += 1) {
      card = game.hand[i];
      typeName = PigsGame.cardNames[card.type];
      label = card.type === "house" ? "New house" :
        (card.type === "wolf" ? "Wolf - play now" : typeName);
      button = element("button", "hand-card" +
        (selectedCardIds.indexOf(card.id) >= 0 ? " is-selected" : ""));
      button.type = "button";
      button.disabled = game.status !== "playing" ||
        (wolfMustPlay && card.type !== "wolf");
      button.setAttribute("aria-pressed", selectedCardIds.indexOf(card.id) >= 0 ? "true" : "false");
      button.setAttribute("aria-label", card.type === "wolf" ?
        "Wolf card. You must play it before any other card." :
        (wolfMustPlay ? label + " card. Play the wolf first." : "Select " + label + " card"));
      button.setAttribute("data-card-id", card.id);
      button.setAttribute("draggable", "false");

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
    var discardButton = document.getElementById("discardCardButton");
    var cards = selectedCards();
    var card = cards.length > 0 ? cards[0] : null;
    var house = activeHouse();
    var canPlay = game.status === "playing" && card !== null;
    var label;
    var slotsAvailable;
    var resourceLabel;

    controls.hidden = !card;
    if (!card) {
      button.disabled = true;
      discardButton.disabled = true;
      return;
    }

    if (card.type === "wolf") {
      help.textContent = "Play the wolf before any other card. Drag it onto an exposed pig or use the play button.";
      label = "Play wolf";
    } else if (card.type === "house") {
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
          materialName(house.slots[0]) + ", not " +
          materialName(card.type) + ". Choose another house.";
      } else if (house.slots.length >= 3) {
        canPlay = false;
        help.textContent = "That house is full. Choose another house.";
      } else {
        slotsAvailable = 3 - house.slots.length;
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

    button.textContent = label;
    button.disabled = !canPlay;
    discardButton.disabled = game.status !== "playing" ||
      cards.length !== 1 || card.type === "wolf" || mustPlayWolf();
    if (cards.length > 1) {
      help.textContent += " Discard one card at a time.";
    } else if (mustPlayWolf()) {
      help.textContent += " Play the wolf before discarding.";
    } else if (card.type === "wolf") {
      help.textContent += " Wolves must be played, not discarded.";
    }
  }

  function renderStatus() {
    document.getElementById("scoreValue").textContent = String(game.score);
    document.getElementById("deckValue").textContent = String(game.deck.length);
    document.getElementById("gameMessage").textContent = game.lastMessage;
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
    var selector = type === "card" ? ".hand-card" :
      (type === "pig" ? ".pig-life-card" : ".house-target");
    var nodes = document.querySelectorAll(selector);
    var attribute = type === "card" ? "data-card-id" :
      (type === "pig" ? "data-pig-index" : "data-house-id");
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
    renderPigs();
    renderHand();
    renderSelection();
    renderStatus();
    if (focusType && focusId) {
      restoreFocus(focusType, focusId);
    }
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
    render("card", cardId);
  }

  function onHouseClick(event) {
    if (selectedPigIndex !== null) {
      applyPigProtection(event.currentTarget.getAttribute("data-house-id"));
      return;
    }
    activeHouseId = event.currentTarget.getAttribute("data-house-id");
    render("house", activeHouseId);
  }

  function onPigClick(event) {
    var pigIndex = Number(event.currentTarget.getAttribute("data-pig-index"));
    if (suppressClickPigIndex === pigIndex && Date.now() <= suppressClickUntil) {
      suppressClickPigIndex = null;
      return;
    }
    selectedCardIds = [];
    selectedPigIndex = selectedPigIndex === pigIndex ? null : pigIndex;
    game.lastMessage = selectedPigIndex === null ?
      "Pig selection cleared." :
      "Pig selected. Choose a built house to protect it.";
    render("pig", String(pigIndex));
  }

  function applyCardPlay(cardIds, houseId) {
    var cards = [];
    var card = null;
    var i;
    var j;
    var result;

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

    if (isResource(card.type)) {
      result = PigsGame.playCards(game, cardIds, houseId);
    } else if (cardIds.length > 1) {
      result = { success: false, error: "Only matching material cards can be played together." };
    } else {
      result = PigsGame.playCard(game, card.id, null);
    }
    if (!result.success) {
      game.lastMessage = result.error;
      selectedCardIds = cardIds.slice(0);
    } else {
      selectedCardIds = [];
      if (card.type === "house") {
        activeHouseId = game.houses[game.houses.length - 1].id;
      } else if (houseId) {
        activeHouseId = houseId;
      }
      selectedPigIndex = null;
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
    return result;
  }

  function applyCardDiscard(cardIds) {
    var result;
    if (cardIds.length !== 1) {
      game.lastMessage = "Select one card at a time to discard.";
      render();
      document.getElementById("gameMessage").focus();
      return { success: false, error: game.lastMessage };
    }

    result = PigsGame.discardCard(game, cardIds[0]);
    if (!result.success) {
      game.lastMessage = result.error;
    } else {
      selectedCardIds = [];
      selectedPigIndex = null;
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
      activeHouseId = houseId;
      selectedCardIds = [];
      selectedPigIndex = null;
    }
    render();
    document.getElementById("gameMessage").focus();
    return result;
  }

  function playSelectedCard() {
    if (selectedCardIds.length > 0) {
      applyCardPlay(selectedCardIds.slice(0), activeHouseId);
    }
  }

  function discardSelectedCard() {
    if (selectedCardIds.length > 0) {
      applyCardDiscard(selectedCardIds.slice(0));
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
    var pigNode = findAncestorWithAttribute(hit, "data-pig-index");
    var tableSection = document.getElementById("tableSection");
    var drawPile = document.getElementById("drawPile");
    if (houseNode) {
      return { houseId: houseNode.getAttribute("data-house-id") };
    }
    if (pigNode) {
      if (dragState && dragState.kind === "hand") {
        return { pigIndex: Number(pigNode.getAttribute("data-pig-index")) };
      }
      return null;
    }
    if (isInside(hit, drawPile)) {
      return { discard: true };
    }
    if (isInside(hit, tableSection)) {
      return { houseId: activeHouseId };
    }
    return null;
  }

  function updateDropHighlight(target) {
    var dropTargets = document.querySelectorAll(
      ".house-target.is-drop-ready, .house-target.is-drop-invalid, " +
      ".pig-life-card.is-drop-ready, .pig-life-card.is-drop-invalid"
    );
    var board = document.getElementById("houseBoard");
    var drawPile = document.getElementById("drawPile");
    var houseNode;
    var pigNode;
    var targetHouse;
    var card;
    var materialDrag;
    var i;
    var j;

    for (i = 0; i < dropTargets.length; i += 1) {
      dropTargets[i].classList.remove("is-drop-ready");
      dropTargets[i].classList.remove("is-drop-invalid");
    }
    board.classList.remove("is-drop-ready");
    drawPile.classList.remove("is-drop-ready");
    drawPile.classList.remove("is-drop-invalid");
    if (!target) {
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
    if (target.discard) {
      if (dragState && dragState.kind === "hand" &&
          dragState.cardIds.length === 1 && !mustPlayWolf()) {
        for (i = 0; i < game.hand.length; i += 1) {
          if (game.hand[i].id === dragState.cardIds[0]) {
            drawPile.classList.add(game.hand[i].type === "wolf" ?
              "is-drop-invalid" : "is-drop-ready");
            return;
          }
        }
      }
      drawPile.classList.add("is-drop-invalid");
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
        if (dragState && dragState.kind === "pig") {
          if (!targetHouse || !targetHouse.builtMaterial ||
              targetHouse.protectedPigs > 0 || game.pigs === 0 || mustPlayWolf()) {
            houseNode.classList.add("is-drop-invalid");
            return;
          }
        } else if (dragState && dragState.kind === "hand") {
          materialDrag = false;
          for (i = 0; i < dragState.cardIds.length; i += 1) {
            for (j = 0; j < game.hand.length; j += 1) {
              if (game.hand[j].id === dragState.cardIds[i]) {
                card = game.hand[j];
                if (isResource(card.type)) {
                  materialDrag = true;
                }
                break;
              }
            }
          }
          if (materialDrag && (!targetHouse || targetHouse.builtMaterial)) {
            houseNode.classList.add("is-drop-invalid");
            return;
          }
        }
        houseNode.classList.add("is-drop-ready");
      }
    } else {
      board.classList.add("is-drop-ready");
    }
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
    dragGhost.classList.add("drag-ghost");
    if (dragState.kind === "pig") {
      dragGhost.classList.add("drag-ghost-pig");
    }
    dragGhost.setAttribute("aria-hidden", "true");
    dragGhost.removeAttribute("data-card-id");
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
    if (event.button !== 0 || dragState) {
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

  function onPigPointerDown(event) {
    if (event.button !== 0 || dragState || game.status !== "playing" || mustPlayWolf()) {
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

  function onPigPointerDown(event) {
    if (event.button !== 0 || dragState || game.status !== "playing" || mustPlayWolf()) {
      return;
    }
    dragState = {
      pointerId: event.pointerId,
      kind: "pig",
      source: event.currentTarget,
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
    if (event.cancelable) {
      event.preventDefault();
    }
    if (dragKind === "hand") {
      suppressClickCardId = cardId;
      suppressClickUntil = Date.now() + 400;
    } else {
      suppressClickPigIndex = dragState.pigIndex;
      suppressClickUntil = Date.now() + 400;
    }
    clearDrag();

    if (target) {
      if (dragKind === "pig") {
        if (target.houseId) {
          applyPigProtection(target.houseId);
        } else {
          game.lastMessage = "Only cards from your hand can be discarded.";
          render();
        }
      } else if (target.discard) {
        applyCardDiscard(cardIds);
      } else if (typeof target.pigIndex === "number") {
        if (isWolfDrag(cardIds)) {
          applyCardPlay(cardIds, null);
        } else {
          selectedCardIds = cardIds.slice(0);
          game.lastMessage = "Only a wolf can be dropped on a pig to remove it.";
          render();
          document.getElementById("gameMessage").focus();
        }
      } else {
        applyCardPlay(cardIds, target.houseId);
      }
    } else {
      if (dragKind === "hand") {
        selectedCardIds = cardIds.slice(0);
        game.lastMessage = "Drop cards onto a house or the table.";
      } else {
        game.lastMessage = "Drop a pig onto a built house to protect it.";
      }
      render();
    }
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
  discardCardButton.addEventListener("click", discardSelectedCard);
  document.addEventListener("pointermove", onPointerMove, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerCancel, true);

  showTitle();
}());
