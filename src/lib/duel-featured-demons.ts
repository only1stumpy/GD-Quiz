// Global Demonlist IDs (not Geometry Dash upload IDs). Keep recognizable older levels in
// rotation even after they fall out of the live top 100. The rest of the list stays playable.
const knownClassics = new Set([
    1653, // LIMBO
    1754, // Tartarus
    2236, // The Golden
    1740, // Oblivion
    2235, // Kenos
    1591, // Trueffet
    2515, // Hard Machine
    2449, // Zodiac
    1995, // Cold Sweat
    2307, // Crimson Planet
    2237, // Cognition
    2024, // Bloodlust
    1845, // Congregation
    2402, // Nhelv
    2432, // Ouroboros
    2668, // Requiem
    2438, // Cybernetic Crescent
    2489, // Yatagarasu
    2414, // Sonic Wave
    1626, // Erebus
    1895, // Freedom08
    1686, // Digital Descent
    1630, // Killbot
    1687, // Artificial Ascent
    2041, // Black Blizzard
    2451, // New Record
    2039, // Phobos
    2286, // Blade of Justice
    2487, // Sakupen Hell
    2290, // Bloodbath
    1700, // Glide
    2288, // Red World Rebirth
    1565, // The Ultimate Phase
    1597, // Deception Dive
    2559, // Retention
    2038, // Falling Up
    2292, // Allegiance
    1688, // HyperSonic
    2289, // Cataclysm
    1541, // Red World
    2203, // Acu
    2291, // Ice Carbon Diablo X
]);

export function isFeaturedDuelDemon(level: {id: number; placement: number}) {
    return level.placement <= 100 || knownClassics.has(level.id);
}
