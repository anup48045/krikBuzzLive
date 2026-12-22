const BATTERS = [
  'R. Sharma',
  'V. Kohli',
  'S. Gill',
  'S. Yadav',
  'K. Rahul',
  'H. Pandya',
  'R. Jadeja',
];

const BOWLERS = [
  'M. Starc',
  'P. Cummins',
  'J. Hazlewood',
  'A. Zampa',
  'M. Marsh',
  'N. Ellis',
];

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'run_out', 'stumped'];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generate a realistic cricket delivery.
 * @param {object} options
 * @param {boolean} options.forceLegal Prevent getting stuck on consecutive illegal deliveries
 */
function generateDelivery({ forceLegal = false } = {}) {
  const batterName = pickRandom(BATTERS);
  const bowlerName = pickRandom(BOWLERS);
  const roll = Math.random();

  // ~8% chance of wide or no-ball unless forced legal
  if (!forceLegal && roll < 0.05) {
    return {
      batterName,
      bowlerName,
      runs: { batter: 0, extras: 1, total: 1 },
      extras: { type: 'wide', runs: 1 },
      isWicket: false,
      wicketType: null,
    };
  }
  if (!forceLegal && roll < 0.08) {
    const batterRuns = Math.random() < 0.3 ? 4 : 1;
    return {
      batterName,
      bowlerName,
      runs: { batter: batterRuns, extras: 1, total: batterRuns + 1 },
      extras: { type: 'no_ball', runs: 1 },
      isWicket: false,
      wicketType: null,
    };
  }

  // ~5% chance of wicket
  if (roll < 0.13) {
    return {
      batterName,
      bowlerName,
      runs: { batter: 0, extras: 0, total: 0 },
      extras: { type: 'none', runs: 0 },
      isWicket: true,
      wicketType: pickRandom(WICKET_TYPES),
    };
  }

  // ~5% chance of bye/leg-bye
  if (roll < 0.18) {
    const extraType = Math.random() < 0.5 ? 'bye' : 'leg_bye';
    const extraRuns = Math.random() < 0.7 ? 1 : 2;
    return {
      batterName,
      bowlerName,
      runs: { batter: 0, extras: extraRuns, total: extraRuns },
      extras: { type: extraType, runs: extraRuns },
      isWicket: false,
      wicketType: null,
    };
  }

  // Normal legal scoring deliveries
  const scoreRoll = Math.random();
  let batterRuns = 0;
  if (scoreRoll < 0.32) batterRuns = 0;
  else if (scoreRoll < 0.68) batterRuns = 1;
  else if (scoreRoll < 0.80) batterRuns = 2;
  else if (scoreRoll < 0.83) batterRuns = 3;
  else if (scoreRoll < 0.94) batterRuns = 4;
  else batterRuns = 6;

  return {
    batterName,
    bowlerName,
    runs: { batter: batterRuns, extras: 0, total: batterRuns },
    extras: { type: 'none', runs: 0 },
    isWicket: false,
    wicketType: null,
  };
}

module.exports = { generateDelivery };
