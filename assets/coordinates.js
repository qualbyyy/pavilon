(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PavilionCoordinates = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function numberOrZero(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function clamp(value) {
    return Math.max(-100, Math.min(100, numberOrZero(value)));
  }

  function position(coordinates) {
    var point = coordinates || {};
    var x = clamp(point.x);
    var y = clamp(point.y);
    return {
      left: 50 + x / 2,
      top: 50 - y / 2
    };
  }

  function label(coordinates) {
    var point = coordinates || {};
    return "" + Math.round(clamp(point.x)) + "/" + Math.round(clamp(point.y));
  }

  return {
    clamp: clamp,
    position: position,
    label: label
  };
});
