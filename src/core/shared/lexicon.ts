import { LexiconItem } from '@core/domain/types';

export const LEXICON: LexiconItem[] = [
  { name: 'T-Bone Steak', category: 'Beef', unit: 'kg', tags: ['steak', 'grill', 'premium'] },
  { name: 'Rump Steak', category: 'Beef', unit: 'kg', tags: ['steak', 'grill'] },
  { name: 'Beef Stew', category: 'Beef', unit: 'kg', tags: ['stew', 'winter'] },
  { name: 'Pork Chops', category: 'Pork', unit: 'kg', tags: ['grill', 'fry'] },
  { name: 'Lamb Chops', category: 'Lamb', unit: 'kg', tags: ['grill', 'braai'] },
  { name: 'Boerewors', category: 'Sausage', unit: 'kg', tags: ['sausage', 'braai'] },
  { name: 'Chicken Whole', category: 'Chicken', unit: 'unit', tags: ['roast'] },
  { name: 'Chicken Pieces', category: 'Chicken', unit: 'kg', tags: ['stew', 'fry'] },
  { name: 'Coca Cola 2L', category: 'Drinks', unit: 'unit', tags: ['soda', 'beverage'] },
  { name: 'Charcoal 5kg', category: 'Other', unit: 'unit', tags: ['braai', 'fire'] },
];

export const MEAT_LEXICON = LEXICON;
