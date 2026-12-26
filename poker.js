const RANKS = '23456789TJQKA';
const SUITS = 'shdc';

export const deck = [...RANKS].flatMap(
  r => [...SUITS].map(s => r + s)
);

function score(cards) {
  const values = cards.map(
    c => RANKS.indexOf(c[0]) + 2
  ).sort((a, b) => b - a);

  const counts = {};
  values.forEach(v => {
    counts[v] = (counts[v] || 0) + 1;
  });

  const groups = Object.keys(counts)
    .map(Number)
    .sort((a, b) =>
      counts[b] - counts[a] || b - a
    );

  const flush = cards.every(
    c => c[1] === cards[0][1]
  );

  const unique = [...new Set(values)];
  let straight = 0;

  if (unique.length === 5) {
    if (unique[0] - unique[4] === 4)
      straight = unique[0];
    else if (unique.join(',') === '14,5,4,3,2')
      straight = 5;
  }

  const pack = (category, ranks) => {
    let n = category;
    for (let i = 0; i < 5; i++)
      n = n * 15 + (ranks[i] || 0);
    return n;
  };

  if (flush && straight)
    return pack(8, [straight]);

  if (counts[groups[0]] === 4)
    return pack(7, groups);

  if (counts[groups[0]] === 3 &&
      counts[groups[1]] === 2)
    return pack(6, groups);

  if (flush) return pack(5, values);
  if (straight) return pack(4, [straight]);

  if (counts[groups[0]] === 3)
    return pack(3, groups);

  if (counts[groups[0]] === 2 &&
      counts[groups[1]] === 2)
    return pack(2, groups);

  if (counts[groups[0]] === 2)
    return pack(1, groups);

  return pack(0, values);
}

export function evaluate(cards) {
  let best = -1;

  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const five = cards.filter(
        (_, k) => k !== i && k !== j
      );
      best = Math.max(best, score(five));
    }
  }

  return best;
}
export function bestHand(cards) {
  if (cards.length <= 5) return [...cards];

  let best = [];
  let highest = -1;

  function pick(start, hand) {
    if (hand.length === 5) {
      const value = score(hand);
      if (value > highest) {
        highest = value;
        best = [...hand];
      }
      return;
    }

    for (let i = start; i < cards.length; i++) {
      pick(i + 1, [...hand, cards[i]]);
    }
  }

  pick(0, []);
  return best;
}
export function calculateEquity(
  hero, board = [], opponents = 1,
  trials = 3000
) {
  const known = [...hero, ...board];

  if (
    hero.length !== 2 ||
    ![0, 3, 4, 5].includes(board.length) ||
    !Number.isInteger(opponents) ||
    opponents < 1 || opponents > 9 ||
    !Number.isInteger(trials) || trials < 1 ||
    new Set(known).size !== known.length ||
    known.some(c => !deck.includes(c))
  ) {
    throw new Error('Neplatne karty alebo vstup');
  }

  const remaining = deck.filter(
    c => !known.includes(c)
  );

  // Exact enumeration on the river against one uniformly random opponent.
  if (board.length === 5 && opponents === 1) {
    const mine = evaluate([...hero, ...board]);
    let win = 0, tie = 0, loss = 0;
    for (let i = 0; i < remaining.length; i++) {
      for (let j = i + 1; j < remaining.length; j++) {
        const other = evaluate([remaining[i], remaining[j], ...board]);
        if (mine > other) win++; else if (mine === other) tie++; else loss++;
      }
    }
    const n = win + tie + loss;
    return {win: 100*win/n, tie: 100*tie/n, loss: 100*loss/n, equity: 100*(win+tie/2)/n};
  }
  let wins = 0;
  let ties = 0;
  let losses = 0;
  let equity = 0;

  for (let t = 0; t < trials; t++) {
    const pool = [...remaining];

    const draw = () => {
      const i = Math.floor(
        Math.random() * pool.length
      );
      return pool.splice(i, 1)[0];
    };

    const table = [...board];
    while (table.length < 5)
      table.push(draw());

    const myScore = evaluate(
      [...hero, ...table]
    );

    let beaten = false;
    let equal = 1;

    for (let p = 0; p < opponents; p++) {
      const rival = evaluate(
        [draw(), draw(), ...table]
      );

      if (rival > myScore) beaten = true;
      if (rival === myScore) equal++;
    }

    if (beaten) {
      losses++;
    } else if (equal > 1) {
      ties++;
      equity += 1 / equal;
    } else {
      wins++;
      equity++;
    }
  }

  return {
    win: 100 * wins / trials,
    tie: 100 * ties / trials,
    loss: 100 * losses / trials,
    equity: 100 * equity / trials
  };
}
