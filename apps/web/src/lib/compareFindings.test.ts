import assert from "node:assert/strict";
import { test } from "node:test";
import { compareFindings } from "./compareFindings.ts";

const images = { category: "accessibility", title: "Images missing alt attributes" } as const;
const pack = { key: "pack", element: '<img src="pack.jpg">' };
const jacket = { key: "jacket", element: '<img src="jacket.jpg">' };
const anonymous = { key: null, element: "<img>" };

function finding(samples: { key: string | null; element: string }[], total = samples.length) {
  return { ...images, evidence: { total, samples } };
}

test("a repeated rule can have entirely different affected elements", () => {
  const { groups, elementChanges: [change] } = compareFindings([finding([pack])], [finding([jacket])]);
  assert.deepEqual(groups[1].checks, ["accessibility · Images missing alt attributes"]);
  assert.equal(change.check, groups[1].checks[0]);
  assert.equal(change.before, 1);
  assert.equal(change.after, 1);
  assert.deepEqual(change.new, [jacket]);
  assert.deepEqual(change.noLongerDetected, [pack]);
  assert.deepEqual(change.stillDetected, []);
  assert.equal(change.needsReview, false);
});

test("unique keys match across reordering and changes in the displayed snippet", () => {
  const updated = { ...jacket, element: '<img src="/jacket.jpg">' };
  const { elementChanges: [change] } = compareFindings([finding([pack, jacket])], [finding([updated, pack])]);
  assert.deepEqual(change.stillDetected, [updated, pack]);
  assert.deepEqual(change.new, []);
  assert.deepEqual(change.noLongerDetected, []);
});

test("a missing rule means zero occurrences and the same key never matches across rules", () => {
  const other = { ...finding([pack]), category: "security" as const };
  const { elementChanges } = compareFindings([finding([pack])], [other]);
  const added = elementChanges.find(change => change.check.startsWith("security"))!;
  const removed = elementChanges.find(change => change.check.startsWith("accessibility"))!;
  assert.equal(added.before, 0);
  assert.equal(removed.after, 0);
  assert.deepEqual(added.new, [pack]);
  assert.deepEqual(removed.noLongerDetected, [pack]);
});

test("a present rule without evidence has an unknown total and cannot establish a change", () => {
  const old = { ...images, evidence: null };
  const { elementChanges: [added] } = compareFindings([old], [finding([pack])]);
  const { elementChanges: [removed] } = compareFindings([finding([pack])], [images]);
  assert.equal(added.before, null);
  assert.equal(removed.after, null);
  assert.deepEqual(added.new, []);
  assert.deepEqual(removed.noLongerDetected, []);
  assert.ok(added.needsReview && removed.needsReview);
});

test("null and repeated keys stay unresolved on both sides without hiding reliable matches", () => {
  for (const ambiguous of [[anonymous], [pack, pack]]) {
    const before = [finding([...ambiguous, jacket])];
    const after = [finding([pack, jacket])];
    for (const { elementChanges: [change] } of [compareFindings(before, after), compareFindings(after, before)]) {
      assert.deepEqual(change.stillDetected, [jacket]);
      assert.deepEqual(change.new, []);
      assert.deepEqual(change.noLongerDetected, []);
      assert.equal(change.needsReview, true);
      assert.equal(change.review.before.length + change.review.after.length, ambiguous.length + 1);
    }
  }
});

test("identical snippets never count as a match without a unique key", () => {
  for (const samples of [[anonymous], [pack, pack]]) {
    const { elementChanges: [change] } = compareFindings([finding(samples)], [finding(samples)]);
    assert.equal(change.needsReview, true);
    assert.deepEqual(change.stillDetected, []);
    assert.deepEqual(change.review.before, samples);
    assert.deepEqual(change.review.after, samples);
  }
});

test("absence from a partial sample proves neither appearance nor disappearance", () => {
  const partial = [finding([pack], 26)];
  const complete = [finding([pack, jacket])];
  for (const { elementChanges: [change] } of [compareFindings(partial, complete), compareFindings(complete, partial)]) {
    assert.equal(change.needsReview, true);
    assert.deepEqual(change.new, []);
    assert.deepEqual(change.noLongerDetected, []);
    assert.deepEqual(change.stillDetected, [pack]);
    assert.deepEqual([...change.review.before, ...change.review.after], [jacket]);
    assert.equal(Math.max(change.before!, change.after!), 26);
  }
});

test("legacy findings retain the original rule groups without deriving keys from snippets", () => {
  const before = [{ ...images, element: pack.element }, { ...images, title: "Previous" }];
  const after = [{ ...images, element: jacket.element }, { ...images, title: "Current" }];
  assert.deepEqual(compareFindings(before, after), {
    groups: [
      { title: "New", checks: ["accessibility · Current"] },
      { title: "Still detected", checks: ["accessibility · Images missing alt attributes"] },
      { title: "No longer detected", checks: ["accessibility · Previous"] },
    ],
    elementChanges: [],
  });
});
