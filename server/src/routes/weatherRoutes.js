import { Router } from 'express';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ message: 'lat and lng required' });
    }

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;
    const response = await fetch(url);
    if (!response.ok) {
      return res.status(502).json({ message: 'Weather provider unavailable' });
    }
    const data = await response.json();
    const code = data.current?.weather_code;
    let suggestion =
      'Pleasant conditions — good for sightseeing. Carry a light layer.';
    if (code >= 61 && code < 80) {
      suggestion =
        'Rain likely — pack a jacket and allow buffer time for mountain roads.';
    } else if (code >= 71) {
      suggestion = 'Snow/ice possible at elevation — check trek conditions.';
    } else if (code <= 3 && data.current?.temperature_2m > 28) {
      suggestion = 'Warm day — hydrate and prefer morning outdoor activities.';
    }

    res.json({
      current: data.current,
      daily: data.daily,
      suggestion,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Weather failed' });
  }
});

export default router;
