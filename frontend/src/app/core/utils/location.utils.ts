import { environment } from '../../../environments/environment';

declare const google: any;

export interface StateCityMap {
  state: string;
  cities: string[];
}

export interface PostalCodeRule {
  required: boolean;
  label: string;
  placeholder: string;
  minLen: number;
  maxLen: number;
  numericOnly: boolean;
  uppercase: boolean;
  allowSpace: boolean;
  allowHyphen: boolean;
  regex: RegExp | null;
  errorMessage: string;
}

export interface CountryLocationData {
  country: string;
  iso2: string;
  postalMaxLen: number;
  postalRule: PostalCodeRule;
  states: StateCityMap[];
}

// Country-wise Postal Code Rules + States & Cities dataset
export const COUNTRY_LOCATION_DATA: CountryLocationData[] = [
  {
    country: 'India',
    iso2: 'IN',
    postalMaxLen: 6,
    postalRule: {
      required: true,
      label: 'Pincode',
      placeholder: 'e.g. 110001',
      minLen: 6,
      maxLen: 6,
      numericOnly: true,
      uppercase: false,
      allowSpace: false,
      allowHyphen: false,
      regex: /^[1-9][0-9]{5}$/,
      errorMessage: 'Please enter a valid 6-digit Indian Pincode (cannot start with 0, e.g., 110001).'
    },
    states: [
      { state: 'Andhra Pradesh', cities: ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Tirupati', 'Kurnool', 'Rajahmundry', 'Kakinada', 'Anantapur'] },
      { state: 'Assam', cities: ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia', 'Tezpur'] },
      { state: 'Bihar', cities: ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Darbhanga', 'Purnia', 'Arrah', 'Begusarai'] },
      { state: 'Chandigarh', cities: ['Chandigarh', 'Manimajra', 'Daria'] },
      { state: 'Chhattisgarh', cities: ['Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg', 'Rajnandgaon', 'Jagdalpur'] },
      { state: 'Delhi', cities: ['New Delhi', 'Central Delhi', 'South Delhi', 'North Delhi', 'East Delhi', 'West Delhi', 'Dwarka', 'Rohini', 'Saket', 'Connaught Place'] },
      { state: 'Goa', cities: ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa', 'Ponda'] },
      { state: 'Gujarat', cities: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar', 'Gandhinagar', 'Junagadh', 'Anand', 'Navsari'] },
      { state: 'Haryana', cities: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Yamunanagar', 'Rohtak', 'Hisar', 'Karnal', 'Sonipat', 'Panchkula', 'Kurukshetra', 'Sirsa', 'Bahadurgarh'] },
      { state: 'Himachal Pradesh', cities: ['Shimla', 'Dharamshala', 'Solan', 'Mandi', 'Baddi', 'Kullu', 'Manali', 'Hamirpur', 'Una', 'Bilaspur'] },
      { state: 'Jammu and Kashmir', cities: ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Udhampur', 'Kathua'] },
      { state: 'Jharkhand', cities: ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Deoghar', 'Hazaribagh'] },
      { state: 'Karnataka', cities: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi', 'Belagavi', 'Kalaburagi', 'Davangere', 'Ballari', 'Shivamogga', 'Udupi'] },
      { state: 'Kerala', cities: ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam', 'Palakkad', 'Alappuzha', 'Kannur', 'Kottayam'] },
      { state: 'Madhya Pradesh', cities: ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar', 'Dewas', 'Satna', 'Ratlam', 'Rewa'] },
      { state: 'Maharashtra', cities: ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Aurangabad', 'Solapur', 'Navi Mumbai', 'Kalyan', 'Vasai-Virar', 'Kolhapur', 'Amravati'] },
      { state: 'Odisha', cities: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur', 'Puri', 'Balasore'] },
      { state: 'Punjab', cities: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali', 'Pathankot', 'Hoshiarpur', 'Moga', 'Rajpura', 'Zirakpur', 'Phagwara', 'Kharar'] },
      { state: 'Rajasthan', cities: ['Jaipur', 'Jodhpur', 'Kota', 'Bikaner', 'Ajmer', 'Udaipur', 'Bhilwara', 'Alwar', 'Sikar', 'Sri Ganganagar'] },
      { state: 'Tamil Nadu', cities: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Vellore', 'Erode', 'Thoothukudi', 'Tiruppur'] },
      { state: 'Telangana', cities: ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam', 'Karimnagar', 'Secunderabad'] },
      { state: 'Uttar Pradesh', cities: ['Lucknow', 'Kanpur', 'Ghaziabad', 'Agra', 'Varanasi', 'Meerut', 'Prayagraj', 'Noida', 'Greater Noida', 'Bareilly', 'Aligarh', 'Moradabad', 'Gorakhpur', 'Mathura', 'Jhansi'] },
      { state: 'Uttarakhand', cities: ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Rishikesh', 'Kashipur', 'Rudrapur', 'Nainital'] },
      { state: 'West Bengal', cities: ['Kolkata', 'Howrah', 'Durgapur', 'Asansol', 'Siliguri', 'Kharagpur', 'Haldia', 'Bardhaman'] }
    ]
  },
  {
    country: 'USA',
    iso2: 'US',
    postalMaxLen: 10,
    postalRule: {
      required: true,
      label: 'ZIP Code',
      placeholder: 'e.g. 10001 or 10001-1234',
      minLen: 5,
      maxLen: 10,
      numericOnly: false,
      uppercase: false,
      allowSpace: false,
      allowHyphen: true,
      regex: /^\d{5}(-\d{4})?$/,
      errorMessage: 'Please enter a valid US ZIP Code (e.g., 10001 or 10001-1234).'
    },
    states: [
      { state: 'California', cities: ['Los Angeles', 'San Francisco', 'San Diego', 'San Jose', 'Sacramento', 'Fresno', 'Oakland'] },
      { state: 'New York', cities: ['New York City', 'Buffalo', 'Rochester', 'Yonkers', 'Syracuse', 'Albany'] },
      { state: 'Texas', cities: ['Houston', 'Dallas', 'Austin', 'San Antonio', 'Fort Worth', 'El Paso'] },
      { state: 'Illinois', cities: ['Chicago', 'Aurora', 'Naperville', 'Joliet'] },
      { state: 'Florida', cities: ['Miami', 'Orlando', 'Tampa', 'Jacksonville', 'Fort Lauderdale'] },
      { state: 'New Jersey', cities: ['Newark', 'Jersey City', 'Paterson', 'Edison'] },
      { state: 'Washington', cities: ['Seattle', 'Spokane', 'Tacoma', 'Bellevue'] }
    ]
  },
  {
    country: 'UK',
    iso2: 'GB',
    postalMaxLen: 8,
    postalRule: {
      required: true,
      label: 'Postcode',
      placeholder: 'e.g. SW1A 1AA',
      minLen: 5,
      maxLen: 8,
      numericOnly: false,
      uppercase: true,
      allowSpace: true,
      allowHyphen: false,
      regex: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/,
      errorMessage: 'Please enter a valid UK Postcode (e.g., SW1A 1AA).'
    },
    states: [
      { state: 'England', cities: ['London', 'Manchester', 'Birmingham', 'Liverpool', 'Leeds', 'Sheffield', 'Bristol', 'Oxford', 'Cambridge'] },
      { state: 'Scotland', cities: ['Edinburgh', 'Glasgow', 'Aberdeen', 'Dundee'] },
      { state: 'Wales', cities: ['Cardiff', 'Swansea', 'Newport'] },
      { state: 'Northern Ireland', cities: ['Belfast', 'Derry', 'Lisburn'] }
    ]
  },
  {
    country: 'Canada',
    iso2: 'CA',
    postalMaxLen: 7,
    postalRule: {
      required: true,
      label: 'Postal Code',
      placeholder: 'e.g. K1A 0B1',
      minLen: 6,
      maxLen: 7,
      numericOnly: false,
      uppercase: true,
      allowSpace: true,
      allowHyphen: false,
      regex: /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/,
      errorMessage: 'Please enter a valid Canadian Postal Code (e.g., K1A 0B1).'
    },
    states: [
      { state: 'Ontario', cities: ['Toronto', 'Ottawa', 'Mississauga', 'Brampton', 'Hamilton', 'London', 'Markham', 'Waterloo'] },
      { state: 'British Columbia', cities: ['Vancouver', 'Victoria', 'Surrey', 'Burnaby', 'Richmond', 'Kelowna'] },
      { state: 'Quebec', cities: ['Montreal', 'Quebec City', 'Laval', 'Gatineau', 'Longueuil'] },
      { state: 'Alberta', cities: ['Calgary', 'Edmonton', 'Red Deer', 'Lethbridge'] },
      { state: 'Manitoba', cities: ['Winnipeg', 'Brandon'] },
      { state: 'Nova Scotia', cities: ['Halifax', 'Sydney'] }
    ]
  },
  {
    country: 'UAE',
    iso2: 'AE',
    postalMaxLen: 10,
    postalRule: {
      required: false,
      label: 'P.O. Box (Optional)',
      placeholder: 'Optional (e.g. 00000)',
      minLen: 0,
      maxLen: 10,
      numericOnly: false,
      uppercase: true,
      allowSpace: true,
      allowHyphen: true,
      regex: /^[A-Z0-9\s\-]{2,10}$/,
      errorMessage: 'Please enter a valid UAE P.O. Box / Postal Code (2–10 alphanumeric characters) or leave blank.'
    },
    states: [
      { state: 'Dubai', cities: ['Dubai', 'Deira', 'Bur Dubai', 'Jumeirah', 'Dubai Marina', 'Downtown Dubai', 'Business Bay', 'Al Barsha', 'Jebel Ali'] },
      { state: 'Abu Dhabi', cities: ['Abu Dhabi', 'Al Ain', 'Khalifa City', 'Yas Island', 'Al Reem Island', 'Mussafah'] },
      { state: 'Sharjah', cities: ['Sharjah', 'Al Nahda', 'Al Majaz', 'Khor Fakkan', 'Kalba', 'Al Dhaid'] },
      { state: 'Ajman', cities: ['Ajman', 'Al Nuaimiya', 'Al Jurf', 'Al Rashidiya'] },
      { state: 'Ras Al Khaimah', cities: ['Ras Al Khaimah', 'Al Nakheel', 'Al Hamra'] },
      { state: 'Fujairah', cities: ['Fujairah', 'Dibba Al-Fujairah'] },
      { state: 'Umm Al Quwain', cities: ['Umm Al Quwain'] }
    ]
  },
  {
    country: 'Egypt',
    iso2: 'EG',
    postalMaxLen: 5,
    postalRule: {
      required: true,
      label: 'Postal Code',
      placeholder: 'e.g. 11511',
      minLen: 5,
      maxLen: 5,
      numericOnly: true,
      uppercase: false,
      allowSpace: false,
      allowHyphen: false,
      regex: /^\d{5}$/,
      errorMessage: 'Please enter a valid 5-digit Egyptian Postal Code (e.g., 11511).'
    },
    states: [
      { state: 'Cairo', cities: ['Cairo', 'New Cairo', 'Nasr City', 'Heliopolis', 'Maadi', 'Zamalek', 'Helwan'] },
      { state: 'Giza', cities: ['Giza', '6th of October City', 'Sheikh Zayed City', 'Dokki', 'Mohandessin', 'Haram'] },
      { state: 'Alexandria', cities: ['Alexandria', 'Borg El Arab', 'Smouha', 'Sidi Gaber'] },
      { state: 'Dakahlia', cities: ['Mansoura', 'Talkha', 'Mit Ghamr'] },
      { state: 'Red Sea', cities: ['Hurghada', 'El Gouna', 'Safaga'] },
      { state: 'South Sinai', cities: ['Sharm El Sheikh', 'Dahab'] }
    ]
  },
  {
    country: 'Saudi Arabia',
    iso2: 'SA',
    postalMaxLen: 10,
    postalRule: {
      required: true,
      label: 'Postal Code',
      placeholder: 'e.g. 12211 or 12211-4567',
      minLen: 5,
      maxLen: 10,
      numericOnly: false,
      uppercase: false,
      allowSpace: false,
      allowHyphen: true,
      regex: /^\d{5}(-\d{4})?$/,
      errorMessage: 'Please enter a valid Saudi Postal Code (e.g., 12211 or 12211-4567).'
    },
    states: [
      { state: 'Riyadh', cities: ['Riyadh', 'Al Kharj', 'Diriyah', 'Al Majmaah'] },
      { state: 'Makkah', cities: ['Jeddah', 'Makkah', 'Taif', 'Rabigh'] },
      { state: 'Eastern Province', cities: ['Dammam', 'Al Khobar', 'Dhahran', 'Jubail', 'Al Ahsa'] },
      { state: 'Madinah', cities: ['Madinah', 'Yanbu'] }
    ]
  }
];

let googleMapsScriptPromise: Promise<boolean> | null = null;

// Google Maps JS SDK (Places + Geocoder) ko dynamically load karta hai jab googleMapsApiKey configured ho
export function loadGoogleMapsSdk(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }
  if (typeof google !== 'undefined' && google?.maps) {
    return Promise.resolve(true);
  }
  const apiKey = (environment.googleMapsApiKey || '').trim();
  if (!apiKey) {
    return Promise.resolve(false);
  }
  if (googleMapsScriptPromise) {
    return googleMapsScriptPromise;
  }

  googleMapsScriptPromise = new Promise<boolean>(resolve => {
    const existing = document.getElementById('google-maps-sdk-script');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-maps-sdk-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return googleMapsScriptPromise;
}

export function getCountryLocation(countryName: string): CountryLocationData {
  const clean = (countryName || 'India').trim().toLowerCase();
  return (
    COUNTRY_LOCATION_DATA.find(
      c =>
        c.country.toLowerCase() === clean ||
        c.iso2.toLowerCase() === clean ||
        (clean === 'united arab emirates' && c.iso2 === 'AE') ||
        (clean === 'united states' && c.iso2 === 'US') ||
        (clean === 'united kingdom' && c.iso2 === 'GB')
    ) || COUNTRY_LOCATION_DATA[0]
  );
}

export function getPostalRuleForCountry(countryName: string): PostalCodeRule {
  return getCountryLocation(countryName).postalRule;
}

// Country ke rule ke mutabiq input sanitize karta hai (India/Egypt ke liye digits only, UK/Canada/USA/UAE ke liye alphanumeric/space/hyphen)
export function sanitizeCountryPostalInput(countryName: string, rawValue: string): string {
  const rule = getPostalRuleForCountry(countryName);
  let val = rawValue || '';
  if (rule.uppercase) {
    val = val.toUpperCase();
  }
  if (rule.numericOnly) {
    val = val.replace(/[^0-9]/g, '');
  } else {
    let allowedPattern = 'A-Za-z0-9';
    if (rule.allowSpace) allowedPattern += '\\s';
    if (rule.allowHyphen) allowedPattern += '\\-';
    const stripRegex = new RegExp(`[^${allowedPattern}]`, 'g');
    val = val.replace(stripRegex, '');
    if (rule.allowSpace) {
      val = val.replace(/\s{2,}/g, ' ');
    }
  }
  return val.slice(0, rule.maxLen);
}

// Selected country ke specific postal code format ke hisaab se validate karta hai
export function validateCountryPostalCode(
  countryName: string,
  rawValue: string
): { valid: boolean; error: string; cleaned: string } {
  const rule = getPostalRuleForCountry(countryName);
  let cleaned = (rawValue || '').trim();
  if (rule.uppercase) {
    cleaned = cleaned.toUpperCase();
  }

  if (!cleaned) {
    if (!rule.required) {
      return { valid: true, error: '', cleaned: '' };
    }
    return {
      valid: false,
      error: `${rule.label} is required for ${getCountryLocation(countryName).country}.`,
      cleaned: ''
    };
  }

  if (cleaned.length < rule.minLen || cleaned.length > rule.maxLen) {
    return {
      valid: false,
      error: rule.errorMessage,
      cleaned
    };
  }

  if (rule.regex && !rule.regex.test(cleaned)) {
    return {
      valid: false,
      error: rule.errorMessage,
      cleaned
    };
  }

  return { valid: true, error: '', cleaned };
}

export function getStatesForCountry(countryName: string): string[] {
  return getCountryLocation(countryName).states.map(s => s.state);
}

export function getCitiesForState(countryName: string, stateName: string): string[] {
  const country = getCountryLocation(countryName);
  const cleanState = (stateName || '').trim().toLowerCase();
  const found = country.states.find(s => s.state.toLowerCase() === cleanState);
  return found ? [...found.cities] : [];
}

export function ensureStateAndCityInDataset(countryName: string, stateName: string, cityName: string): void {
  const country = getCountryLocation(countryName);
  const cleanState = (stateName || '').trim();
  const cleanCity = (cityName || '').trim();
  if (!cleanState) return;

  let stateObj = country.states.find(s => s.state.toLowerCase() === cleanState.toLowerCase());
  if (!stateObj) {
    stateObj = { state: cleanState, cities: [] };
    country.states.push(stateObj);
  }
  if (cleanCity && !stateObj.cities.some(c => c.toLowerCase() === cleanCity.toLowerCase())) {
    stateObj.cities.unshift(cleanCity);
  }
}

export interface PinLookupResult {
  found: boolean;
  country?: string;
  state?: string;
  city?: string;
  area?: string;
  displayName?: string;
}

// Google Geocoding API response ke address_components se Country, State, aur City extract karta hai
function extractFromGoogleAddressComponents(components: any[], defaultCountry: string): PinLookupResult {
  if (!Array.isArray(components) || components.length === 0) {
    return { found: false };
  }

  let country = '';
  let state = '';
  let city = '';
  let locality = '';
  let district = '';
  let sublocality = '';

  for (const comp of components) {
    const types: string[] = comp.types || [];
    const name = String(comp.long_name || '').trim();
    if (!name) continue;

    if (types.includes('country')) {
      country = getCountryLocation(name).country;
    } else if (types.includes('administrative_area_level_1')) {
      state = name;
    } else if (types.includes('locality') || types.includes('postal_town')) {
      locality = name;
    } else if (types.includes('administrative_area_level_2') || types.includes('administrative_area_level_3')) {
      if (!district) district = name;
    } else if (types.includes('sublocality') || types.includes('sublocality_level_1') || types.includes('neighborhood')) {
      if (!sublocality) sublocality = name;
    }
  }

  city = locality || district || sublocality;
  const resolvedCountry = country || defaultCountry;

  if (state || city) {
    ensureStateAndCityInDataset(resolvedCountry, state, city);
    return {
      found: true,
      country: resolvedCountry,
      state,
      city,
      area: sublocality || locality
    };
  }

  return { found: false };
}

// Pin Code / Postal Code se Country, State, aur City fetch karta hai:
// 1. Pehle Google Maps Geocoding API (REST + JS Geocoder) use karega
// 2. Fallback: Free India Post API / Zippopotam.us / OpenStreetMap Nominatim API
export async function lookupPostalCode(countryName: string, rawPin: string): Promise<PinLookupResult> {
  const pin = (rawPin || '').trim();
  if (!pin || pin.length < 3) {
    return { found: false };
  }

  const countryObj = getCountryLocation(countryName);
  const apiKey = (environment.googleMapsApiKey || '').trim();

  // 1A. Google Maps Geocoding REST API
  if (apiKey) {
    try {
      const gUrl = `https://maps.googleapis.com/maps/api/geocode/json?components=postal_code:${encodeURIComponent(pin)}|country:${encodeURIComponent(countryObj.iso2)}&key=${encodeURIComponent(apiKey)}`;
      const gRes = await fetch(gUrl);
      if (gRes.ok) {
        const gData = await gRes.json();
        if (gData?.status === 'OK' && Array.isArray(gData.results) && gData.results.length > 0) {
          const parsed = extractFromGoogleAddressComponents(
            gData.results[0].address_components,
            countryObj.country
          );
          if (parsed.found) {
            return parsed;
          }
        }
      }
    } catch {
      // Fall through to Google JS Geocoder or free public APIs
    }
  }

  // 1B. Google Maps JS SDK Geocoder
  if (typeof google !== 'undefined' && google?.maps?.Geocoder) {
    try {
      const geocoder = new google.maps.Geocoder();
      const jsResult = await new Promise<PinLookupResult>(resolve => {
        geocoder.geocode(
          {
            componentRestrictions: {
              country: countryObj.iso2,
              postalCode: pin
            }
          },
          (results: any[], status: string) => {
            if (status === 'OK' && Array.isArray(results) && results.length > 0) {
              resolve(extractFromGoogleAddressComponents(results[0].address_components, countryObj.country));
            } else {
              resolve({ found: false });
            }
          }
        );
      });
      if (jsResult.found) {
        return jsResult;
      }
    } catch {
      // Fall through to free APIs
    }
  }

  // 2. India Post Official Public API (for 6-digit Indian Pincodes)
  if (countryObj.iso2 === 'IN' && /^[1-9][0-9]{5}$/.test(pin)) {
    try {
      const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      if (response.ok) {
        const json = await response.json();
        const firstEntry = Array.isArray(json) ? json[0] : null;
        if (firstEntry && firstEntry.Status === 'Success' && Array.isArray(firstEntry.PostOffice) && firstEntry.PostOffice.length > 0) {
          const po = firstEntry.PostOffice[0];
          const state = String(po.State || '').trim();
          const city = String(po.District || po.Block || po.Name || '').trim();
          const area = String(po.Name || '').trim();
          if (state && city) {
            ensureStateAndCityInDataset('India', state, city);
            return {
              found: true,
              country: 'India',
              state,
              city,
              area
            };
          }
        }
      }
    } catch {
      // Fallback below
    }
  }

  // 3. Zippopotam.us Free Postal API (Supports US, GB, CA, IN, etc.)
  try {
    const iso = countryObj.iso2.toLowerCase();
    const lookupKey = iso === 'ca' ? pin.slice(0, 3) : pin;
    const zipRes = await fetch(`https://api.zippopotam.us/${iso}/${encodeURIComponent(lookupKey)}`);
    if (zipRes.ok) {
      const zipData = await zipRes.json();
      if (Array.isArray(zipData?.places) && zipData.places.length > 0) {
        const place = zipData.places[0];
        const state = String(place['state'] || '').trim();
        const city = String(place['place name'] || '').trim();
        if (state || city) {
          ensureStateAndCityInDataset(countryObj.country, state || countryObj.states[0]?.state || '', city);
          return {
            found: true,
            country: countryObj.country,
            state: state || countryObj.states[0]?.state || '',
            city
          };
        }
      }
    }
  } catch {
    // Fallback to Nominatim
  }

  // 4. OpenStreetMap Nominatim Geocoding API
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(pin)}&country=${encodeURIComponent(countryObj.country)}&format=json&addressdetails=1&limit=1`;
    const nomRes = await fetch(nomUrl, {
      headers: { 'Accept-Language': 'en' }
    });
    if (nomRes.ok) {
      const nomData = await nomRes.json();
      if (Array.isArray(nomData) && nomData.length > 0) {
        const addr = nomData[0].address || {};
        const state = String(addr.state || addr.region || addr.county || '').trim();
        const city = String(addr.city || addr.town || addr.village || addr.state_district || addr.suburb || '').trim();
        if (state || city) {
          ensureStateAndCityInDataset(countryObj.country, state || countryObj.states[0]?.state || '', city);
          return {
            found: true,
            country: countryObj.country,
            state: state || countryObj.states[0]?.state || '',
            city,
            displayName: nomData[0].display_name
          };
        }
      }
    }
  } catch {
    // Ignore network errors
  }

  return { found: false };
}

export interface ParsedStructuredAddress {
  street: string;
  country: string;
  state: string;
  city: string;
  pincode: string;
}

export function formatStructuredAddress(parts: ParsedStructuredAddress): string {
  const street = (parts.street || '').trim();
  const city = (parts.city || '').trim();
  const state = (parts.state || '').trim();
  const pincode = (parts.pincode || '').trim();
  const country = (parts.country || '').trim();

  const segments: string[] = [];
  if (street) segments.push(street);
  if (city && !street.toLowerCase().includes(city.toLowerCase())) {
    segments.push(city);
  }
  const statePin = [state, pincode].filter(Boolean).join(' - ');
  if (statePin) segments.push(statePin);
  if (country) segments.push(country);

  return segments.join(', ').slice(0, 256);
}

export function parseStructuredAddress(fullAddress: string): ParsedStructuredAddress {
  const raw = (fullAddress || '').trim();
  if (!raw) {
    return {
      street: '',
      country: 'India',
      state: '',
      city: '',
      pincode: ''
    };
  }

  let detectedCountry = 'India';
  let detectedState = '';
  let detectedCity = '';
  let pincode = '';

  const lowerRaw = raw.toLowerCase();
  for (const c of COUNTRY_LOCATION_DATA) {
    if (lowerRaw.includes(c.country.toLowerCase())) {
      detectedCountry = c.country;
      break;
    }
  }

  // Extract postal code from "State - PostalCode" or standard patterns
  const dashPinMatch = raw.match(/\s-\s([A-Za-z0-9\s\-]{3,10})(?:,|$)/);
  if (dashPinMatch) {
    pincode = dashPinMatch[1].trim();
  } else {
    const pinMatch = raw.match(/\b([1-9][0-9]{5}|\d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}|[A-Z]\d[A-Z]\s?\d[A-Z]\d)\b/i);
    pincode = pinMatch ? pinMatch[1].trim() : '';
  }

  const countryObj = getCountryLocation(detectedCountry);
  for (const st of countryObj.states) {
    if (lowerRaw.includes(st.state.toLowerCase())) {
      detectedState = st.state;
      for (const ct of st.cities) {
        if (lowerRaw.includes(ct.toLowerCase())) {
          detectedCity = ct;
          break;
        }
      }
      break;
    }
  }

  if (!detectedState) {
    for (const st of countryObj.states) {
      for (const ct of st.cities) {
        if (lowerRaw.includes(ct.toLowerCase())) {
          detectedState = st.state;
          detectedCity = ct;
          break;
        }
      }
      if (detectedState) break;
    }
  }

  const parts = raw.split(',').map(p => p.trim()).filter(Boolean);
  let street = raw;
  if (parts.length >= 2) {
    street = parts[0];
  }

  return {
    street,
    country: detectedCountry,
    state: detectedState,
    city: detectedCity,
    pincode
  };
}
