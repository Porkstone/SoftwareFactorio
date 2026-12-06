(function (root) {
  'use strict';
  const range = 1.5;

  function withinReach(player, building, width = 1, height = 1) {
    const dx = Math.max(building.x - player.x, 0, player.x - (building.x + width));
    const dy = Math.max(building.y - player.y, 0, player.y - (building.y + height));
    return Math.hypot(dx, dy) <= range;
  }

  const api = { range, withinReach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BuildingProximity = api;
})(globalThis);
