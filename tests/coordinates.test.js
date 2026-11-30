const test = require("node:test");
const assert = require("node:assert/strict");
const PavilionCoordinates = require("../assets/coordinates.js");

test("centers a participant with zero coordinates", () => {
  assert.deepEqual(PavilionCoordinates.position({ x: 0, y: 0 }), {
    left: 50,
    top: 50
  });
});

test("maps axis extremes to the correct corners", () => {
  assert.deepEqual(PavilionCoordinates.position({ x: -100, y: 100 }), {
    left: 0,
    top: 0
  });
  assert.deepEqual(PavilionCoordinates.position({ x: 100, y: -100 }), {
    left: 100,
    top: 100
  });
});

test("clamps coordinates outside the supported range", () => {
  assert.deepEqual(PavilionCoordinates.position({ x: -240, y: 240 }), {
    left: 0,
    top: 0
  });
});

test("falls back to the center when coordinates are missing", () => {
  assert.deepEqual(PavilionCoordinates.position(), {
    left: 50,
    top: 50
  });
});
