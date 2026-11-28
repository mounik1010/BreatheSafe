-- ============================================================================
-- BreatheSafe: Phase 2 Vetted Challenges & Achievements Seed Data
-- ============================================================================

INSERT INTO public.challenges (
  id, title, description, category, difficulty, duration, scope,
  completion_criteria, points, min_safe_aqi, max_safe_aqi,
  estimated_co2_kg, impact_formula_note
)
VALUES
  (
    'tr-public-transit-daily',
    'Metro or Bus Commute',
    'Replace a solo car commute with public transit to reduce tailpipe emissions and urban PM.',
    'transportation',
    'easy',
    'daily',
    'individual',
    'Complete at least one round-trip or one-way commute by bus, metro, or rail.',
    40, NULL, NULL, 1.440,
    'Assumes ~8 km trip shifted from average passenger car (~0.18 kg CO2/km) to urban transit (~0.06 kg CO2/km).'
  ),
  (
    'tr-no-idling-daily',
    'Zero Engine Idling',
    'Switch off your vehicle ignition when waiting longer than 60 seconds at signals, pickups, or gates.',
    'transportation',
    'easy',
    'daily',
    'individual',
    'Avoid unnecessary idling across all trips today.',
    25, NULL, NULL, 0.350,
    'Estimated from avoiding ~10 min of passenger vehicle idling (~0.035 kg CO2/min).'
  ),
  (
    'tr-clean-walk-commute',
    'Clean-Air Walkable Errand',
    'Walk for a short errand under 2 km instead of driving, only when local AQI is within safe limits.',
    'transportation',
    'easy',
    'daily',
    'individual',
    'Walk an errand under 2 km when AQI is 100 or below.',
    35, NULL, 100, 0.360,
    'Assumes ~2 km car trip avoided (~0.18 kg CO2/km).'
  ),
  (
    'tr-carpool-kin-weekly',
    'Kin/Kith Carpool Week',
    'Coordinate shared rides with family or friends for school, office, or weekend errands.',
    'transportation',
    'medium',
    'weekly',
    'kin_kith',
    'Complete 3 shared trips with a Kin or Kith connection this week.',
    90, NULL, NULL, 4.320,
    'Assumes 3 x 8 km solo car trips consolidated (~0.18 kg CO2/km avoided).'
  ),
  (
    'iaq-damp-dust-daily',
    'Damp-Cloth Dust Removal',
    'Wipe indoor surfaces and window sills with a damp microfiber cloth to trap settled particulate matter without resuspending dust.',
    'indoor_air_quality',
    'easy',
    'daily',
    'individual',
    'Clean primary living surfaces using a damp cloth instead of dry sweeping.',
    25, NULL, NULL, 0.000,
    'Exposure-reduction habit: lowers indoor resuspended PM without claiming CO2 savings.'
  ),
  (
    'iaq-smart-ventilation',
    'AQI-Verified Window Ventilation',
    'Cross-ventilate rooms for 15 minutes only when outdoor AQI is 75 or better.',
    'indoor_air_quality',
    'easy',
    'daily',
    'individual',
    'Open windows for natural airflow only after verifying outdoor AQI <= 75.',
    30, NULL, 75, 0.000,
    'Exposure-reduction habit: prevents bringing high outdoor PM indoors.'
  ),
  (
    'iaq-filter-check-weekly',
    'Purifier & AC Pre-Filter Maintenance',
    'Inspect and vacuum or rinse washable pre-filters on air purifiers or HVAC intakes so airflow stays efficient.',
    'indoor_air_quality',
    'medium',
    'weekly',
    'individual',
    'Check and clean pre-filters and inspect HEPA replacement schedule.',
    60, NULL, NULL, 0.250,
    'Maintained fans draw slightly less power (~0.5 kWh/week saved on high-duty cycles).'
  ),
  (
    'en-standby-power-daily',
    'Cut Phantom Standby Loads',
    'Power off idle entertainment centers, chargers, and desk monitors overnight.',
    'energy_conservation',
    'easy',
    'daily',
    'individual',
    'Switch off unused power strips before sleep.',
    25, NULL, NULL, 0.280,
    'Assumes ~0.4 kWh overnight standby load avoided (~0.70 kg CO2/kWh grid factor).'
  ),
  (
    'en-thermostat-band-weekly',
    'Efficient Winter Heating Band',
    'Reduce unnecessary space-heater runtime by layering warmly and sealing window drafts.',
    'energy_conservation',
    'medium',
    'weekly',
    'individual',
    'Lower space-heater runtime by at least 1 hour/day across 5 days.',
    80, NULL, NULL, 5.250,
    'Assumes 1.5 kW heater x 5 hrs avoided (~7.5 kWh x 0.70 kg CO2/kWh).'
  ),
  (
    'en-family-blackout-hour',
    'Kin/Kith Energy-Saver Evening',
    'Spend one evening hour with non-essential lights and appliances switched off together.',
    'energy_conservation',
    'easy',
    'weekly',
    'kin_kith',
    'Complete a 60-minute low-power evening with household or friends.',
    65, NULL, NULL, 0.700,
    'Assumes ~1.0 kWh household load avoided during peak grid demand.'
  ),
  (
    'sl-zero-waste-burn',
    'Zero Leaf or Trash Burning',
    'Compost or bag dry garden leaves and household waste instead of open burning.',
    'sustainable_lifestyle',
    'easy',
    'weekly',
    'individual',
    'Ensure zero open biomass or waste burning in your household this week.',
    70, NULL, NULL, 1.500,
    'Avoids concentrated winter PM2.5 spikes and black carbon emissions.'
  ),
  (
    'sl-local-errand-batch',
    'Single-Trip Errand Batching',
    'Combine grocery, pharmacy, and pickup errands into one planned loop to avoid cold-start emissions.',
    'sustainable_lifestyle',
    'medium',
    'weekly',
    'individual',
    'Consolidate at least 3 errands into a single outing.',
    55, NULL, NULL, 1.080,
    'Assumes ~6 km of extra cold-start driving avoided (~0.18 kg CO2/km).'
  ),
  (
    'sl-monthly-green-commute',
    '12 Clean Commutes Month',
    'Log 12 transit, carpool, or safe-AQI walk/cycle commutes over the month.',
    'transportation',
    'hard',
    'monthly',
    'individual',
    'Complete 12 low-emission commutes within the calendar month.',
    200, NULL, NULL, 17.280,
    'Assumes 12 x 8 km commutes shifted from solo car (~0.12 kg CO2/km net savings).'
  ),
  (
    'cm-mask-check-daily',
    'Smog-Ready Kit Check',
    'Verify a well-fitting N95/KN95 respirator is packed before leaving on moderate-to-severe smog days.',
    'community_participation',
    'easy',
    'daily',
    'individual',
    'Prepare protective mask gear when AQI exceeds 100.',
    20, 101, NULL, 0.000,
    'Personal protection readiness during elevated PM2.5 episodes.'
  ),
  (
    'cm-kin-kith-pledge-monthly',
    'Neighborhood Clean-Air Pledge',
    'Invite at least one Kin or Kith member to join weekly low-emission commuting and zero-idling habits.',
    'community_participation',
    'medium',
    'monthly',
    'kin_kith',
    'Maintain at least 1 active Kin/Kith connection and complete 4 group-scoped habits this month.',
    180, NULL, NULL, 4.000,
    'Conservative baseline estimate across shared household commute shifts.'
  )
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  difficulty = EXCLUDED.difficulty,
  duration = EXCLUDED.duration,
  scope = EXCLUDED.scope,
  completion_criteria = EXCLUDED.completion_criteria,
  points = EXCLUDED.points,
  min_safe_aqi = EXCLUDED.min_safe_aqi,
  max_safe_aqi = EXCLUDED.max_safe_aqi,
  estimated_co2_kg = EXCLUDED.estimated_co2_kg,
  impact_formula_note = EXCLUDED.impact_formula_note,
  is_active = EXCLUDED.is_active;

