import { environment } from '../../../environments/environment';

export interface IndiaPlaceSuggestion {
  area: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  description: string;
  mainText: string;
  secondaryText: string;
}

function buildFullAddress(area: string, city: string, state: string, country: string, pincode: string): string {
  const parts = [area, city && city.toLowerCase() !== area.toLowerCase() ? city : '', state, country || 'India'].filter(Boolean);
  const base = parts.join(', ');
  return pincode ? `${base} - ${pincode}` : base;
}

/**
 * Fetch India areas, cities/districts, states, and 6-digit pincodes from India Post API.
 * Supports both area/city name search (e.g. "Noida") and 6-digit pincode search (e.g. "201301").
 */
async function fetchIndiaPostSuggestions(query: string): Promise<IndiaPlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const isPincode = /^\d{6}$/.test(q);
  const url = isPincode
    ? `https://api.postalpincode.in/pincode/${encodeURIComponent(q)}`
    : `https://api.postalpincode.in/postoffice/${encodeURIComponent(q)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const first = Array.isArray(data) ? data[0] : null;
    if (!first || first.Status !== 'Success' || !Array.isArray(first.PostOffice)) {
      return [];
    }

    const seen = new Set<string>();
    const results: IndiaPlaceSuggestion[] = [];

    for (const po of first.PostOffice) {
      const area = String(po?.Name || '').trim();
      const city = String(po?.District || po?.Block || '').trim();
      const state = String(po?.State || '').trim();
      const country = String(po?.Country || 'India').trim() || 'India';
      const pincode = String(po?.Pincode || '').trim();
      if (!area) continue;

      const key = `${area.toLowerCase()}|${pincode}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const description = buildFullAddress(area, city, state, country, pincode);
      const secondaryParts = [city && city.toLowerCase() !== area.toLowerCase() ? city : '', state, country].filter(Boolean);

      results.push({
        area,
        city,
        state,
        country,
        pincode,
        description,
        mainText: area,
        secondaryText: secondaryParts.join(', ')
      });

      if (results.length >= 12) break;
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Fetch India-only suggestions from Google Places API (New).
 */
async function fetchGooglePlacesIndia(query: string): Promise<IndiaPlaceSuggestion[]> {
  const apiKey = environment.googleMapsApiKey;
  if (!apiKey) return [];

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey
      },
      body: JSON.stringify({
        input: query,
        includedRegionCodes: ['IN']
      })
    });
    if (!res.ok) return [];

    const data = await res.json();
    const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
    const results: IndiaPlaceSuggestion[] = [];

    for (const s of suggestions) {
      const pred = s?.placePrediction;
      if (!pred) continue;
      const fullText = String(pred?.text?.text || '').trim();
      if (!fullText) continue;

      const mainText = String(pred?.structuredFormat?.mainText?.text || fullText.split(',')[0] || fullText).trim();
      const secondaryText = String(
        pred?.structuredFormat?.secondaryText?.text || fullText.split(',').slice(1).join(',').trim()
      ).trim();

      const pinMatch = fullText.match(/\b([1-9][0-9]{5})\b/);
      const pincode = pinMatch ? pinMatch[1] : '';
      const secParts = secondaryText.split(',').map(p => p.trim()).filter(Boolean);
      const state = secParts.length >= 2 ? secParts[secParts.length - 2] : '';
      const city = secParts.length >= 3 ? secParts[secParts.length - 3] : (secParts[0] || '');

      results.push({
        area: mainText,
        city,
        state,
        country: 'India',
        pincode,
        description: fullText,
        mainText,
        secondaryText
      });
    }

    return results.slice(0, 6);
  } catch {
    return [];
  }
}

/**
 * Fallback: India-only OpenStreetMap Nominatim search (returns area, city, state, country, pincode).
 */
async function fetchNominatimIndia(query: string): Promise<IndiaPlaceSuggestion[]> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=8&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];

    const items = await res.json();
    if (!Array.isArray(items)) return [];

    const seen = new Set<string>();
    const results: IndiaPlaceSuggestion[] = [];

    for (const item of items) {
      const addr = item?.address || {};
      const area = String(
        addr.suburb ||
        addr.neighbourhood ||
        addr.road ||
        addr.residential ||
        addr.hamlet ||
        addr.town ||
        addr.village ||
        addr.city ||
        (item.display_name ? String(item.display_name).split(',')[0] : '')
      ).trim();
      const city = String(addr.city || addr.town || addr.state_district || addr.county || '').trim();
      const state = String(addr.state || '').trim();
      const pincode = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);
      if (!area) continue;

      const description = buildFullAddress(area, city, state, 'India', pincode);
      const key = description.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const secondaryParts = [city && city.toLowerCase() !== area.toLowerCase() ? city : '', state, 'India'].filter(Boolean);
      results.push({
        area,
        city,
        state,
        country: 'India',
        pincode,
        description,
        mainText: area,
        secondaryText: secondaryParts.join(', ')
      });
    }

    return results.slice(0, 8);
  } catch {
    return [];
  }
}

/**
 * Unified India-only address autocomplete:
 * Combines India Post Pincode API (all local areas + 6-digit pincodes) with Google Places API (India)
 * and Nominatim India fallback. Zero hardcoded location arrays.
 */
export async function searchIndiaAddresses(query: string): Promise<IndiaPlaceSuggestion[]> {
  const q = (query || '').trim();
  if (q.length < 2) return [];

  const [indiaPostResults, googleResults] = await Promise.all([
    fetchIndiaPostSuggestions(q),
    fetchGooglePlacesIndia(q)
  ]);

  const combined: IndiaPlaceSuggestion[] = [];
  const seen = new Set<string>();

  for (const item of [...indiaPostResults, ...googleResults]) {
    const key = item.description.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }

  if (combined.length > 0) {
    return combined.slice(0, 12);
  }

  return fetchNominatimIndia(q);
}
