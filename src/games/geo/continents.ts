/** Continents as the country data names them (client-safe, no data import). */
export const CONTINENTS = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"] as const;
export type Continent = (typeof CONTINENTS)[number];
