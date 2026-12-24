/**
 * The Grill Labs starter catalog: the common cuts and braai-shop goods a butchery sells.
 * It ships inside the app. When an owner adds a starter pack, the items are COPIED into that business's own
 * catalog, which the owner can then edit freely (the starter list itself is never changed by an owner).
 * If this list grows in a later version, owners can add just the new items; nothing they changed is overwritten.
 */

export const STARTER_CATALOG_VERSION = 1;

export type StarterPackId = 'beef' | 'lamb' | 'pork' | 'chicken' | 'sausages' | 'grocery';

export interface StarterPack {
  id: StarterPackId;
  label: string;
  description: string;
}

export interface StarterItem {
  /** Stable identity, e.g. "beef-t-bone-steak". Never change a key once released. */
  key: string;
  pack: StarterPackId;
  name: string;
  /** One of the app's categories: Beef, Lamb, Pork, Chicken, Sausage, Grocery, Drinks */
  category: string;
  /** Grouping inside the category, e.g. "Braai / Grilling Cuts" or "Offal" */
  subcategory: string;
  unit: 'kg' | 'unit' | 'pack';
  /** Other names people search for, e.g. "Tenderloin" or "Amanqina" */
  aliases: string[];
  /** Choices for the same product, e.g. "Bone-in" / "Boneless" or "3 kg" / "5 kg" */
  variants: string[];
}

export const STARTER_PACKS: StarterPack[] = [
  { id: "beef", label: "Beef", description: "Braai cuts, roasts, mince and offal" },
  { id: "lamb", label: "Mutton & Lamb", description: "Chops, roasts, stews and offal" },
  { id: "pork", label: "Pork", description: "Chops, braai cuts, roasts, bacon and offal" },
  { id: "chicken", label: "Chicken & Poultry", description: "Whole birds, portions, giblets and processed" },
  { id: "sausages", label: "Sausages, Boerewors & Biltong", description: "Fresh sausages, biltong and dried meats" },
  { id: "grocery", label: "Braai-Shop Groceries & Dry Goods", description: "Braai fuel, spices, canned goods, condiments and drinks" },
];

