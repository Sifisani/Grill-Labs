
import { LexiconItem } from '../types';

export const MEAT_LEXICON: LexiconItem[] = [
  // BEEF
  { name: 'Beef T-Bone Steak', type: 'Beef', uom: 'kg', tags: ['steak', 'braai', 'premium'] },
  { name: 'Beef Rump Steak', type: 'Beef', uom: 'kg', tags: ['steak', 'lean'] },
  { name: 'Beef Fillet', type: 'Beef', uom: 'kg', tags: ['steak', 'tender', 'expensive'] },
  { name: 'Beef Chuck', type: 'Beef', uom: 'kg', tags: ['stew', 'braise'] },
  { name: 'Beef Brisket', type: 'Beef', uom: 'kg', tags: ['slow cook', 'braai'] },
  { name: 'Beef Short Ribs', type: 'Beef', uom: 'kg', tags: ['ribs', 'stew'] },
  { name: 'Beef Mince (Standard)', type: 'Beef', uom: 'kg', tags: ['mince', 'ground'] },
  { name: 'Beef Mince (Lean)', type: 'Beef', uom: 'kg', tags: ['mince', 'ground', 'healthy'] },
  { name: 'Ox Liver', type: 'Beef', uom: 'kg', tags: ['offal'] },
  { name: 'Ox Tail', type: 'Beef', uom: 'kg', tags: ['offal', 'expensive', 'stew'] },
  { name: 'Beef Boerewors (Traditional)', type: 'Sausage', uom: 'kg', tags: ['sausage', 'braai'] },
  
  // PORK
  { name: 'Pork Chops (Loin)', type: 'Pork', uom: 'kg', tags: ['chops', 'fry'] },
  { name: 'Pork Chops (Shoulder)', type: 'Pork', uom: 'kg', tags: ['chops', 'braai'] },
  { name: 'Pork Ribs (Belly)', type: 'Pork', uom: 'kg', tags: ['ribs', 'sticky'] },
  { name: 'Pork Sausages', type: 'Sausage', uom: 'kg', tags: ['sausage', 'breakfast'] },
  { name: 'Bacon (Streaky)', type: 'Pork', uom: 'kg', tags: ['processed', 'breakfast'] },
  { name: 'Bacon (Back)', type: 'Pork', uom: 'kg', tags: ['processed', 'lean'] },
  
  // CHICKEN
  { name: 'Whole Chicken', type: 'Chicken', uom: 'unit', tags: ['whole', 'roast'] },
  { name: 'Chicken Breast (Fillet)', type: 'Chicken', uom: 'kg', tags: ['lean', 'fillet'] },
  { name: 'Chicken Thighs', type: 'Chicken', uom: 'kg', tags: ['braai', 'stew'] },
  { name: 'Chicken Wings', type: 'Chicken', uom: 'kg', tags: ['braai', 'snack'] },
  { name: 'Chicken Drumsticks', type: 'Chicken', uom: 'kg', tags: ['braai', 'kids'] },
  { name: 'Chicken Liver', type: 'Chicken', uom: 'kg', tags: ['offal'] },
  
  // LAMB / MUTTON
  { name: 'Lamb Chops (Loin)', type: 'Lamb', uom: 'kg', tags: ['chops', 'premium'] },
  { name: 'Lamb Leg', type: 'Lamb', uom: 'kg', tags: ['roast', 'expensive'] },
  { name: 'Mutton Stew', type: 'Lamb', uom: 'kg', tags: ['stew', 'curry'] },
  
  // GROCERY / DRINKS
  { name: 'Coca Cola 2L', type: 'Drinks', uom: 'unit', tags: ['soda', 'beverage'] },
  { name: 'Coca Cola 330ml', type: 'Drinks', uom: 'unit', tags: ['soda', 'beverage'] },
  { name: 'Fanta Orange 2L', type: 'Drinks', uom: 'unit', tags: ['soda', 'beverage'] },
  { name: 'Still Water 500ml', type: 'Drinks', uom: 'unit', tags: ['water'] },
  { name: 'Charcoal 4kg', type: 'Grocery', uom: 'unit', tags: ['braai', 'fuel'] },
  { name: 'Firelighters', type: 'Grocery', uom: 'unit', tags: ['braai'] },
  { name: 'Braai Salt 200g', type: 'Grocery', uom: 'unit', tags: ['spice'] }
];
