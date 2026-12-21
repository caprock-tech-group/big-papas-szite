import type { MenuBoardState } from "./menu.mjs";

// Curated Mexican Spanish. When a new menu item or description is approved,
// add its exact English string and reviewed Spanish translation here before publishing.
// No runtime translation service, AI API, or translation cache is used. Exact source
// matching prevents old ingredient translations being reused after an edit.
const known: Record<string, string> = {
  "Texas Loaded Potatoes": "Papas rellenas al estilo Texas",
  "Bold flavor. Texas sized.": "Sabor intenso. Porciones tamaño Texas.",
  "Bold flavor. Texas style. Big portions.": "Sabor intenso. Estilo Texas. Porciones grandes.",
  "Choice of smoked brisket or pulled pork, smoked queso, bacon, butter, sour cream, shredded cheese, green onions, jalapeños, BBQ drizzle.": "Elige brisket de res ahumado o cerdo deshebrado, salsa de queso ahumado, tocino, mantequilla, crema agria, queso rallado, cebollín, jalapeños y un toque de salsa BBQ.",
  "Choice of smoked brisket or pulled pork, smoked queso, bacon, butter, sour cream, green onions, jalapeños, BBQ drizzle.": "Elige brisket de res ahumado o cerdo deshebrado, salsa de queso ahumado, tocino, mantequilla, crema agria, cebollín, jalapeños y un toque de salsa BBQ.",
  "Seasoned taco meat, queso, shredded cheese, lettuce, pico, sour cream, jalapeños, tortilla strips.": "Carne sazonada para tacos, salsa de queso, queso rallado, lechuga, pico de gallo, crema agria, jalapeños y tiras de tortilla.",
  "Seasoned taco meat, queso, cheddar, lettuce, pico, sour cream, jalapeños, tortilla strips.": "Carne sazonada para tacos, salsa de queso, queso cheddar, lechuga, pico de gallo, crema agria, jalapeños y tiras de tortilla.",
  "Mac & cheese, shredded cheese, bacon": "Macarrones con queso, queso rallado y tocino",
  "Mac & cheese, cheddar, bacon, sour cream, green onions.": "Macarrones con queso, cheddar, tocino, crema agria y cebollín.",
  "Meatballs, marinara, provolone, shredded mozzarella, grated Parmesan.": "Albóndigas, salsa marinara, provolone, mozzarella rallada y parmesano rallado.",
  "Meatballs, marinara, provolone, grated Parmesan.": "Albóndigas, salsa marinara, provolone y parmesano rallado.",
  "Broccoli, cheddar cheese sauce, shredded cheese, sour cream, butter": "Brócoli, salsa de queso cheddar, queso rallado, crema agria y mantequilla",
  "Broccoli, cheddar cheese sauce, cheddar, butter, sour cream.": "Brócoli, salsa de queso cheddar, cheddar, mantequilla y crema agria.",
  "Chicken fried steak, country gravy, shredded cheese.": "Bistec empanizado y frito, salsa cremosa estilo campestre y queso rallado.",
  "Sausage, bacon, egg, sausage country gravy, shredded cheese.": "Salchicha, tocino, huevo, salsa cremosa con salchicha y queso rallado.",
  "Sausage, bacon, egg, country gravy, shredded cheese.": "Salchicha, tocino, huevo, salsa cremosa estilo campestre y queso rallado.",
  "Butter, sour cream, shredded cheese, bacon, green onion": "Mantequilla, crema agria, queso rallado, tocino y cebollín",
  "Crushed Fritos, chili with Beans, shredded cheddar jack cheese, diced onions, jalapeños, and sour cream": "Fritos triturados, chili con frijoles, queso cheddar jack rallado, cebolla picada, jalapeños y crema agria",
  "Chili, shredded cheddar jack cheese, diced onions, jalapeños, and crushed Fritos.": "Chili, queso cheddar jack rallado, cebolla picada, jalapeños y Fritos triturados.",
  "Tender shaved Philly steak, grilled onions, grilled bell pepper, and creamy melted white American and provolone cheese, piled high on a giant buttery baked potato.": "Bistec Philly en láminas finas, cebolla y pimiento asados, queso americano blanco y provolone derretidos sobre una papa gigante al horno con mantequilla.",
  "Our giant buttery baked potato piled high with creamy mac & cheese, hearty Texas-style chili, shredded cheese, sour cream, diced onions, and jalapeños.": "Papa gigante al horno con mantequilla, macarrones cremosos con queso, chili estilo Texas, queso rallado, crema agria, cebolla picada y jalapeños.",
  "Loaded with cubed ham, creamy cheddar cheese sauce, shredded cheese, butter, salt, and pepper": "Con jamón en cubitos, salsa cremosa de queso cheddar, queso rallado, mantequilla, sal y pimienta",
  "Extra meat": "Carne extra", "Extra cheese": "Queso extra", "Bacon": "Tocino", "Jalapeños": "Jalapeños",
  "Sour cream": "Crema agria", "BBQ sauce": "Salsa BBQ", "Ranch": "Aderezo ranch", "Green onions": "Cebollín",
  "Add/Extra Brisket": "Brisket extra", "Add brisket": "Brisket extra", "Add/Extra Pulled Pork": "Cerdo deshebrado extra", "Add pulled pork": "Cerdo deshebrado extra",
  "Chili": "Chili", "Fritos": "Fritos", "Mac and Cheese Cup": "Vasito de macarrones con queso", "Cheese Sauce": "Salsa de queso", "Add/Extra Ham": "Jamón extra",
  "Water": "Agua", "Lemonade": "Limonada", "Sweet tea": "Té dulce", "Soda": "Refresco",
  "Sweet / Unsweet Tea": "Té dulce / sin azúcar", "Coke / Diet Coke": "Coca-Cola / Diet Coke", "Sprite": "Sprite", "Dr. Pepper / Diet Dr. Pepper": "Dr. Pepper / Diet Dr. Pepper",
  "Homemade Hot Chocolate": "Chocolate caliente casero", "Fresh Brewed Coffee": "Café recién hecho",
  "Cherry Cobbler": "Postre de cereza (cobbler)", "Peach Cobbler": "Postre de durazno (cobbler)", "Apple Cobbler": "Postre de manzana (cobbler)",
  "Add a combo": "Agrega un combo", "Cobbler combo": "Combo de postre", "Add any drink + cookie": "Agrega cualquier bebida y una galleta", "Add any drink and Cobbler!": "¡Agrega cualquier bebida y un cobbler!", "Any drink + choice of cobbler": "Cualquier bebida y un cobbler a elegir",
};

