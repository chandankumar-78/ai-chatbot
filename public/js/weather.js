// MindGlow Geolocation and Weather Service

const WMO_CODES = {
  0: { label: 'Clear Sky', category: 'Sunny' },
  1: { label: 'Mainly Clear', category: 'Sunny' },
  2: { label: 'Partly Cloudy', category: 'Cloudy' },
  3: { label: 'Overcast', category: 'Cloudy' },
  45: { label: 'Foggy', category: 'Foggy' },
  48: { label: 'Depositing Rime Fog', category: 'Foggy' },
  51: { label: 'Light Drizzle', category: 'Drizzling' },
  53: { label: 'Moderate Drizzle', category: 'Drizzling' },
  55: { label: 'Dense Drizzle', category: 'Drizzling' },
  61: { label: 'Slight Rain', category: 'Rainy' },
  63: { label: 'Moderate Rain', category: 'Rainy' },
  65: { label: 'Heavy Rain', category: 'Rainy' },
  71: { label: 'Slight Snowfall', category: 'Snowy' },
  73: { label: 'Moderate Snowfall', category: 'Snowy' },
  75: { label: 'Heavy Snowfall', category: 'Snowy' },
  77: { label: 'Snow Grains', category: 'Snowy' },
  80: { label: 'Slight Rain Showers', category: 'Rainy' },
  81: { label: 'Moderate Rain Showers', category: 'Rainy' },
  82: { label: 'Violent Rain Showers', category: 'Rainy' },
  85: { label: 'Slight Snow Showers', category: 'Snowy' },
  86: { label: 'Heavy Snow Showers', category: 'Snowy' },
  95: { label: 'Thunderstorm', category: 'Stormy' },
  96: { label: 'Thunderstorm with Slight Hail', category: 'Stormy' },
  99: { label: 'Thunderstorm with Heavy Hail', category: 'Stormy' }
};

/**
 * Returns weather category and text label from WMO code.
 */
function parseWeatherCode(code) {
  return WMO_CODES[code] || { label: 'Unspecified Weather', category: 'Cloudy' };
}

/**
 * Retrieves coordinates from navigator geolocation API
 */
function getGeolocationCoordinates() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
      },
      (error) => {
        let msg = 'Unable to retrieve location.';
        if (error.code === error.PERMISSION_DENIED) {
          msg = 'Location access denied. Please grant location permissions if you want weather-aware suggestions.';
        }
        reject(new Error(msg));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 } // 10 minutes cache
    );
  });
}

/**
 * Fetches weather metrics from the Node BFF proxy based on coordinates
 */
async function fetchLocalWeather(latitude, longitude) {
  // Construct parameters safely (inputs are validated on BFF server)
  const url = `/api/weather?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`;
  
  const response = await fetch(url);
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to retrieve weather reports.');
  }

  const data = await response.json();
  const parsed = parseWeatherCode(data.weatherCode);

  return {
    temperature: data.temperature,
    apparentTemperature: data.apparentTemperature,
    humidity: data.humidity,
    windSpeed: data.windSpeed,
    condition: parsed.label,
    category: parsed.category // Sunny, Cloudy, Rainy, Drizzling, Snowy, Stormy, Foggy
  };
}
