import { CategoryId, MarketBasket, Product } from '../types/market';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortDesc: string;
  image?: string;
}

export const HERO_IMAGE = '/src/assets/images/hero_marche_frais_1796890633063.jpg';

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'all',
    label: 'Tous les rayons',
    shortDesc: 'L’ensemble des étals frais du matin',
  },
  {
    id: 'legumes',
    label: 'Légumes',
    shortDesc: 'Tomates, gombos, oignons, feuilles fraîches',
    image: '/src/assets/images/panier_legumes_frais_1796890635530.jpg',
  },
  {
    id: 'fruits',
    label: 'Fruits',
    shortDesc: 'Mangues, ananas, papayes, bananes douces',
    image: '/src/assets/images/panier_fruits_saison_1796890633259.jpg',
  },
  {
    id: 'vivres',
    label: 'Tubercules & Vivres',
    shortDesc: 'Plantains, ignames, riz local, haricots',
    image: '/src/assets/images/panier_tubercules_vivres_1796890634064.jpg',
  },
  {
    id: 'proteines',
    label: 'Poissons & Viandes',
    shortDesc: 'Dorades fraîches, poulets fermiers préparés',
    image: '/src/assets/images/panier_poissons_viandes_1796890634913.jpg',
  },
  {
    id: 'epices',
    label: 'Épices & Condiments',
    shortDesc: 'Gingembre, piments, ail violet, bissap',
    image: '/src/assets/images/panier_epices_condiments_1796890634299.jpg',
  },
];