const getKnown = (s: string) => Object.hasOwn(known, s) ? known[s] : undefined;
function fields(menu: MenuBoardState) {
  const strings = [menu.board.headline, menu.board.subheadline, menu.board.announcement, menu.board.cookingMessage,
    ...menu.products.filter(x => x.visible !== false).map(x => x.description),
    ...[menu.addOns, menu.drinks, menu.desserts].flatMap(xs => xs.filter(x => x.visible !== false).map(x => x.name)),
    ...[menu.combo, menu.cobblerCombo].filter(x => x.enabled !== false).flatMap(x => [x.label, x.description])];
  return [...new Set(strings.filter(x => x && !getKnown(x)))];
}

export function spanishMenu(menu: MenuBoardState) {
  const unknown = fields(menu);
  const tr = (s: string) => getKnown(s) ?? s;
  const translated = structuredClone(menu);
  for (const k of ["headline", "subheadline", "announcement", "cookingMessage"] as const) translated.board[k] = tr(menu.board[k]);
  translated.products = menu.products.map(x => ({ ...x, description: tr(x.description) }));
  for (const k of ["addOns", "drinks", "desserts"] as const) translated[k] = menu[k].map(x => ({ ...x, name: tr(x.name) }));
  for (const k of ["combo", "cobblerCombo"] as const) translated[k] = { ...menu[k], label: tr(menu[k].label), description: tr(menu[k].description) };
  return { ...translated, spanishIncomplete: unknown.length > 0 };
}
