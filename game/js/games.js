/* Where each game registers itself. Loaded first, by every page and by the server.
   The shared code asks Games.rules and Games.views and never names a game. What a game must give: docs/new-game.md */
(function (root) {
  'use strict';
  const Games = {
    names: [], // in the order the host sees them
    rules: {}, // games/<name>/rules.js, no DOM: the server runs it too
    views: {}, // games/<name>/view.js
    add(name, rules) {
      Games.names.push(name);
      Games.rules[name] = rules;
    },
    view(name, view) {
      Games.views[name] = view;
    },
  };
  root.Games = Games;
})(globalThis);
