/**
 * QuickBasket – Geographic utility functions
 */

const EARTH_RADIUS_KM = 6371;

/**
 * Haversine formula – returns distance in kilometres between two GPS points.
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat  = toRad(lat2 - lat1);
  const dLng  = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Returns a MySQL bounding-box filter string for a lat/lng + radius query.
 * Pre-filtering with a bounding box before Haversine reduces full-table scans.
 *
 * @param {number} lat
 * @param {number} lng
 * @param {number} radiusKm
 * @returns {{ minLat, maxLat, minLng, maxLng }}
 */
function getBoundingBox(lat, lng, radiusKm) {
  const latDelta = radiusKm / EARTH_RADIUS_KM * (180 / Math.PI);
  const lngDelta = radiusKm / (EARTH_RADIUS_KM * Math.cos((lat * Math.PI) / 180)) * (180 / Math.PI);
  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLng: lng - lngDelta,
    maxLng: lng + lngDelta,
  };
}

module.exports = { haversineDistance, getBoundingBox };