export const STARTER_ITEMS: StarterItem[] = [
  // ---- Beef ----
  { key: "beef-t-bone-steak", pack: "beef", name: "T-Bone Steak", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: [], variants: [] },
  { key: "beef-rump-steak", pack: "beef", name: "Rump Steak", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: [], variants: [] },
  { key: "beef-sirloin-steak", pack: "beef", name: "Sirloin Steak", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: [], variants: [] },
  { key: "beef-club-steak", pack: "beef", name: "Club Steak", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: [], variants: [] },
  { key: "beef-fillet-steak", pack: "beef", name: "Fillet Steak", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: ["Tenderloin"], variants: [] },
  { key: "beef-ribeye-steak", pack: "beef", name: "Ribeye Steak", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: ["Rib Eye"], variants: [] },
  { key: "beef-picanha", pack: "beef", name: "Picanha", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: ["Rump Cap"], variants: [] },
  { key: "beef-beef-short-ribs", pack: "beef", name: "Beef Short Ribs", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: ["Loin Ribs", "Braai Ribs"], variants: [] },
  { key: "beef-beef-espetada", pack: "beef", name: "Beef Espetada", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: ["Beef Skewers"], variants: [] },
  { key: "beef-marinated-beef-steak", pack: "beef", name: "Marinated Beef Steak", category: "Beef", subcategory: "Braai / Grilling Cuts", unit: "kg", aliases: ["Flavoured Steak"], variants: [] },
  { key: "beef-topsides", pack: "beef", name: "Topsides", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: ["Topside"], variants: [] },
  { key: "beef-silverside", pack: "beef", name: "Silverside", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: [], variants: [] },
  { key: "beef-brisket", pack: "beef", name: "Brisket", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: [], variants: ["On the bone", "Boneless"] },
  { key: "beef-chuck-steak", pack: "beef", name: "Chuck Steak", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: [], variants: [] },
  { key: "beef-blade-steak", pack: "beef", name: "Blade Steak", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: [], variants: [] },
  { key: "beef-ox-tail", pack: "beef", name: "Ox Tail", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: ["Oxtail"], variants: [] },
  { key: "beef-beef-shin", pack: "beef", name: "Beef Shin", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: ["Soup Bones", "Marrow Bones", "Marrow"], variants: [] },
  { key: "beef-stew-beef", pack: "beef", name: "Stew Beef", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: ["Beef Stew"], variants: ["Bone-in", "Boneless"] },
  { key: "beef-goulash-beef-strips", pack: "beef", name: "Goulash / Beef Strips", category: "Beef", subcategory: "Roasts & Slow Cooking", unit: "kg", aliases: ["Goulash", "Beef Strips"], variants: [] },
  { key: "beef-regular-beef-mince", pack: "beef", name: "Regular Beef Mince", category: "Beef", subcategory: "Mince & Patties", unit: "kg", aliases: ["Mince"], variants: [] },
  { key: "beef-lean-beef-mince", pack: "beef", name: "Lean Beef Mince", category: "Beef", subcategory: "Mince & Patties", unit: "kg", aliases: ["Lean Mince"], variants: [] },
  { key: "beef-extra-lean-beef-mince", pack: "beef", name: "Extra-Lean Beef Mince", category: "Beef", subcategory: "Mince & Patties", unit: "kg", aliases: ["Extra Lean Mince"], variants: [] },
  { key: "beef-beef-burger-patties", pack: "beef", name: "Beef Burger Patties", category: "Beef", subcategory: "Mince & Patties", unit: "pack", aliases: ["Burger Patties"], variants: [] },
  { key: "beef-beef-tripe", pack: "beef", name: "Beef Tripe", category: "Beef", subcategory: "Offal", unit: "kg", aliases: ["Pens", "Mala", "Mogodu", "Matumbu"], variants: [] },
  { key: "beef-beef-liver", pack: "beef", name: "Beef Liver", category: "Beef", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  { key: "beef-beef-kidney", pack: "beef", name: "Beef Kidney", category: "Beef", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  { key: "beef-beef-heart", pack: "beef", name: "Beef Heart", category: "Beef", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  { key: "beef-beef-tongue", pack: "beef", name: "Beef Tongue", category: "Beef", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  { key: "beef-cow-heels-trotters", pack: "beef", name: "Cow Heels / Trotters", category: "Beef", subcategory: "Offal", unit: "kg", aliases: ["Amanqina", "Matumbu"], variants: [] },
  // ---- Mutton & Lamb ----
  { key: "lamb-lamb-loin-chops", pack: "lamb", name: "Lamb Loin Chops", category: "Lamb", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-lamb-rib-chops", pack: "lamb", name: "Lamb Rib Chops", category: "Lamb", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-lamb-shoulder-chops", pack: "lamb", name: "Lamb Shoulder Chops", category: "Lamb", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-lamb-chump-chops", pack: "lamb", name: "Lamb Chump Chops", category: "Lamb", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-lamb-neck-chops", pack: "lamb", name: "Lamb Neck Chops", category: "Lamb", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-lamb-ribs", pack: "lamb", name: "Lamb Ribs", category: "Lamb", subcategory: "Chops & Braai", unit: "kg", aliases: ["Tjops", "Sosatie Ribs"], variants: [] },
  { key: "lamb-lamb-rashers", pack: "lamb", name: "Lamb Rashers", category: "Lamb", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-leg-of-lamb", pack: "lamb", name: "Leg of Lamb", category: "Lamb", subcategory: "Roasts & Stews", unit: "kg", aliases: [], variants: ["Whole", "Half", "Sliced"] },
  { key: "lamb-shoulder-of-lamb", pack: "lamb", name: "Shoulder of Lamb", category: "Lamb", subcategory: "Roasts & Stews", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-lamb-shanks", pack: "lamb", name: "Lamb Shanks", category: "Lamb", subcategory: "Roasts & Stews", unit: "kg", aliases: [], variants: [] },
  { key: "lamb-lamb-stew", pack: "lamb", name: "Lamb Stew", category: "Lamb", subcategory: "Roasts & Stews", unit: "kg", aliases: [], variants: ["Bone-in", "Braising"] },
  { key: "lamb-lamb-neck", pack: "lamb", name: "Lamb Neck", category: "Lamb", subcategory: "Roasts & Stews", unit: "kg", aliases: [], variants: ["Whole", "Sliced for potjie"] },
  { key: "lamb-lamb-sosaties", pack: "lamb", name: "Lamb Sosaties", category: "Lamb", subcategory: "Roasts & Stews", unit: "kg", aliases: ["Marinated Skewers"], variants: [] },
  { key: "lamb-lamb-liver", pack: "lamb", name: "Lamb Liver", category: "Lamb", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  { key: "lamb-lamb-kidney", pack: "lamb", name: "Lamb Kidney", category: "Lamb", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  { key: "lamb-sheep-heads-smileys", pack: "lamb", name: "Sheep Heads / Smileys", category: "Lamb", subcategory: "Offal", unit: "unit", aliases: ["Matumbu"], variants: [] },
  { key: "lamb-sheep-trotters", pack: "lamb", name: "Sheep Trotters", category: "Lamb", subcategory: "Offal", unit: "kg", aliases: ["Pootjies", "Matumbu"], variants: [] },
  // ---- Pork ----
  { key: "pork-pork-loin-chops", pack: "pork", name: "Pork Loin Chops", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-rib-chops", pack: "pork", name: "Pork Rib Chops", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-shoulder-chops", pack: "pork", name: "Pork Shoulder Chops", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-neck-steaks", pack: "pork", name: "Pork Neck Steaks", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-rashers", pack: "pork", name: "Pork Rashers", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: ["Plain", "Marinated"] },
  { key: "pork-pork-belly-strips", pack: "pork", name: "Pork Belly Strips", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-spare-ribs", pack: "pork", name: "Pork Spare Ribs", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: ["Plain", "BBQ marinated"] },
  { key: "pork-pork-loin-ribs", pack: "pork", name: "Pork Loin Ribs", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: [], variants: [] },
  { key: "pork-eisbein", pack: "pork", name: "Eisbein", category: "Pork", subcategory: "Chops & Braai", unit: "kg", aliases: ["Pork Knuckle"], variants: ["Cured", "Smoked"] },
  { key: "pork-pork-leg-roast", pack: "pork", name: "Pork Leg Roast", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-loin-roast", pack: "pork", name: "Pork Loin Roast", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-belly-roast", pack: "pork", name: "Pork Belly Roast", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-stew-cubes", pack: "pork", name: "Pork Stew / Cubes", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-stir-fry-strips", pack: "pork", name: "Pork Stir-Fry Strips", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "kg", aliases: [], variants: [] },
  { key: "pork-streaky-bacon", pack: "pork", name: "Streaky Bacon", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "pack", aliases: [], variants: [] },
  { key: "pork-back-bacon", pack: "pork", name: "Back Bacon", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "pack", aliases: [], variants: [] },
  { key: "pork-pork-mince", pack: "pork", name: "Pork Mince", category: "Pork", subcategory: "Roasts, Stir-Fry & Bacon", unit: "kg", aliases: [], variants: [] },
  { key: "pork-pork-trotters", pack: "pork", name: "Pork Trotters", category: "Pork", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  { key: "pork-pork-head-masks", pack: "pork", name: "Pork Head / Masks", category: "Pork", subcategory: "Offal", unit: "kg", aliases: ["Matumbu"], variants: [] },
  // ---- Chicken & Poultry ----
  { key: "chicken-whole-chicken", pack: "chicken", name: "Whole Chicken", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: ["Braai Chicken", "Grill Chicken"], variants: [] },
  { key: "chicken-chicken-quarters", pack: "chicken", name: "Chicken Quarters", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: ["Leg & Thigh"], variants: [] },
  { key: "chicken-chicken-breasts", pack: "chicken", name: "Chicken Breasts", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: [], variants: ["Bone-in", "Boneless fillets"] },
  { key: "chicken-chicken-drumsticks", pack: "chicken", name: "Chicken Drumsticks", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-chicken-thighs", pack: "chicken", name: "Chicken Thighs", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-chicken-wings", pack: "chicken", name: "Chicken Wings", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: [], variants: ["Whole", "Wingettes & Drumettes"] },
  { key: "chicken-mixed-chicken-portions", pack: "chicken", name: "Mixed Chicken Portions", category: "Chicken", subcategory: "Whole & Portions", unit: "pack", aliases: ["Braai Pack"], variants: ["1 kg bag", "2 kg bag", "5 kg bag"] },
  { key: "chicken-chicken-espetadas-skewers", pack: "chicken", name: "Chicken Espetadas / Skewers", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-flattened-spatchcock-chicken", pack: "chicken", name: "Flattened / Spatchcock Chicken", category: "Chicken", subcategory: "Whole & Portions", unit: "kg", aliases: [], variants: ["Peri-Peri", "Lemon & Herb"] },
  { key: "chicken-chicken-gizzards", pack: "chicken", name: "Chicken Gizzards", category: "Chicken", subcategory: "Giblets & Economy", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-chicken-livers", pack: "chicken", name: "Chicken Livers", category: "Chicken", subcategory: "Giblets & Economy", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-chicken-hearts", pack: "chicken", name: "Chicken Hearts", category: "Chicken", subcategory: "Giblets & Economy", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-chicken-necks", pack: "chicken", name: "Chicken Necks", category: "Chicken", subcategory: "Giblets & Economy", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-chicken-feet", pack: "chicken", name: "Chicken Feet", category: "Chicken", subcategory: "Giblets & Economy", unit: "kg", aliases: ["Walkie Talkies", "Runaways"], variants: [] },
  { key: "chicken-chicken-heads", pack: "chicken", name: "Chicken Heads", category: "Chicken", subcategory: "Giblets & Economy", unit: "kg", aliases: [], variants: [] },
  { key: "chicken-chicken-burger-patties", pack: "chicken", name: "Chicken Burger Patties", category: "Chicken", subcategory: "Processed", unit: "pack", aliases: [], variants: [] },
  { key: "chicken-chicken-nuggets-pops", pack: "chicken", name: "Chicken Nuggets / Pops", category: "Chicken", subcategory: "Processed", unit: "pack", aliases: [], variants: [] },
  // ---- Sausages, Boerewors & Biltong ----
  { key: "sausages-traditional-boerewors", pack: "sausages", name: "Traditional Boerewors", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: ["Boerewors"], variants: ["Thick", "Thin"] },
  { key: "sausages-chakalaka-boerewors", pack: "sausages", name: "Chakalaka Boerewors", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: [], variants: [] },
  { key: "sausages-cheese-wors", pack: "sausages", name: "Cheese Wors", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: ["Cheese Boerewors"], variants: [] },
  { key: "sausages-garlic-herb-wors", pack: "sausages", name: "Garlic / Herb Wors", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: ["Garlic Wors", "Herb Wors"], variants: [] },
  { key: "sausages-grabouw-wors", pack: "sausages", name: "Grabouw Wors", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: [], variants: [] },
  { key: "sausages-braai-wors", pack: "sausages", name: "Braai Wors", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: [], variants: ["Economy", "Mix"] },
  { key: "sausages-beef-pork-bangers", pack: "sausages", name: "Beef / Pork Bangers", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: ["Bangers"], variants: ["Beef", "Pork"] },
  { key: "sausages-chicken-sausage", pack: "sausages", name: "Chicken Sausage", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: [], variants: [] },
  { key: "sausages-mutton-lamb-sausage", pack: "sausages", name: "Mutton / Lamb Sausage", category: "Sausage", subcategory: "Fresh Sausages", unit: "kg", aliases: [], variants: [] },
  { key: "sausages-russian-sausages", pack: "sausages", name: "Russian Sausages", category: "Sausage", subcategory: "Fresh Sausages", unit: "pack", aliases: [], variants: ["Fresh", "Smoked"] },
  { key: "sausages-vienna-sausages", pack: "sausages", name: "Vienna Sausages", category: "Sausage", subcategory: "Fresh Sausages", unit: "pack", aliases: [], variants: [] },
  { key: "sausages-beef-biltong", pack: "sausages", name: "Beef Biltong", category: "Sausage", subcategory: "Dried & Cured (Biltong Bar)", unit: "kg", aliases: [], variants: ["Sliced", "Sticks", "Whole"] },
  { key: "sausages-chilli-beef-biltong", pack: "sausages", name: "Chilli Beef Biltong", category: "Sausage", subcategory: "Dried & Cured (Biltong Bar)", unit: "kg", aliases: [], variants: [] },
  { key: "sausages-droewors", pack: "sausages", name: "Droëwors", category: "Sausage", subcategory: "Dried & Cured (Biltong Bar)", unit: "kg", aliases: ["Drywors"], variants: ["Original", "Chilli", "Beef", "Game"] },
  { key: "sausages-chilli-bites", pack: "sausages", name: "Chilli Bites", category: "Sausage", subcategory: "Dried & Cured (Biltong Bar)", unit: "kg", aliases: [], variants: [] },
  { key: "sausages-cabanossi", pack: "sausages", name: "Cabanossi", category: "Sausage", subcategory: "Dried & Cured (Biltong Bar)", unit: "kg", aliases: [], variants: [] },
  // ---- Braai-Shop Groceries & Dry Goods ----
  { key: "grocery-charcoal", pack: "grocery", name: "Charcoal", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: ["3 kg", "5 kg", "10 kg"] },
  { key: "grocery-firewood", pack: "grocery", name: "Firewood", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: ["Camelthorn (Kameeldoring)", "Sekelbos", "Blue gum"] },
  { key: "grocery-firelighters", pack: "grocery", name: "Firelighters", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: ["Fire Lighters"], variants: [] },
  { key: "grocery-matches", pack: "grocery", name: "Matches", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-lighters", pack: "grocery", name: "Lighters", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-braai-tongs", pack: "grocery", name: "Braai Tongs", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-braai-grids", pack: "grocery", name: "Braai Grids", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-aluminium-foil-heavy-duty", pack: "grocery", name: "Aluminium Foil (Heavy Duty)", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: ["Foil"], variants: [] },
  { key: "grocery-cling-wrap", pack: "grocery", name: "Cling Wrap", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-butcher-paper", pack: "grocery", name: "Butcher Paper", category: "Grocery", subcategory: "Braai Fuel & Hardware", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-braai-salt-coarse-salt", pack: "grocery", name: "Braai Salt / Coarse Salt", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-braai-spice", pack: "grocery", name: "Braai Spice", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: ["Six Gun Grill"], variants: [] },
  { key: "grocery-meat-tenderizer", pack: "grocery", name: "Meat Tenderizer", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-steak-chops-spice", pack: "grocery", name: "Steak & Chops Spice", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-chicken-spice", pack: "grocery", name: "Chicken Spice", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-peri-peri-spice-marinade", pack: "grocery", name: "Peri-Peri Spice / Marinade", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-bbq-marinade-basting-sauce", pack: "grocery", name: "BBQ Marinade / Basting Sauce", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-garlic-herb-marinade", pack: "grocery", name: "Garlic & Herb Marinade", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-worcestershire-sauce", pack: "grocery", name: "Worcestershire Sauce", category: "Grocery", subcategory: "Spices, Rubs & Marinades", unit: "unit", aliases: ["Worcestersauce"], variants: [] },
  { key: "grocery-chakalaka", pack: "grocery", name: "Chakalaka", category: "Grocery", subcategory: "Canned Goods & Sides", unit: "unit", aliases: [], variants: ["Mild", "Hot", "Extra hot"] },
  { key: "grocery-baked-beans", pack: "grocery", name: "Baked Beans", category: "Grocery", subcategory: "Canned Goods & Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-creamed-sweetcorn", pack: "grocery", name: "Creamed Sweetcorn", category: "Grocery", subcategory: "Canned Goods & Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-tinned-tomato-onion-mix", pack: "grocery", name: "Tinned Tomato & Onion Mix", category: "Grocery", subcategory: "Canned Goods & Sides", unit: "unit", aliases: ["Smoor"], variants: [] },
  { key: "grocery-maize-meal", pack: "grocery", name: "Maize Meal", category: "Grocery", subcategory: "Canned Goods & Sides", unit: "unit", aliases: ["Pap", "Mealie Meal"], variants: ["1 kg", "2.5 kg", "5 kg", "10 kg"] },
  { key: "grocery-rice", pack: "grocery", name: "Rice", category: "Grocery", subcategory: "Canned Goods & Sides", unit: "unit", aliases: [], variants: ["1 kg", "2 kg"] },
  { key: "grocery-samp-beans", pack: "grocery", name: "Samp & Beans", category: "Grocery", subcategory: "Canned Goods & Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-tomato-sauce", pack: "grocery", name: "Tomato Sauce", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: ["Ketchup"], variants: [] },
  { key: "grocery-mustard", pack: "grocery", name: "Mustard", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-mayonnaise", pack: "grocery", name: "Mayonnaise", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-chilli-sauce", pack: "grocery", name: "Chilli Sauce", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-atchar", pack: "grocery", name: "Atchar", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: ["Mango", "Vegetable"] },
  { key: "grocery-garlic-bread", pack: "grocery", name: "Garlic Bread", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-bread-rolls", pack: "grocery", name: "Bread Rolls", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-hot-dog-buns", pack: "grocery", name: "Hot Dog Buns", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-potatoes", pack: "grocery", name: "Potatoes", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-onions", pack: "grocery", name: "Onions", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-tomatoes", pack: "grocery", name: "Tomatoes", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-peppers", pack: "grocery", name: "Peppers", category: "Grocery", subcategory: "Condiments & Fresh Sides", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-soft-drinks", pack: "grocery", name: "Soft Drinks", category: "Drinks", subcategory: "Beverages & Ice", unit: "unit", aliases: ["Cold Drinks"], variants: ["2 L", "500 ml", "Can"] },
  { key: "grocery-water", pack: "grocery", name: "Water", category: "Drinks", subcategory: "Beverages & Ice", unit: "unit", aliases: [], variants: ["Still", "Sparkling"] },
  { key: "grocery-energy-drinks", pack: "grocery", name: "Energy Drinks", category: "Drinks", subcategory: "Beverages & Ice", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-mixers", pack: "grocery", name: "Mixers", category: "Drinks", subcategory: "Beverages & Ice", unit: "unit", aliases: [], variants: [] },
  { key: "grocery-ice-bags", pack: "grocery", name: "Ice Bags", category: "Drinks", subcategory: "Beverages & Ice", unit: "unit", aliases: ["Ice"], variants: ["2 kg", "5 kg"] },
];
