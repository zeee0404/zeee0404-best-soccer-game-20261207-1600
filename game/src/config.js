// Lantern Cup Soccer — match configuration: pitch size, teams, rules and physics.
// Every number the world and the renderer share lives here, so tuning stays in one place.

export const PITCH = {
  width: 1180,
  height: 560,
  marginX: 50,
  marginY: 96,
  goalDepth: 34,
  goalMouth: 190,
  centerRadius: 78,
  penaltyWidth: 300,
  penaltyDepth: 108,
};

export const MATCH = {
  // Match length in seconds of game time.
  durationSeconds: 120,
  // Players per side on the pitch (including the keeper).
  teamSize: 5,
  // How long the goal celebration banner stays up, in seconds.
  goalCelebrationSeconds: 2.6,
  // How long the kickoff pause lasts after a goal, in seconds.
  kickoffPauseSeconds: 1.2,
};

export const TEAMS = [
  {
    id: 0,
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#ff7a1a',
    kitDark: '#c24e00',
    shorts: '#fff3e0',
    attackDirection: 1,
  },
  {
    id: 1,
    name: 'Azure Herons',
    short: 'HER',
    kit: '#1e90ff',
    kitDark: '#0b5cb8',
    shorts: '#eaf6ff',
    attackDirection: -1,
  },
];

export const PHYSICS = {
  playerRadius: 15,
  playerSpeed: 235,
  sprintMultiplier: 1.45,
  playerFriction: 0.86,
  ballRadius: 11,
  ballFriction: 0.985,
  ballWallBounce: 0.62,
  kickPower: 620,
  shootPower: 880,
  passPower: 520,
  keeperReach: 46,
  maxBallSpeed: 1150,
};

export const STAMINA = {
  max: 100,
  sprintDrainPerSecond: 34,
  restRegenPerSecond: 16,
  exhaustedBelow: 18,
};
