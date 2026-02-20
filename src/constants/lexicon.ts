import { LexiconItem } from '../types';

export const LEXICON: LexiconItem[] = [
  { name: 'T-Bone Steak', type: 'Beef', uom: 'kg', tags: ['steak', 'grill', 'premium'] },
  { name: 'Rump Steak', type: 'Beef', uom: 'kg', tags: ['steak', 'grill'] },
  { name: 'Beef Stew', type: 'Beef', uom: 'kg', tags: ['stew', 'winter'] },
  { name: 'Pork Chops', type: 'Pork', uom: 'kg', tags: ['grill', 'fry'] },
  { name: 'Lamb Chops', type: 'Lamb', uom: 'kg', tags: ['grill', 'braai'] },
  { name: 'Boerewors', type: 'Sausage', uom: 'kg', tags: ['sausage', 'braai'] },
  { name: 'Chicken Whole', type: 'Chicken', uom: 'unit', tags: ['roast'] },
  { name: 'Chicken Pieces', type: 'Chicken', uom: 'kg', tags: ['stew', 'fry'] },
  { name: 'Coca Cola 2L', type: 'Drinks', uom: 'unit', tags: ['soda', 'beverage'] },
  { name: 'Charcoal 5kg', type: 'Other', uom: 'unit', tags: ['braai', 'fire'] },
];

export const MEAT_LEXICON = LEXICON;
