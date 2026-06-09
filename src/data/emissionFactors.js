/**
 * Carbon Emission Factors
 * Sources: EPA, IPCC AR6, IEA 2023
 * All values in kg CO2 equivalent per unit
 */

const EMISSION_FACTORS = {
  transport: {
    car_petrol: {
      factor: 0.192,       // kg CO2e per km (average petrol car)
      unit: 'km',
      label: 'Petrol car',
      description: 'Average petrol/gasoline car',
      icon: '🚗'
    },
    car_diesel: {
      factor: 0.171,       // kg CO2e per km
      unit: 'km',
      label: 'Diesel car',
      description: 'Average diesel car',
      icon: '🚗'
    },
    car_electric: {
      factor: 0.053,       // kg CO2e per km (grid average)
      unit: 'km',
      label: 'Electric car',
      description: 'Electric car (average grid)',
      icon: '🔋'
    },
    car_hybrid: {
      factor: 0.109,       // kg CO2e per km
      unit: 'km',
      label: 'Hybrid car',
      description: 'Hybrid petrol-electric car',
      icon: '🚗'
    },
    bus: {
      factor: 0.089,       // kg CO2e per km (passenger)
      unit: 'km',
      label: 'Bus',
      description: 'Local bus journey',
      icon: '🚌'
    },
    train: {
      factor: 0.041,       // kg CO2e per km
      unit: 'km',
      label: 'Train',
      description: 'National rail',
      icon: '🚂'
    },
    metro: {
      factor: 0.028,       // kg CO2e per km
      unit: 'km',
      label: 'Metro/Subway',
      description: 'Urban metro or subway',
      icon: '🚇'
    },
    flight_short: {
      factor: 0.255,       // kg CO2e per km (incl. radiative forcing)
      unit: 'km',
      label: 'Short-haul flight',
      description: 'Flight under 3 hours',
      icon: '✈️'
    },
    flight_long: {
      factor: 0.195,       // kg CO2e per km
      unit: 'km',
      label: 'Long-haul flight',
      description: 'Flight over 6 hours',
      icon: '✈️'
    },
    motorcycle: {
      factor: 0.114,       // kg CO2e per km
      unit: 'km',
      label: 'Motorcycle',
      description: 'Average motorcycle',
      icon: '🏍️'
    },
    bicycle: {
      factor: 0.0,
      unit: 'km',
      label: 'Bicycle',
      description: 'Zero direct emissions',
      icon: '🚲'
    },
    walking: {
      factor: 0.0,
      unit: 'km',
      label: 'Walking',
      description: 'Zero direct emissions',
      icon: '🚶'
    }
  },

  energy: {
    electricity: {
      factor: 0.233,       // kg CO2e per kWh (India average grid 2023)
      unit: 'kWh',
      label: 'Electricity',
      description: 'Household electricity use',
      icon: '⚡'
    },
    natural_gas: {
      factor: 2.04,        // kg CO2e per cubic meter
      unit: 'm³',
      label: 'Natural gas',
      description: 'Cooking or heating',
      icon: '🔥'
    },
    lpg: {
      factor: 1.51,        // kg CO2e per liter
      unit: 'litre',
      label: 'LPG',
      description: 'Liquefied petroleum gas',
      icon: '🔥'
    },
    coal: {
      factor: 2.42,        // kg CO2e per kg
      unit: 'kg',
      label: 'Coal',
      description: 'Solid fuel for heating',
      icon: '🪨'
    },
    solar: {
      factor: 0.0,
      unit: 'kWh',
      label: 'Solar (self-generated)',
      description: 'Rooftop solar electricity',
      icon: '☀️'
    }
  },

  food: {
    beef: {
      factor: 27.0,        // kg CO2e per kg of food
      unit: 'kg',
      label: 'Beef',
      description: 'Including land use change',
      icon: '🥩'
    },
    lamb: {
      factor: 39.2,
      unit: 'kg',
      label: 'Lamb/Mutton',
      icon: '🥩'
    },
    pork: {
      factor: 12.1,
      unit: 'kg',
      label: 'Pork',
      icon: '🥩'
    },
    chicken: {
      factor: 6.9,
      unit: 'kg',
      label: 'Chicken/Poultry',
      icon: '🍗'
    },
    fish: {
      factor: 6.1,
      unit: 'kg',
      label: 'Fish (farmed)',
      icon: '🐟'
    },
    eggs: {
      factor: 4.8,
      unit: 'kg',
      label: 'Eggs',
      icon: '🥚'
    },
    dairy_milk: {
      factor: 3.2,
      unit: 'litre',
      label: 'Dairy milk',
      icon: '🥛'
    },
    cheese: {
      factor: 13.5,
      unit: 'kg',
      label: 'Cheese',
      icon: '🧀'
    },
    vegetables: {
      factor: 2.0,
      unit: 'kg',
      label: 'Vegetables',
      icon: '🥦'
    },
    fruits: {
      factor: 1.1,
      unit: 'kg',
      label: 'Fruits',
      icon: '🍎'
    },
    rice: {
      factor: 4.0,
      unit: 'kg',
      label: 'Rice',
      icon: '🍚'
    },
    legumes: {
      factor: 0.9,
      unit: 'kg',
      label: 'Legumes/Pulses',
      icon: '🫘'
    },
    plant_milk: {
      factor: 0.9,
      unit: 'litre',
      label: 'Plant-based milk',
      icon: '🌱'
    }
  },

  shopping: {
    clothing_new: {
      factor: 33.4,        // kg CO2e per item (average garment)
      unit: 'item',
      label: 'New clothing',
      description: 'Average garment production',
      icon: '👕'
    },
    clothing_secondhand: {
      factor: 3.0,
      unit: 'item',
      label: 'Second-hand clothing',
      icon: '♻️'
    },
    electronics_smartphone: {
      factor: 70.0,        // kg CO2e per device
      unit: 'item',
      label: 'Smartphone',
      icon: '📱'
    },
    electronics_laptop: {
      factor: 338.0,
      unit: 'item',
      label: 'Laptop',
      icon: '💻'
    },
    furniture: {
      factor: 44.0,        // per item (average)
      unit: 'item',
      label: 'Furniture item',
      icon: '🪑'
    },
    online_delivery: {
      factor: 0.5,         // per package
      unit: 'package',
      label: 'Online delivery package',
      icon: '📦'
    }
  },

  waste: {
    landfill: {
      factor: 0.587,       // kg CO2e per kg waste
      unit: 'kg',
      label: 'Landfill waste',
      icon: '🗑️'
    },
    recycled: {
      factor: -0.15,       // negative = carbon saved
      unit: 'kg',
      label: 'Recycled waste',
      description: 'Saves emissions vs landfill',
      icon: '♻️'
    },
    composted: {
      factor: 0.01,
      unit: 'kg',
      label: 'Composted food waste',
      icon: '🌱'
    }
  },

  water: {
    shower: {
      factor: 0.054,       // kg CO2e per minute (hot water heating)
      unit: 'minutes',
      label: 'Shower',
      description: 'Hot shower (energy for water heating)',
      icon: '🚿'
    },
    bath: {
      factor: 0.6,         // kg CO2e per bath
      unit: 'bath',
      label: 'Bath',
      description: 'Full bathtub of hot water',
      icon: '🛁'
    },
    washing_machine: {
      factor: 0.6,         // kg CO2e per warm wash cycle
      unit: 'wash',
      label: 'Washing machine',
      description: 'Warm/hot wash cycle',
      icon: '🫧'
    },
    dishwasher: {
      factor: 0.7,         // kg CO2e per full cycle
      unit: 'run',
      label: 'Dishwasher',
      description: 'Full dishwasher cycle',
      icon: '🍽️'
    }
  },

  digital: {
    streaming_hd: {
      factor: 0.036,       // kg CO2e per hour (HD streaming, global average)
      unit: 'hours',
      label: 'HD video streaming',
      description: 'Netflix, YouTube HD',
      icon: '📺'
    },
    streaming_4k: {
      factor: 0.054,       // kg CO2e per hour (4K streaming)
      unit: 'hours',
      label: '4K video streaming',
      description: '4K/UHD streaming',
      icon: '📺'
    },
    video_call: {
      factor: 0.018,       // kg CO2e per hour
      unit: 'hours',
      label: 'Video call',
      description: 'Zoom, Teams, Meet',
      icon: '📹'
    },
    social_media: {
      factor: 0.01,        // kg CO2e per hour
      unit: 'hours',
      label: 'Social media browsing',
      description: 'Instagram, X, Facebook',
      icon: '📱'
    },
    gaming_console: {
      factor: 0.12,        // kg CO2e per hour (modern console at 150 W)
      unit: 'hours',
      label: 'Console gaming',
      description: 'PS5, Xbox Series X',
      icon: '🎮'
    },
    gaming_pc: {
      factor: 0.25,        // kg CO2e per hour (high-end gaming PC ~300 W)
      unit: 'hours',
      label: 'PC gaming',
      description: 'High-end gaming PC',
      icon: '🖥️'
    }
  },

  pets: {
    dog_large: {
      factor: 64.2,        // kg CO2e per pet per month (~770 kg/year amortised)
      unit: 'pet',
      label: 'Large dog',
      description: 'Food, vet, grooming (~770 kg CO₂e/year)',
      icon: '🐕'
    },
    dog_small: {
      factor: 33.3,        // kg CO2e per pet per month (~400 kg/year)
      unit: 'pet',
      label: 'Small dog',
      description: 'Food, vet, care (~400 kg CO₂e/year)',
      icon: '🐕'
    },
    cat: {
      factor: 25.8,        // kg CO2e per pet per month (~310 kg/year)
      unit: 'pet',
      label: 'Cat',
      description: 'Food, vet, care (~310 kg CO₂e/year)',
      icon: '🐈'
    },
    rabbit: {
      factor: 8.3,         // kg CO2e per pet per month (~100 kg/year)
      unit: 'pet',
      label: 'Rabbit',
      description: 'Food and care (~100 kg CO₂e/year)',
      icon: '🐇'
    }
  }
};

