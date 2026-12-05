// Shared by client and server. Contains no answers.
export const TIERS = [
  { name: 'Common', dmg: 10 },
  { name: 'Uncommon', dmg: 30 },
  { name: 'Rare', dmg: 60 },
  { name: 'Epic', dmg: 85 },
  { name: 'Mythic', dmg: 100 },
];
export const team = (i) => i % 2;
export const ELEMENTS = ['water', 'fire', 'wind', 'earth', 'lightning'];
