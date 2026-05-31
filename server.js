const express = require('express');
const path = require('path');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '127.0.0.1'; // Strictly listen on localhost for security

// Apply security headers via Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      // Allow Google Fonts styling
      styleSrc: ["'self'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      connectSrc: ["'self'"],
      frameAncestors: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: []
    }
  },
  xFrameOptions: { action: "deny" } // Anti-clickjacking
}));

// Serve static assets from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Secure body parser
app.use(express.json({ limit: '10kb' })); // Rate-limit payload size to prevent DoS

// Weather proxy endpoint with coordinate validation (BFF pattern)
app.get('/api/weather', async (req, res) => {
  try {
    const latStr = req.query.latitude;
    const lonStr = req.query.longitude;

    if (!latStr || !lonStr) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    const lat = parseFloat(latStr);
    const lon = parseFloat(lonStr);

    // Validate coordinates boundaries
    if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ error: 'Invalid coordinates provided' });
    }

    // Call free, privacy-respecting Open-Meteo weather API
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`;
    
    // Note: Node 18+ has a native global fetch API
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Open-Meteo responded with status ${response.status}`);
    }

    const data = await response.json();
    
    // Respond only with necessary safe fields
    const current = data.current;
    if (!current) {
      return res.status(502).json({ error: 'Failed to retrieve weather metrics' });
    }

    res.json({
      temperature: current.temperature_2m,
      apparentTemperature: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      weatherCode: current.weather_code,
      windSpeed: current.wind_speed_10m
    });

  } catch (error) {
    console.error('Error fetching weather:', error.message);
    // Return generic error message to hide diagnostic details (CWE-209)
    res.status(500).json({ error: 'Unable to retrieve weather data. Please try again later.' });
  }
});

// Serve main client
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start listening strictly on local loopback interface
app.listen(PORT, HOST, () => {
  console.log(`[MindGlow Server] Running securely at http://${HOST}:${PORT}`);
  console.log(`[Security Checklist] Bounded strictly to localhost. Helmet CSP active.`);
});