/**
 * Benchmarks for comparison context
 */
const BENCHMARKS = {
  global_average_annual_kg: 4700,
  india_average_annual_kg: 1900,
  paris_target_annual_kg: 2300,
  sustainable_target_annual_kg: 600,
  us_average_annual_kg: 14000,
  eu_average_annual_kg: 7000
};

/**
 * Reduction tips mapped to categories
 */
const REDUCTION_TIPS = {
  transport: [
    { tip: 'Switch one weekly car trip to public transport', saving_kg_per_week: 3.5, difficulty: 'easy' },
    { tip: 'Walk or cycle for trips under 3 km', saving_kg_per_week: 2.0, difficulty: 'easy' },
    { tip: 'Work from home 2 days per week', saving_kg_per_week: 5.0, difficulty: 'medium' },
    { tip: 'Carpool with a colleague', saving_kg_per_week: 4.0, difficulty: 'medium' },
    { tip: 'Switch to an electric vehicle next purchase', saving_kg_per_year: 1800, difficulty: 'hard' },
    { tip: 'Avoid one short-haul flight, take train instead', saving_kg_per_trip: 180, difficulty: 'medium' }
  ],
  energy: [
    { tip: 'Turn off lights and devices when not in use', saving_kg_per_month: 5, difficulty: 'easy' },
    { tip: 'Set AC to 24°C instead of 20°C', saving_kg_per_month: 8, difficulty: 'easy' },
    { tip: 'Use energy-efficient LED bulbs', saving_kg_per_year: 30, difficulty: 'easy' },
    { tip: 'Install a solar water heater', saving_kg_per_year: 200, difficulty: 'hard' },
    { tip: 'Switch to a green electricity plan', saving_kg_per_year: 500, difficulty: 'medium' }
  ],
  food: [
    { tip: 'Have one meat-free day per week', saving_kg_per_week: 2.5, difficulty: 'easy' },
    { tip: 'Reduce beef consumption by half', saving_kg_per_month: 15, difficulty: 'medium' },
    { tip: 'Buy local and seasonal produce', saving_kg_per_month: 8, difficulty: 'easy' },
    { tip: 'Reduce food waste by planning meals', saving_kg_per_month: 5, difficulty: 'easy' },
    { tip: 'Shift to a plant-forward diet', saving_kg_per_year: 600, difficulty: 'hard' }
  ],
  shopping: [
    { tip: 'Buy second-hand instead of new clothing', saving_kg_per_item: 30, difficulty: 'easy' },
    { tip: 'Repair instead of replacing items', saving_kg_per_year: 50, difficulty: 'easy' },
    { tip: 'Hold onto your smartphone an extra year', saving_kg_per_year: 70, difficulty: 'medium' }
  ],
  waste: [
    { tip: 'Start composting food scraps', saving_kg_per_month: 3, difficulty: 'easy' },
    { tip: 'Set up a home recycling system', saving_kg_per_month: 5, difficulty: 'easy' },
    { tip: 'Bring reusable bags and avoid single-use plastic', saving_kg_per_month: 2, difficulty: 'easy' }
  ],
  water: [
    { tip: 'Shorten showers by 2 minutes', saving_kg_per_month: 3.5, difficulty: 'easy' },
    { tip: 'Switch to cold or warm washes for laundry', saving_kg_per_month: 2, difficulty: 'easy' },
    { tip: 'Fix leaking taps promptly', saving_kg_per_month: 1, difficulty: 'easy' },
    { tip: 'Install a low-flow showerhead', saving_kg_per_year: 20, difficulty: 'medium' }
  ],
  digital: [
    { tip: 'Lower streaming quality from 4K to HD', saving_kg_per_month: 2, difficulty: 'easy' },
    { tip: 'Turn off camera on audio-only calls', saving_kg_per_month: 1.5, difficulty: 'easy' },
    { tip: 'Enable dark mode to reduce screen energy', saving_kg_per_month: 0.5, difficulty: 'easy' },
    { tip: 'Delete unused cloud data and old emails', saving_kg_per_year: 5, difficulty: 'easy' }
  ],
  pets: [
    { tip: 'Choose eco-certified or sustainable pet food brands', saving_kg_per_year: 50, difficulty: 'easy' },
    { tip: 'Try insect-based protein pet food', saving_kg_per_year: 100, difficulty: 'medium' },
    { tip: 'Reduce single-use packaging in pet products', saving_kg_per_year: 20, difficulty: 'easy' }
  ]
};

module.exports = { EMISSION_FACTORS, BENCHMARKS, REDUCTION_TIPS };
