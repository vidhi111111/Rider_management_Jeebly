export interface StateCityMap {
  state: string;
  cities: string[];
}

export interface CountryLocationData {
  country: string;
  iso2: string;
  postalMaxLen: number;
  states: StateCityMap[];
}

// Country -> State/Province -> Cities dataset (Instant offline cascading + dynamic additions when Pin Code autofills)
export const COUNTRY_LOCATION_DATA: CountryLocationData[] = [
  {
    country: 'India',
    iso2: 'IN',
    postalMaxLen: 6,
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
    country: 'UAE',
    iso2: 'AE',
    postalMaxLen: 6,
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
    postalMaxLen: 5,
    states: [
      { state: 'Riyadh', cities: ['Riyadh', 'Al Kharj', 'Diriyah', 'Al Majmaah'] },
      { state: 'Makkah', cities: ['Jeddah', 'Makkah', 'Taif', 'Rabigh'] },
      { state: 'Eastern Province', cities: ['Dammam', 'Al Khobar', 'Dhahran', 'Jubail', 'Al Ahsa'] },
      { state: 'Madinah', cities: ['Madinah', 'Yanbu'] }
    ]
  },
  {
    country: 'USA',
    iso2: 'US',
    postalMaxLen: 5,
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
    states: [
      { state: 'England', cities: ['London', 'Manchester', 'Birmingham', 'Liverpool', 'Leeds', 'Sheffield', 'Bristol', 'Oxford', 'Cambridge'] },
      { state: 'Scotland', cities: ['Edinburgh', 'Glasgow', 'Aberdeen', 'Dundee'] },
      { state: 'Wales', cities: ['Cardiff', 'Swansea', 'Newport'] },
      { state: 'Northern Ireland', cities: ['Belfast', 'Derry', 'Lisburn'] }
    ]
  }
];

export function getCountryLocation(countryName: string): CountryLocationData {
  const clean = (countryName || 'India').trim().toLowerCase();
  return (
    COUNTRY_LOCATION_DATA.find(
      c => c.country.toLowerCase() === clean || c.iso2.toLowerCase() === clean
    ) || COUNTRY_LOCATION_DATA[0]
  );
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

// Offline popular Indian PIN codes fallback so common pins resolve instantaneously even offline
const OFFLINE_INDIAN_PIN_MAP: Record<string, { state: string; city: string; area: string }> = {
  '140401': { state: 'Punjab', city: 'Rajpura', area: 'Chitkara University / Rajpura' },
  '147001': { state: 'Punjab', city: 'Patiala', area: 'Patiala' },
  '140603': { state: 'Punjab', city: 'Zirakpur', area: 'Zirakpur' },
  '160017': { state: 'Chandigarh', city: 'Chandigarh', area: 'Sector 17, Chandigarh' },
  '160022': { state: 'Chandigarh', city: 'Chandigarh', area: 'Sector 22, Chandigarh' },
  '160036': { state: 'Chandigarh', city: 'Chandigarh', area: 'Sector 36, Chandigarh' },
  '160055': { state: 'Punjab', city: 'Mohali', area: 'Phase 1, Mohali' },
  '160062': { state: 'Punjab', city: 'Mohali', area: 'Phase 8, Mohali' },
  '110001': { state: 'Delhi', city: 'New Delhi', area: 'Connaught Place' },
  '110075': { state: 'Delhi', city: 'Dwarka', area: 'Dwarka Sector 6' },
  '110085': { state: 'Delhi', city: 'Rohini', area: 'Rohini' },
  '122001': { state: 'Haryana', city: 'Gurugram', area: 'Gurugram' },
  '122002': { state: 'Haryana', city: 'Gurugram', area: 'DLF Phase 2, Gurugram' },
  '132001': { state: 'Haryana', city: 'Karnal', area: 'Karnal' },
  '134109': { state: 'Haryana', city: 'Panchkula', area: 'Panchkula' },
  '201301': { state: 'Uttar Pradesh', city: 'Noida', area: 'Noida Sector 1 / 62' },
  '201309': { state: 'Uttar Pradesh', city: 'Noida', area: 'Noida Sector 62' },
  '400001': { state: 'Maharashtra', city: 'Mumbai', area: 'Fort, Mumbai' },
  '411001': { state: 'Maharashtra', city: 'Pune', area: 'Pune' },
  '560001': { state: 'Karnataka', city: 'Bengaluru', area: 'MG Road, Bengaluru' },
  '600001': { state: 'Tamil Nadu', city: 'Chennai', area: 'Chennai' },
  '500001': { state: 'Telangana', city: 'Hyderabad', area: 'Hyderabad' },
  '700001': { state: 'West Bengal', city: 'Kolkata', area: 'Kolkata' },
  '302001': { state: 'Rajasthan', city: 'Jaipur', area: 'Jaipur' },
  '380001': { state: 'Gujarat', city: 'Ahmedabad', area: 'Ahmedabad' }
};

// Free API lookup for PIN / ZIP code -> State, City & Area (India Post API + Zippopotam.us + OpenStreetMap Nominatim)
export async function lookupPostalCode(countryName: string, rawPin: string): Promise<PinLookupResult> {
  const pin = (rawPin || '').trim();
  if (!pin || pin.length < 4) {
    return { found: false };
  }

  const countryObj = getCountryLocation(countryName);

  // 1. If India 6-digit PIN code: try India Post official public API first, with offline fallback
  if (countryObj.iso2 === 'IN' && /^[0-9]{6}$/.test(pin)) {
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

    if (OFFLINE_INDIAN_PIN_MAP[pin]) {
      const hit = OFFLINE_INDIAN_PIN_MAP[pin];
      ensureStateAndCityInDataset('India', hit.state, hit.city);
      return {
        found: true,
        country: 'India',
        state: hit.state,
        city: hit.city,
        area: hit.area
      };
    }
  }

  // 2. Try Zippopotam.us free postal code API for international / Indian postal codes
  try {
    const iso = countryObj.iso2.toLowerCase();
    const zipRes = await fetch(`https://api.zippopotam.us/${iso}/${encodeURIComponent(pin)}`);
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

  // 3. Try OpenStreetMap Nominatim free Geocoding API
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

// Formats Street + City + State + PinCode + Country into a single clean address string (max 256 chars)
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

// Parses an existing address string back into Street, City, State, Pin Code, and Country for Edit Order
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

  // Extract 5 or 6 digit pin code if present
  const pinMatch = raw.match(/\b([0-9]{5,6})\b/);
  const pincode = pinMatch ? pinMatch[1] : '';

  let detectedCountry = 'India';
  let detectedState = '';
  let detectedCity = '';

  const lowerRaw = raw.toLowerCase();
  for (const c of COUNTRY_LOCATION_DATA) {
    if (lowerRaw.includes(c.country.toLowerCase())) {
      detectedCountry = c.country;
      break;
    }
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

  // Extract street portion before the city/state/pin suffix if comma-separated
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
