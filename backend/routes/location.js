const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/apiResponse');

async function fetchNominatim(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'QuickBasket-App/1.0',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

router.get('/reverse', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat ?? req.query.latitude);
    const lng = parseFloat(req.query.lng ?? req.query.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return errorResponse(res, 'Valid lat and lng are required', 400);
    }

    const data = await fetchNominatim(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`
    );

    if (data && data.address) {
      const addr = data.address;
      const area = addr.suburb || addr.neighbourhood || addr.quarter || addr.road || addr.town || addr.village || '';
      const city = addr.city || addr.town || addr.state_district || addr.county || addr.state || 'Current Location';
      const state = addr.state || '';
      const pincode = addr.postcode || '';
      const lineParts = [addr.house_number, addr.road, area].filter(Boolean);
      const label = area && city && area !== city ? `${area}, ${city}` : city;

      return successResponse(
        res,
        {
          lat,
          lng,
          label,
          area,
          city,
          state,
          pincode,
          address_line1: lineParts.join(', ') || data.display_name?.split(',').slice(0, 3).join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          display_name: data.display_name || label,
          source: 'nominatim',
        },
        'Location resolved'
      );
    }

    // Fallback when offline or Nominatim unavailable
    const coordLabel = `GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
    return successResponse(
      res,
      {
        lat,
        lng,
        label: coordLabel,
        area: '',
        city: 'Current GPS',
        state: '',
        pincode: '',
        address_line1: `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`,
        display_name: coordLabel,
        source: 'coordinates',
      },
      'Location resolved from coordinates'
    );
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

router.get('/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      const [cities] = await pool.execute("SELECT city_id, city_name, state FROM cities ORDER BY status = 'active' DESC, city_id ASC");
      return successResponse(res, cities.map((c) => ({
        label: `${c.city_name}, ${c.state}`,
        city: c.city_name,
        state: c.state,
        lat: c.city_name === 'Hyderabad' ? 17.385044 : c.city_name === 'Bengaluru' ? 12.971599 : 19.075984,
        lng: c.city_name === 'Hyderabad' ? 78.486671 : c.city_name === 'Bengaluru' ? 77.594566 : 72.877656,
      })), 'Locations retrieved');
    }

    const results = await fetchNominatim(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&addressdetails=1&limit=5`
    );

    if (Array.isArray(results) && results.length > 0) {
      const mapped = results.map((r) => {
        const addr = r.address || {};
        const city = addr.city || addr.town || addr.state_district || addr.state || r.name || q;
        const area = addr.suburb || addr.neighbourhood || addr.road || '';
        return {
          label: r.display_name,
          short_label: area ? `${area}, ${city}` : city,
          city,
          state: addr.state || '',
          pincode: addr.postcode || '',
          lat: parseFloat(r.lat),
          lng: parseFloat(r.lon),
        };
      });
      return successResponse(res, mapped, 'Locations found');
    }

    // Fallback to DB cities/areas
    const [areas] = await pool.execute(
      `SELECT sa.area_name, sa.pincode, c.city_name, c.state
       FROM service_areas sa
       JOIN cities c ON c.city_id = sa.city_id
       WHERE sa.area_name LIKE ? OR sa.pincode LIKE ? OR c.city_name LIKE ?
       LIMIT 5`,
      [`%${q}%`, `%${q}%`, `%${q}%`]
    );
    return successResponse(
      res,
      areas.map((a) => ({
        label: `${a.area_name}, ${a.city_name} ${a.pincode}`,
        short_label: `${a.area_name}, ${a.city_name}`,
        city: a.city_name,
        state: a.state,
        pincode: a.pincode,
        lat: 17.4126,
        lng: 78.4484,
      })),
      'Locations found'
    );
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