export const PRODUCTS: Product[] = [
  {
    id: 'tomate-fraiche',
    name: 'Tomates rondes mûries au soleil',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Maraîchers d’Anyama',
    unit: '1 kg',
    price: 800,
    freshnessNote: 'Cueillies ce matin',
    description:
      'Tomates charnues, juteuses et parfumées, idéales pour les sauces mijotées, braisés et salades du quotidien.',
    inStock: true,
    iconKey: 'tomato',
    image: '/src/assets/images/produit_tomates_rouges_1796891123426.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'gombo-frais',
    name: 'Gombo tendre du matin',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Vallée du Bandama',
    unit: 'Tas de 500 g',
    price: 550,
    freshnessNote: 'Récolte du jour',
    description:
      'Jeunes gombos verts et croquants, triés à la main pour une sauce gombo onctueuse sans fibres dures.',
    inStock: true,
    iconKey: 'okra',
    image: '/src/assets/images/produit_gombo_vert_1796891123133.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'oignon-violet',
    name: 'Oignons violets fermes',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Coopérative du Nord',
    unit: '1 kg',
    price: 750,
    freshnessNote: 'Séchage naturel',
    description:
      'Bulbes secs à saveur douce et aromatique, base indispensable de toute cuisine familiale.',
    inStock: true,
    iconKey: 'onion',
    image: '/src/assets/images/panier_legumes_frais_1796890635530.jpg',
    imagePosition: 'object-left',
  },
  {
    id: 'poivron-vert',
    name: 'Poivrons verts charnus',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Ferme de Bingerville',
    unit: 'Lot de 4 pièces',
    price: 700,
    freshnessNote: 'Croquant garanti',
    description:
      'Poivrons frais cultivés en plein champ pour parfumer grillades, sautés et marinades.',
    inStock: true,
    iconKey: 'pepper',
    image: '/src/assets/images/panier_legumes_frais_1796890635530.jpg',
    imagePosition: 'object-top',
  },
  {
    id: 'feuilles-epinard',
    name: 'Feuilles d’épinard & gboma lavées',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Jardins de Dabou',
    unit: '2 bottes',
    price: 600,
    freshnessNote: 'Rincées à l’eau claire',
    description:
      'Bottes généreuses de feuilles vertes tendres, prêtes à être ciselées pour vos sauces feuilles.',
    inStock: true,
    iconKey: 'spinach',
    image: '/src/assets/images/panier_legumes_frais_1796890635530.jpg',
    imagePosition: 'object-right',
  },
  {
    id: 'mangue-kent',
    name: 'Mangues Kent dorées',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Vergers de Korhogo',
    unit: 'Lot de 3 pièces',
    price: 1000,
    freshnessNote: 'Maturité parfaite',
    description:
      'Chair fondante sans fil, sucrée et parfumée. Dégustation fraîche ou en jus maison.',
    inStock: true,
    iconKey: 'mango',
    image: '/src/assets/images/produit_mangues_dorees_1796891124013.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'ananas-pain-sucre',
    name: 'Ananas Pain de Sucre',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Bonoua',
    unit: '1 pièce (~1,4 kg)',
    price: 700,
    freshnessNote: 'Récolte mûre sur pied',
    description:
      'Ananas emblématique de Bonoua, ultra-doux et très peu acide avec son cœur tendre comestible.',
    inStock: true,
    iconKey: 'pineapple',
    image: '/src/assets/images/panier_fruits_saison_1796890633259.jpg',
    imagePosition: 'object-right',
  },
  {
    id: 'papaye-solo',
    name: 'Papaye Solo parfumée',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Azaguié',
    unit: '1 pièce',
    price: 650,
    freshnessNote: 'Arrivage matinal',
    description:
      'Papaye à chair orangée veloutée, riche en vitamines pour le petit-déjeuner de la famille.',
    inStock: true,
    iconKey: 'papaya',
    image: '/src/assets/images/panier_fruits_saison_1796890633259.jpg',
    imagePosition: 'object-bottom',
  },
  {
    id: 'banane-douce',
    name: 'Bananes dessert sucrées',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Tiassalé',
    unit: 'Main de 8 doigts',
    price: 750,
    freshnessNote: 'Mûrissage naturel',
    description:
      'Petites bananes douces et parfumées, parfaites pour les goûters et desserts.',
    inStock: true,
    iconKey: 'banana',
    image: '/src/assets/images/panier_fruits_saison_1796890633259.jpg',
    imagePosition: 'object-left',
  },
  {
    id: 'banane-plantain',
    name: 'Bananes plantain jaunes (Alloco)',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Abengourou',
    unit: 'Lot de 5 doigts',
    price: 1100,
    freshnessNote: 'À point pour friture ou bouilli',
    description:
      'Plantains charnus sélectionnés selon votre cuisson : jaunes dorés pour l’alloco ou fermes pour le foutou.',
    inStock: true,
    iconKey: 'plantain',
    image: '/src/assets/images/produit_banane_plantain_1796891125502.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'igname-kponan',
    name: 'Igname Kponan tendre',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Bondoukou',
    unit: '1 tubercule (~2,2 kg)',
    price: 1800,
    freshnessNote: 'Chair blanche fondante',
    description:
      'L’igname préférée des foyers : idéale pour le foutou d’igname, ragoût ou igname bouillie.',
    inStock: true,
    iconKey: 'yam',
    image: '/src/assets/images/produit_igname_frais_1796891123833.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'niebe-patates',
    name: 'Haricots niébé & patates douces',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Bouaké',
    unit: 'Lot 1 kg + 1 kg',
    price: 1500,
    freshnessNote: 'Triés et secs',
    description:
      'Haricots blancs à œil noir faciles à cuire accompagnés de patates douces à chair tendre.',
    inStock: true,
    iconKey: 'cassava',
    image: '/src/assets/images/panier_tubercules_vivres_1796890634064.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'riz-local-parfume',
    name: 'Riz local parfumé grain long',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Rizières de Gagnoa',
    unit: 'Sac de 2 kg',
    price: 1700,
    freshnessNote: 'Nouvelle récolte',
    description:
      'Riz blanc trié et sans brisures excessives, cuisson légère et parfum naturel.',
    inStock: true,
    iconKey: 'rice',
    image: '/src/assets/images/panier_tubercules_vivres_1796890634064.jpg',
    imagePosition: 'object-right',
  },
  {
    id: 'sac-semaine',
    name: 'Le « Sac de la Semaine » complet',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Préparé au marché d’Adjamé',
    unit: 'Sac prêt (Riz 5 kg + Huile + Tomates + Oignons + Cubes)',
    price: 15000,
    freshnessNote: 'Prêt en 1 clic pour toute la semaine',
    description:
      'Pas besoin de chercher : riz parfumé 5 kg, huile végétale 1,5 L, tomates fraîches 2 kg, oignons violets 2 kg et cubes d’assaisonnement réunis dans un seul sac.',
    inStock: true,
    iconKey: 'rice',
    image: '/src/assets/images/sac_semaine_complet_1796983882680.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'dorade-fraiche',
    name: 'Dorades fraîches vidées & écaillées',
    category: 'proteines',
    categoryLabel: 'Poissons & Viandes',
    origin: 'Pêche côtière du matin',
    unit: 'Lot de 2 pièces (~1 kg)',
    price: 3900,
    freshnessNote: 'Chaîne du froid 0–4 °C',
    description:
      'Poissons entiers nettoyés avec soin par notre écaillère, prêts pour le four, la braise ou la sauce claire.',
    inStock: true,
    iconKey: 'fish',
    image: '/src/assets/images/panier_poissons_viandes_1796890634913.jpg',
    imagePosition: 'object-left',
  },
  {
    id: 'poulet-fermier',
    name: 'Poulet fermier découpé',
    category: 'proteines',
    categoryLabel: 'Poissons & Viandes',
    origin: 'Élevage plein air de Toumodi',
    unit: '1 poulet (~1,6 kg)',
    price: 3600,
    freshnessNote: 'Préparé à la commande',
    description:
      'Volaille élevée en plein air à chair savoureuse et ferme, plumée, nettoyée et découpée en morceaux.',
    inStock: true,
    iconKey: 'chicken',
    image: '/src/assets/images/produit_poulet_fermier_1796891125468.jpg',
    imagePosition: 'object-center',
  },
  {
    id: 'gingembre-frais',
    name: 'Gingembre frais racine entière',
    category: 'epices',
    categoryLabel: 'Épices & Condiments',
    origin: 'Divo',
    unit: '500 g',
    price: 600,
    freshnessNote: 'Très parfumé',
    description:
      'Racines fermes et piquantes pour jus de gnamakoudji maison, marinades et infusions.',
    inStock: true,
    iconKey: 'ginger',
    image: '/src/assets/images/panier_epices_condiments_1796890634299.jpg',
    imagePosition: 'object-top',
  },
  {
    id: 'piment-frais',
    name: 'Piments frais rouges & ail violet',
    category: 'epices',
    categoryLabel: 'Épices & Condiments',
    origin: 'Grand-Bassam',
    unit: 'Lot 250 g + 2 têtes',
    price: 550,
    freshnessNote: 'Arôme intense',
    description:
      'Duo indispensable de piments frais récoltés à maturité et d’ail violet parfumé pour vos marinades.',
    inStock: true,
    iconKey: 'chili',
    image: '/src/assets/images/panier_epices_condiments_1796890634299.jpg',
    imagePosition: 'object-right',
  },
  {
    id: 'fleurs-bissap',
    name: 'Fleurs d’hibiscus séchées (Bissap)',
    category: 'epices',
    categoryLabel: 'Épices & Condiments',
    origin: 'Sévaré',
    unit: 'Sachet 300 g',
    price: 850,
    freshnessNote: 'Calices entiers triés',
    description:
      'Fleurs séchées sans poussière offrant une infusion rubis profonde et rafraîchissante.',
    inStock: true,
    iconKey: 'hibiscus',
    image: '/src/assets/images/panier_epices_condiments_1796890634299.jpg',
    imagePosition: 'object-left',
  },
];

