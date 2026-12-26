import { Router } from 'express';
import { getSeasonalClimate, getWeatherReport, resolveCoords, searchPlaces } from '../services/weatherService.js';
import { requireAuth } from '../utils/auth.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const report = await getWeatherReport({
      lat: req.query.lat,
      lng: req.query.lng,
      place: req.query.place,
    });
    res.json(report);
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || 'Weather failed',
    });
  }
});

router.get('/geocode', requireAuth, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ message: 'Enter a place name to search' });
    }
    const items = await searchPlaces(q);
    if (!items.length) {
      return res.status(404).json({
        message: `No Nepal location found for "${q}"`,
      });
    }
    res.json({ items, best: items[0] });
  } catch (error) {
    res.status(500).json({
      message: error.message || 'Could not search location',
    });
  }
});

router.get('/climate', async (req, res) => {
  try {
    const coords = await resolveCoords({
      lat: req.query.lat,
      lng: req.query.lng,
      place: req.query.place,
    });
    if (!coords) {
      return res.status(400).json({ message: 'lat and lng, or a place name, are required' });
    }
    const climate = await getSeasonalClimate(coords.latitude, coords.longitude);
    res.json({
      ...climate,
      latitude: coords.latitude,
      longitude: coords.longitude,
      place: coords.place || req.query.place || null,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || 'Climate lookup failed',
    });
  }
});

export default router;