INSERT INTO public.achievements (
  id, title, description, category, icon_name,
  points_threshold, streak_threshold, co2_threshold_kg
)
VALUES
  ('first-step', 'First Clean Choice', 'Earn your first 25 sustainability points.', 'milestone', 'sparkles', 25, NULL, NULL),
  ('streak-3', '3-Day Smog Fighter', 'Complete verified habits 3 days in a row.', 'streak', 'flame', NULL, 3, NULL),
  ('streak-7', '7-Day Clean Habit Streak', 'Maintain a 7-day completion streak.', 'streak', 'trophy', NULL, 7, NULL),
  ('points-250', 'Air Steward', 'Reach 250 cumulative sustainability points.', 'milestone', 'shield', 250, NULL, NULL),
  ('co2-5kg', '5 kg CO2 Avoided', 'Reach 5 kg of estimated CO2 emissions avoided.', 'impact', 'leaf', NULL, NULL, 5.00),
  ('co2-20kg', '20 kg Clean Mobility', 'Reach 20 kg of estimated CO2 emissions avoided.', 'impact', 'wind', NULL, NULL, 20.00)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  icon_name = EXCLUDED.icon_name,
  points_threshold = EXCLUDED.points_threshold,
  streak_threshold = EXCLUDED.streak_threshold,
  co2_threshold_kg = EXCLUDED.co2_threshold_kg;
