/** Lima Metropolitana and Callao districts. Centres are approximate: used to centre the map and to guess a district from GPS. */
export type District = { name: string; lat: number; lng: number; callao?: boolean };

export const DISTRICTS: District[] = [
  { name: "Ancón", lat: -11.7739, lng: -77.1756 }, { name: "Ate", lat: -12.026, lng: -76.92 },
  { name: "Barranco", lat: -12.149, lng: -77.021 }, { name: "Breña", lat: -12.06, lng: -77.05 },
  { name: "Carabayllo", lat: -11.85, lng: -77.03 }, { name: "Cercado de Lima", lat: -12.0464, lng: -77.0428 },
  { name: "Chaclacayo", lat: -11.975, lng: -76.768 }, { name: "Chorrillos", lat: -12.17, lng: -77.015 },
  { name: "Cieneguilla", lat: -12.108, lng: -76.81 }, { name: "Comas", lat: -11.933, lng: -77.05 },
  { name: "El Agustino", lat: -12.043, lng: -76.995 }, { name: "Independencia", lat: -11.99, lng: -77.055 },
  { name: "Jesús María", lat: -12.075, lng: -77.045 }, { name: "La Molina", lat: -12.08, lng: -76.93 },
  { name: "La Victoria", lat: -12.07, lng: -77.017 }, { name: "Lince", lat: -12.085, lng: -77.035 },
  { name: "Los Olivos", lat: -11.99, lng: -77.07 }, { name: "Lurigancho-Chosica", lat: -11.94, lng: -76.7 },
  { name: "Lurín", lat: -12.274, lng: -76.87 }, { name: "Magdalena del Mar", lat: -12.09, lng: -77.07 },
  { name: "Miraflores", lat: -12.121, lng: -77.03 }, { name: "Pachacámac", lat: -12.23, lng: -76.86 },
  { name: "Pucusana", lat: -12.48, lng: -76.798 }, { name: "Pueblo Libre", lat: -12.075, lng: -77.063 },
  { name: "Puente Piedra", lat: -11.865, lng: -77.075 }, { name: "Punta Hermosa", lat: -12.335, lng: -76.825 },
  { name: "Punta Negra", lat: -12.365, lng: -76.795 }, { name: "Rímac", lat: -12.03, lng: -77.035 },
  { name: "San Bartolo", lat: -12.39, lng: -76.78 }, { name: "San Borja", lat: -12.1, lng: -76.995 },
  { name: "San Isidro", lat: -12.097, lng: -77.036 }, { name: "San Juan de Lurigancho", lat: -11.98, lng: -77.0 },
  { name: "San Juan de Miraflores", lat: -12.16, lng: -76.97 }, { name: "San Luis", lat: -12.075, lng: -76.995 },
  { name: "San Martín de Porres", lat: -12.0, lng: -77.08 }, { name: "San Miguel", lat: -12.077, lng: -77.09 },
  { name: "Santa Anita", lat: -12.043, lng: -76.97 }, { name: "Santa María del Mar", lat: -12.4, lng: -76.775 },
  { name: "Santa Rosa", lat: -11.8, lng: -77.165 }, { name: "Santiago de Surco", lat: -12.145, lng: -76.995 },
  { name: "Surquillo", lat: -12.113, lng: -77.02 }, { name: "Villa El Salvador", lat: -12.21, lng: -76.94 },
  { name: "Villa María del Triunfo", lat: -12.16, lng: -76.93 },
  { name: "Callao", lat: -12.056, lng: -77.118, callao: true }, { name: "Bellavista", lat: -12.06, lng: -77.1, callao: true },
  { name: "Carmen de la Legua Reynoso", lat: -12.043, lng: -77.093, callao: true }, { name: "La Perla", lat: -12.07, lng: -77.115, callao: true },
  { name: "La Punta", lat: -12.072, lng: -77.163, callao: true }, { name: "Ventanilla", lat: -11.87, lng: -77.13, callao: true },
  { name: "Mi Perú", lat: -11.855, lng: -77.125, callao: true },
];

export const LIMA_CENTER = { lat: -12.08, lng: -77.03 };

export function isDistrict(name: string | null | undefined): name is string {
  return !!name && DISTRICTS.some((d) => d.name === name);
}
export function district(name: string | null | undefined) {
  return DISTRICTS.find((d) => d.name === name) ?? null;
}

/** The district whose centre is closest to a point (a guess from GPS; the player can change it). */
export function nearestDistrict(lat: number, lng: number) {
  let best = DISTRICTS[0], bd = Infinity;
  for (const d of DISTRICTS) {
    const dy = d.lat - lat, dx = (d.lng - lng) * Math.cos((lat * Math.PI) / 180);
    const dist = dx * dx + dy * dy;
    if (dist < bd) { bd = dist; best = d; }
  }
  return best;
}

/** "S/ 120" / "S/ 12.50" */
export function soles(n: number | string | null | undefined) {
  if (n == null || n === "") return null;
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  return `S/ ${Number.isInteger(v) ? v : v.toFixed(2)}`;
}

/** What each player pays when the court is split between everyone the game holds. */
export function perPlayer(total: number | string | null | undefined, players: number) {
  const t = Number(total);
  if (!Number.isFinite(t) || t <= 0 || players <= 0) return null;
  return Math.ceil((t / players) * 2) / 2;
}
