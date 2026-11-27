export const AREA_OPTIONS = [
  'Ijebu Ode',
  'Ijagun (TASUED)',
  'Other areas near Ijebu Ode',
  'Other',
] as const;

export const STUDENT_OPTIONS = ['Yes, at TASUED', 'Yes, somewhere else', 'No'] as const;

export const CUSTOMER_CRAVINGS = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snacks',
  'Bakery',
  'Pizza',
  'Shawarma',
  'Small chops',
  'Drinks',
] as const;

export const FOOD_CATEGORIES = [
  'Local Bukas',
  'Restaurants',
  'Street Food & Grills',
  'Cafeterias & Campus',
  'Shawarma & Fast Food',
  'Pizzerias',
  'Bakeries',
  'Small Chops',
  'Home Kitchens',
  'Online Sellers & Caterers',
] as const;

export const DELIVERY_OPTIONS = ['Yes', 'No', 'Sometimes'] as const;

export const OPERATING_MODELS = ['Physical location', 'Online', 'Both'] as const;

export const FULFILMENT_OPTIONS = ['Pickup', 'Delivery'] as const;

export const MARKETPLACE_FOOD_TYPES = [
  'local-ijebu-favourites',
  'rice-one-pot',
  'swallow-soups',
  'grills-asun-bbq',
  'street-food-quick-bites',
  'shawarma-burgers-fast-food',
  'breakfast-brunch',
  'snacks-bakery',
  'drinks-refreshments',
  'family-sharing-meals',
  'healthy-special-meals',
] as const;

export const MARKETPLACE_AREAS = ['ijebu-ode', 'ijagun'] as const;

export type MarketplaceArea = (typeof MARKETPLACE_AREAS)[number];
