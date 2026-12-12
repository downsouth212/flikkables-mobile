export interface City { name: string; country: string; lat: number; lng: number; population: number }

export const CITIES: City[] = [
    { name: "Tokyo", country: "Japan", lat: 35.6762, lng: 139.6503, population: 37000000 },
    { name: "Delhi", country: "India", lat: 28.7041, lng: 77.1025, population: 32000000 },
    { name: "Shanghai", country: "China", lat: 31.2304, lng: 121.4737, population: 28000000 },
    { name: "São Paulo", country: "Brazil", lat: -23.5505, lng: -46.6333, population: 22000000 },
    { name: "Mexico City", country: "Mexico", lat: 19.4326, lng: -99.1332, population: 21000000 },
    { name: "Cairo", country: "Egypt", lat: 30.0444, lng: 31.2357, population: 21000000 },
    { name: "Mumbai", country: "India", lat: 19.0760, lng: 72.8777, population: 20000000 },
    { name: "Beijing", country: "China", lat: 39.9042, lng: 116.4074, population: 21000000 },
    { name: "Dhaka", country: "Bangladesh", lat: 23.8103, lng: 90.2125, population: 21000000 },
    { name: "Osaka", country: "Japan", lat: 34.6937, lng: 135.5023, population: 19000000 },
    { name: "New York", country: "USA", lat: 40.7128, lng: -74.0060, population: 18000000 },
    { name: "Los Angeles", country: "USA", lat: 34.0522, lng: -118.2437, population: 13000000 },
    { name: "London", country: "UK", lat: 51.5074, lng: -0.1278, population: 9000000 },
    { name: "Paris", country: "France", lat: 48.8566, lng: 2.3522, population: 7000000 },
    { name: "Dubai", country: "UAE", lat: 25.2048, lng: 55.2708, population: 3000000 },
    { name: "Singapore", country: "Singapore", lat: 1.3521, lng: 103.8198, population: 5800000 },
    { name: "Hong Kong", country: "Hong Kong", lat: 22.3193, lng: 114.1694, population: 7500000 },
    { name: "Sydney", country: "Australia", lat: -33.8688, lng: 151.2093, population: 5300000 },
    { name: "Toronto", country: "Canada", lat: 43.6532, lng: -79.3832, population: 6000000 },
    { name: "Barcelona", country: "Spain", lat: 41.3851, lng: 2.1734, population: 5600000 },
    { name: "Rome", country: "Italy", lat: 41.9028, lng: 12.4964, population: 4800000 },
    { name: "Berlin", country: "Germany", lat: 52.5200, lng: 13.4050, population: 3700000 },
    { name: "Moscow", country: "Russia", lat: 55.7558, lng: 37.6173, population: 12600000 },
    { name: "Istanbul", country: "Turkey", lat: 41.0082, lng: 28.9784, population: 15000000 },
    { name: "Bangkok", country: "Thailand", lat: 13.7563, lng: 100.5018, population: 10000000 },
    { name: "Seoul", country: "South Korea", lat: 37.5665, lng: 126.9780, population: 9700000 },
    { name: "Jakarta", country: "Indonesia", lat: -6.2088, lng: 106.8456, population: 10600000 },
    { name: "Manila", country: "Philippines", lat: 14.5994, lng: 120.9842, population: 14000000 },
    { name: "Kolkata", country: "India", lat: 22.5726, lng: 88.3639, population: 14000000 },
    { name: "Buenos Aires", country: "Argentina", lat: -34.6037, lng: -58.3816, population: 9500000 },
  ];

import { CITY_DATA, COUNTRY_NAMES } from './world-cities-data'

let world: City[] | null = null

// Every city and town over 15,000 people, parsed once per worker.
export function worldCities(): City[] {
  if (world) return world
  world = CITY_DATA.split('\n').map((line) => {
    const [name, cc, lat, lng, pop] = line.split('|')
    return { name: name!, country: COUNTRY_NAMES[cc!] ?? cc!, lat: Number(lat), lng: Number(lng), population: Number(pop) }
  })
  return world
}

export function findCity(place: string): City | undefined {
  const key = place.trim().toLowerCase()
  const match = (c: City) => `${c.name}, ${c.country}`.toLowerCase() === key
  return CITIES.find(match) ?? worldCities().find(match)
}