export const MARKET_BASKETS: MarketBasket[] = [
  {
    id: 'panier-famille-semaine',
    title: 'Panier Semaine Famille',
    subtitle: 'Légumes essentiels, vivres, poulet fermier & fruits pour 4 à 5 jours',
    servings: '4 personnes',
    image: '/src/assets/images/panier_legumes_frais_1796890635530.jpg',
    imageAlt: 'Panier garni de légumes frais du marché',
    discountNote: 'Sélection complète de Maman',
    items: [
      { productId: 'tomate-fraiche', quantity: 2 },
      { productId: 'oignon-violet', quantity: 1 },
      { productId: 'gombo-frais', quantity: 1 },
      { productId: 'banane-plantain', quantity: 1 },
      { productId: 'riz-local-parfume', quantity: 1 },
      { productId: 'poulet-fermier', quantity: 1 },
      { productId: 'ananas-pain-sucre', quantity: 1 },
    ],
  },
  {
    id: 'panier-poisson-braise',
    title: 'Panier Alloco & Poisson Braisé',
    subtitle: 'Dorades écaillées, plantains jaunes et condiments pour le repas convivial',
    servings: '3 à 4 assiettes',
    image: '/src/assets/images/panier_poissons_viandes_1796890634913.jpg',
    imageAlt: 'Dorades fraîches sur glace et condiments pour grillade',
    discountNote: 'Poissons écaillés inclus',
    items: [
      { productId: 'dorade-fraiche', quantity: 1 },
      { productId: 'banane-plantain', quantity: 2 },
      { productId: 'tomate-fraiche', quantity: 1 },
      { productId: 'oignon-violet', quantity: 1 },
      { productId: 'piment-frais', quantity: 1 },
      { productId: 'gingembre-frais', quantity: 1 },
    ],
  },
  {
    id: 'panier-jus-fruits',
    title: 'Panier Fruits & Jus Maison',
    subtitle: 'Fruits mûrs à point, gingembre et fleurs de bissap pour la semaine',
    servings: '5 litres de jus + fruits',
    image: '/src/assets/images/panier_fruits_saison_1796890633259.jpg',
    imageAlt: 'Mangues, ananas, papaye et bananes mûres du marché',
    discountNote: '100 % récolte de saison',
    items: [
      { productId: 'mangue-kent', quantity: 2 },
      { productId: 'ananas-pain-sucre', quantity: 2 },
      { productId: 'papaye-solo', quantity: 1 },
      { productId: 'banane-douce', quantity: 1 },
      { productId: 'gingembre-frais', quantity: 1 },
      { productId: 'fleurs-bissap', quantity: 1 },
    ],
  },
];

