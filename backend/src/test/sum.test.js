import sum from './sum.js';

test('adds 1 + 2 to equal 3', () => {
  expect(sum(1, 2)).toBe(3);
});

test('adds 0 + 1 to equal 1', () => {
  expect(sum(0, 1)).toBe(1);
});

test('adds 1 + 0 to equal 1', () => {
  expect(sum(1, 0)).toBe(1);
});

test('adds 5 + (-2) to equal 3', () => {
  expect(sum(5, -2)).toBe(3);
});

test('adds -5 + (-2) to equal -7', () => {
  expect(sum(-5, -2)).toBe(-7);
});

test('adds -5 + 2 to equal -3', () => {
  expect(sum(-5, 2)).toBe(-3);
});
