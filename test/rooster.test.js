import assert from "node:assert/strict";
import { test } from "node:test";
import { isDatum, maakBlokken, maakSessies, vandaagInBrussel } from "../src/rooster.js";

const elkeDag = (minuten) => Object.fromEntries(["ma", "di", "wo", "do", "vr", "za", "zo"].map((d) => [d, minuten]));

test("blokken tellen altijd op tot de sessie en eindigen met werk", () => {
  for (let minuten = 10; minuten <= 480; minuten++) {
    const blokken = maakBlokken(minuten);
    assert.equal(blokken.reduce((som, b) => som + b.minuten, 0), minuten);
    assert.equal(blokken.at(-1).type, "focus");
    assert.ok(blokken.every((b) => b.minuten >= 5 && b.minuten < 40));
  }
});

test("sessies vallen op de juiste weekdag, ook over de jaarwisseling", () => {
  const sessies = maakSessies({
    soort: "studie",
    start: "2026-12-30",
    deadline: "2027-01-05",
    vrije_minuten: { ma: 60, vr: 30, di: 0 },
  });
  assert.deepEqual(sessies.map((s) => [s.datum, s.dag]), [["2027-01-01", "vr"], ["2027-01-04", "ma"]]);
});

test("een sessie duurt nooit langer dan de vrije tijd", () => {
  for (const soort of ["studie", "gewoonte"]) {
    for (const vrij of [10, 11, 13, 44, 60, 480]) {
      const sessies = maakSessies({ soort, start: "2027-03-15", deadline: "2027-04-11", vrije_minuten: elkeDag(vrij) });
      assert.equal(sessies.length, 28);
      assert.ok(sessies.every((s) => s.minuten >= 10 && s.minuten <= vrij));
    }
  }
});

test("een gewoonte bouwt week na week op", () => {
  const sessies = maakSessies({
    soort: "gewoonte",
    start: "2027-01-04",
    deadline: "2027-01-31",
    vrije_minuten: { ma: 60 },
  });
  assert.deepEqual(sessies.map((s) => s.minuten), [30, 40, 50, 60]);
});

test("datums", () => {
  assert.equal(isDatum("2028-02-29"), true);
  for (const fout of ["2027-02-29", "2027-13-01", "1-1-2027", 20270101, undefined]) assert.equal(isDatum(fout), false);
  assert.equal(vandaagInBrussel(new Date("2026-12-31T23:30:00Z")), "2027-01-01");
});