export const NEIGHBORHOOD_SCHEDULES: {
  neighborhood: string;
  windowLabel: string;
  slotValue:
    | 'Cocody : 9h - 11h'
    | 'Plateau : 9h - 11h'
    | 'Abobo : 10h - 12h'
    | 'Adjamé : 10h - 12h'
    | 'Yopougon : 11h - 13h'
    | 'Treichville : 12h - 14h'
    | 'Marcory : 13h - 15h'
    | 'Koumassi : 13h - 15h'
    | 'Port-Bouët : 14h - 16h'
    | 'Bingerville : 14h - 16h';
}[] = [
  { neighborhood: 'Cocody', windowLabel: '9h - 11h', slotValue: 'Cocody : 9h - 11h' },
  { neighborhood: 'Plateau', windowLabel: '9h - 11h', slotValue: 'Plateau : 9h - 11h' },
  { neighborhood: 'Abobo', windowLabel: '10h - 12h', slotValue: 'Abobo : 10h - 12h' },
  { neighborhood: 'Adjamé', windowLabel: '10h - 12h', slotValue: 'Adjamé : 10h - 12h' },
  { neighborhood: 'Yopougon', windowLabel: '11h - 13h', slotValue: 'Yopougon : 11h - 13h' },
  { neighborhood: 'Treichville', windowLabel: '12h - 14h', slotValue: 'Treichville : 12h - 14h' },
  { neighborhood: 'Marcory', windowLabel: '13h - 15h', slotValue: 'Marcory : 13h - 15h' },
  { neighborhood: 'Koumassi', windowLabel: '13h - 15h', slotValue: 'Koumassi : 13h - 15h' },
  { neighborhood: 'Port-Bouët', windowLabel: '14h - 16h', slotValue: 'Port-Bouët : 14h - 16h' },
  { neighborhood: 'Bingerville', windowLabel: '14h - 16h', slotValue: 'Bingerville : 14h - 16h' },
];

export const NEIGHBORHOODS = NEIGHBORHOOD_SCHEDULES.map((s) => s.neighborhood);

export function getScheduleForNeighborhood(neighborhood: string) {
  return (
    NEIGHBORHOOD_SCHEDULES.find((s) => s.neighborhood === neighborhood) ??
    NEIGHBORHOOD_SCHEDULES[0]
  );
}

export const DAILY_PROMO = {
  id: 'promo-mangue-adjame',
  badge: 'Panier du Jour · -20%',
  headline: 'Aujourd’hui, mangue Kent à -20% au marché d’Adjamé',
  marketName: 'Marché d’Adjamé',
  description:
    'Arrivage matinal de Korhogo trié dès 6 h au marché d’Adjamé : profitez de -20% aujourd’hui avant épuisement du lot.',
  productId: 'mangue-kent',
  discountPercent: 20,
  promoPrice: 800,
};

export const WEEKLY_SACK_PROMO = {
  productId: 'sac-semaine',
  title: 'Le « Sac de la Semaine »',
  price: 15000,
  contents: ['Riz parfumé 5 kg', 'Huile végétale 1,5 L', 'Tomates 2 kg', 'Oignons 2 kg', 'Cubes & épices'],
  tagline: 'Pas besoin de chercher : vous prenez le sac et toute la semaine est prête.',
  image: '/src/assets/images/sac_semaine_complet_1796983882680.jpg',
};

export const BEFORE_AFTER_SHOWCASE = {
  vendorName: 'Tantie Mariam · Préparatrice au marché d’Adjamé',
  beforeTime: '6 h 15 · Au marché (Avant)',
  beforeCaption: 'Récolte fraîche sélectionnée à la main dès l’ouverture des étals.',
  beforeImage: '/src/assets/images/marche_matin_avant_1796984250265.jpg',
  afterTime: '7 h 40 · Votre sac prêt (Après)',
  afterCaption: 'Produits lavés, pesés, emballés proprement et scellés avant le départ.',
  afterImage: '/src/assets/images/sac_pret_apres_1796984249685.jpg',
};

export const TOP_MAMAN_VIP = {
  name: 'Maman Awa Koné',
  neighborhood: 'Cocody Angré',
  monthLabel: 'Décembre',
  ordersCount: 14,
  portrait: '/src/assets/images/maman_vip_portrait_1796984251692.jpg',
  perks: ['Livraison prioritaire offerte', 'Panier cadeau surprise du mois', 'Badge & portrait en haut de l’appli'],
};

export const COURIER_ROSTER = [
  'Kouassi Yao',
  'Moussa Diallo',
  'Koné Ibrahim',
  'Bamba Sékou',
];
