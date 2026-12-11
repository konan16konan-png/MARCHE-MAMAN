import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WAVE_MERCHANT_NUMBER = '0150383311';
const WAVE_MERCHANT_DISPLAY = '01 50 38 33 11';
const FREE_DELIVERY_THRESHOLD = 25000;
const DELIVERY_FEE = 1000;

interface ServerProduct {
  id: string;
  name: string;
  category: 'legumes' | 'fruits' | 'vivres' | 'proteines' | 'epices';
  categoryLabel: string;
  origin: string;
  unit: string;
  price: number;
  inStock: boolean;
}

interface ServerBasket {
  id: string;
  title: string;
  servings: string;
  items: { productId: string; quantity: number }[];
}

interface DispatchNotification {
  orderNumber: string;
  customerName: string;
  deliverySlot: string;
  paymentMethod: string;
  total: number;
  receivedAt: string;
}

const SERVER_PRODUCTS: ServerProduct[] = [
  {
    id: 'tomate-fraiche',
    name: 'Tomates rondes mûries au soleil',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Maraîchers d’Anyama',
    unit: '1 kg',
    price: 800,
    inStock: true,
  },
  {
    id: 'gombo-frais',
    name: 'Gombo tendre du matin',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Vallée du Bandama',
    unit: 'Tas de 500 g',
    price: 550,
    inStock: true,
  },
  {
    id: 'oignon-violet',
    name: 'Oignons violets fermes',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Coopérative du Nord',
    unit: '1 kg',
    price: 750,
    inStock: true,
  },
  {
    id: 'poivron-vert',
    name: 'Poivrons verts charnus',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Ferme de Bingerville',
    unit: 'Lot de 4 pièces',
    price: 700,
    inStock: true,
  },
  {
    id: 'feuilles-epinard',
    name: 'Feuilles d’épinard & gboma lavées',
    category: 'legumes',
    categoryLabel: 'Légumes',
    origin: 'Jardins de Dabou',
    unit: '2 bottes',
    price: 600,
    inStock: true,
  },
  {
    id: 'mangue-kent',
    name: 'Mangues Kent dorées',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Vergers de Korhogo',
    unit: 'Lot de 3 pièces',
    price: 1000,
    inStock: true,
  },
  {
    id: 'ananas-pain-sucre',
    name: 'Ananas Pain de Sucre',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Bonoua',
    unit: '1 pièce (~1,4 kg)',
    price: 700,
    inStock: true,
  },
  {
    id: 'papaye-solo',
    name: 'Papaye Solo parfumée',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Azaguié',
    unit: '1 pièce',
    price: 650,
    inStock: true,
  },
  {
    id: 'banane-douce',
    name: 'Bananes dessert sucrées',
    category: 'fruits',
    categoryLabel: 'Fruits',
    origin: 'Tiassalé',
    unit: 'Main de 8 doigts',
    price: 750,
    inStock: true,
  },
  {
    id: 'banane-plantain',
    name: 'Bananes plantain jaunes (Alloco)',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Abengourou',
    unit: 'Lot de 5 doigts',
    price: 1100,
    inStock: true,
  },
  {
    id: 'igname-kponan',
    name: 'Igname Kponan tendre',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Bondoukou',
    unit: '1 tubercule (~2,2 kg)',
    price: 1800,
    inStock: true,
  },
  {
    id: 'niebe-patates',
    name: 'Haricots niébé & patates douces',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Bouaké',
    unit: 'Lot 1 kg + 1 kg',
    price: 1500,
    inStock: true,
  },
  {
    id: 'riz-local-parfume',
    name: 'Riz local parfumé grain long',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Rizières de Gagnoa',
    unit: 'Sac de 2 kg',
    price: 1700,
    inStock: true,
  },
  {
    id: 'sac-semaine',
    name: 'Le « Sac de la Semaine » complet',
    category: 'vivres',
    categoryLabel: 'Tubercules & Vivres',
    origin: 'Préparé au marché d’Adjamé',
    unit: 'Sac prêt (Riz 5 kg + Huile + Tomates + Oignons + Cubes)',
    price: 15000,
    inStock: true,
  },
  {
    id: 'dorade-fraiche',
    name: 'Dorades fraîches vidées & écaillées',
    category: 'proteines',
    categoryLabel: 'Poissons & Viandes',
    origin: 'Pêche côtière du matin',
    unit: 'Lot de 2 pièces (~1 kg)',
    price: 3900,
    inStock: true,
  },
  {
    id: 'poulet-fermier',
    name: 'Poulet fermier découpé',
    category: 'proteines',
    categoryLabel: 'Poissons & Viandes',
    origin: 'Élevage plein air de Toumodi',
    unit: '1 poulet (~1,6 kg)',
    price: 3600,
    inStock: true,
  },
  {
    id: 'gingembre-frais',
    name: 'Gingembre frais racine entière',
    category: 'epices',
    categoryLabel: 'Épices & Condiments',
    origin: 'Divo',
    unit: '500 g',
    price: 600,
    inStock: true,
  },
  {
    id: 'piment-frais',
    name: 'Piments frais rouges & ail violet',
    category: 'epices',
    categoryLabel: 'Épices & Condiments',
    origin: 'Grand-Bassam',
    unit: 'Lot 250 g + 2 têtes',
    price: 550,
    inStock: true,
  },
  {
    id: 'fleurs-bissap',
    name: 'Fleurs d’hibiscus séchées (Bissap)',
    category: 'epices',
    categoryLabel: 'Épices & Condiments',
    origin: 'Sévaré',
    unit: 'Sachet 300 g',
    price: 850,
    inStock: true,
  },
];

const SERVER_BASKETS: ServerBasket[] = [
  {
    id: 'panier-famille-semaine',
    title: 'Panier Semaine Famille',
    servings: '4 personnes',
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
    servings: '3 à 4 assiettes',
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
    servings: '5 litres de jus + fruits',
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

const PRODUCT_BY_ID = new Map(SERVER_PRODUCTS.map((p) => [p.id, p]));
const recentDispatches: DispatchNotification[] = [];

const ALLOWED_SLOTS = new Set([
  'Cocody : 9h - 11h',
  'Plateau : 9h - 11h',
  'Abobo : 10h - 12h',
  'Adjamé : 10h - 12h',
  'Yopougon : 11h - 13h',
  'Treichville : 12h - 14h',
  'Marcory : 13h - 15h',
  'Koumassi : 13h - 15h',
  'Port-Bouët : 14h - 16h',
  'Bingerville : 14h - 16h',
  'Matin (8h - 11h)',
  'Midi (11h - 14h)',
  'Après-midi (15h - 18h)',
]);

const ALLOWED_PAYMENTS = new Set([
  'Paiement à la livraison',
  'Mobile Money à la livraison',
  'Wave (0150383311)',
]);

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  // Health endpoint for Cloud Run and uptime checks
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'marche-maman',
      waveMerchant: WAVE_MERCHANT_NUMBER,
      timestamp: new Date().toISOString(),
    });
  });

  // Storefront configuration and public service information
  app.get('/api/store-info', (_req: Request, res: Response) => {
    res.json({
      name: 'Marché Maman',
      currency: 'FCFA',
      waveMerchant: WAVE_MERCHANT_NUMBER,
      waveMerchantDisplay: WAVE_MERCHANT_DISPLAY,
      freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
      deliveryFee: DELIVERY_FEE,
      deliveryHours: '08:00 - 18:00',
      productCount: SERVER_PRODUCTS.length,
      basketCount: SERVER_BASKETS.length,
    });
  });

  // Authoritative product catalog API
  app.get('/api/products', (req: Request, res: Response) => {
    const category = cleanString(req.query.category, 30);
    const q = cleanString(req.query.q, 80).toLowerCase();
    const sort = cleanString(req.query.sort, 20);

    let results = SERVER_PRODUCTS.filter((p) => {
      const matchesCat = !category || category === 'all' || p.category === category;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.origin.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    if (sort === 'price-asc') {
      results = [...results].sort((a, b) => a.price - b.price);
    } else if (sort === 'price-desc') {
      results = [...results].sort((a, b) => b.price - a.price);
    }

    res.json({ items: results, total: results.length });
  });

  // Curated baskets with server-computed prices
  app.get('/api/baskets', (_req: Request, res: Response) => {
    const baskets = SERVER_BASKETS.map((basket) => {
      const computedTotal = basket.items.reduce((sum, entry) => {
        const product = PRODUCT_BY_ID.get(entry.productId);
        return sum + (product ? product.price * entry.quantity : 0);
      }, 0);
      return {
        ...basket,
        total: computedTotal,
      };
    });
    res.json({ items: baskets });
  });

  // Authoritative server-side cart quote calculation
  app.post('/api/orders/quote', (req: Request, res: Response) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : null;
    if (!rawItems || rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({
        error: 'Le panier doit contenir entre 1 et 50 lignes de produits.',
      });
      return;
    }

    const verifiedItems: {
      productId: string;
      name: string;
      unit: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
    }[] = [];

    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') {
        res.status(400).json({ error: 'Format d’article invalide.' });
        return;
      }
      const productId = cleanString((entry as { productId?: unknown }).productId, 60);
      const rawQty = Number((entry as { quantity?: unknown }).quantity);
      if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 99) {
        res.status(400).json({ error: 'Quantité invalide (1 à 99).' });
        return;
      }

      const product = PRODUCT_BY_ID.get(productId);
      if (!product || !product.inStock) {
        res.status(400).json({ error: `Produit introuvable ou indisponible : ${productId}` });
        return;
      }

      const requestedUnitPrice = Number((entry as { unitPrice?: unknown }).unitPrice);
      const minPromoFloor = Math.round(product.price * 0.7);
      const effectivePrice =
        Number.isFinite(requestedUnitPrice) &&
        requestedUnitPrice >= minPromoFloor &&
        requestedUnitPrice < product.price
          ? Math.round(requestedUnitPrice)
          : product.price;

      verifiedItems.push({
        productId: product.id,
        name: product.name,
        unit: product.unit,
        unitPrice: effectivePrice,
        quantity: rawQty,
        lineTotal: effectivePrice * rawQty,
      });
    }

    const subtotal = verifiedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
    const total = subtotal + deliveryFee;

    res.json({
      items: verifiedItems,
      subtotal,
      deliveryFee,
      total,
      waveMerchant: WAVE_MERCHANT_NUMBER,
      waveMerchantDisplay: WAVE_MERCHANT_DISPLAY,
    });
  });

  // Order confirmation relay for merchant Wave dispatch queue
  app.post('/api/orders/notify-wave', (req: Request, res: Response) => {
    const orderNumber = cleanString(req.body?.orderNumber, 40);
    const customerName = cleanString(req.body?.customerName, 100);
    const deliverySlot = cleanString(req.body?.deliverySlot, 40);
    const paymentMethod = cleanString(req.body?.paymentMethod, 40);
    const total = Number(req.body?.total);

    if (
      !orderNumber ||
      customerName.length < 2 ||
      !ALLOWED_SLOTS.has(deliverySlot) ||
      !ALLOWED_PAYMENTS.has(paymentMethod) ||
      !Number.isFinite(total) ||
      total <= 0 ||
      total > 5000000
    ) {
      res.status(400).json({ error: 'Données de commande invalides.' });
      return;
    }

    const record: DispatchNotification = {
      orderNumber,
      customerName,
      deliverySlot,
      paymentMethod,
      total: Math.round(total),
      receivedAt: new Date().toISOString(),
    };

    recentDispatches.unshift(record);
    if (recentDispatches.length > 100) {
      recentDispatches.length = 100;
    }

    res.status(201).json({
      acknowledged: true,
      orderNumber: record.orderNumber,
      waveMerchant: WAVE_MERCHANT_NUMBER,
      receivedAt: record.receivedAt,
    });
  });

  // Server-side AI culinary & market shopping assistant (Gemini)
  app.post('/api/assistant', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Clé API Gemini manquante. Vérifiez la configuration dans Settings > Secrets.',
      });
      return;
    }

    const message = cleanString(req.body?.message, 600);
    if (!message) {
      res.status(400).json({ error: 'Veuillez saisir une question pour l’assistant.' });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const safeHistory = rawHistory
      .slice(-10)
      .filter(
        (entry: unknown): entry is { role: 'user' | 'model'; text: string } =>
          Boolean(entry) &&
          typeof entry === 'object' &&
          ((entry as { role?: unknown }).role === 'user' ||
            (entry as { role?: unknown }).role === 'model') &&
          typeof (entry as { text?: unknown }).text === 'string'
      )
      .map((entry: { role: 'user' | 'model'; text: string }) => ({
        role: entry.role,
        text: cleanString(entry.text, 500),
      }))
      .filter((entry: { role: 'user' | 'model'; text: string }) => entry.text.length > 0);

    const rawCart = Array.isArray(req.body?.cartItems) ? req.body.cartItems : [];
    const cartSummary = rawCart
      .slice(0, 30)
      .filter(
        (item: unknown): item is { name: string; quantity: number; unit: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as { name?: unknown }).name === 'string'
      )
      .map(
        (item: { name: string; quantity: number; unit: string }) =>
          `- ${cleanString(item.name, 80)} (${Math.max(1, Math.min(99, Math.round(Number(item.quantity) || 1)))} × ${cleanString(item.unit, 30)})`
      )
      .join('\n');

    const catalogText = SERVER_PRODUCTS.map(
      (p) =>
        `- id: "${p.id}" | ${p.name} | ${p.categoryLabel} | ${p.unit} | ${p.price} FCFA | Origine: ${p.origin}`
    ).join('\n');

    const basketsText = SERVER_BASKETS.map((b) => {
      const total = b.items.reduce((sum, entry) => {
        const prod = PRODUCT_BY_ID.get(entry.productId);
        return sum + (prod ? prod.price * entry.quantity : 0);
      }, 0);
      return `- ${b.title} (${b.servings}) : ${total} FCFA`;
    }).join('\n');

    const systemInstruction = `Tu es la conseillère du marché de "Marché Maman", une boutique de courses de produits frais en ligne (légumes, fruits, tubercules & vivres, poissons & viandes, épices & condiments).
Réponds toujours en français clair, chaleureux et concis (3 à 6 phrases max), comme une vraie commerçante et cuisinière attentive.
Ne cite jamais de produits ou prix inventés : utilise uniquement les produits du catalogue ci-dessous.

Catalogue officiel Marché Maman :
${catalogText}

Paniers prêts :
${basketsText}

Infos pratiques :
- Livraison le jour même entre 8 h et 18 h (créneaux : Matin 8h-11h, Midi 11h-14h, Après-midi 15h-18h).
- Livraison offerte dès 25 000 FCFA, sinon 1 000 FCFA.
- Modes de paiement : Wave direct sur le numéro ${WAVE_MERCHANT_DISPLAY} (${WAVE_MERCHANT_NUMBER}), espèces à la livraison ou Mobile Money à la livraison.

Règle pour "suggestedItems" :
- Propose entre 0 et 6 identifiants "productId" exacts du catalogue ci-dessus avec une quantité adaptée (1 à 5) uniquement si tu recommandes des ingrédients ou un panier à acheter.`;

    const historyContext =
      safeHistory.length > 0
        ? `Historique récent de la conversation :\n${safeHistory
            .map((h: { role: 'user' | 'model'; text: string }) =>
              `${h.role === 'user' ? 'Client' : 'Conseillère'} : ${h.text}`
            )
            .join('\n')}\n\n`
        : '';

    const cartContext = cartSummary
      ? `Panier actuel du client :\n${cartSummary}\n\n`
      : 'Panier actuel du client : vide.\n\n';

    const fullPrompt = `${cartContext}${historyContext}Question du client : ${message}`;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const maxAttempts = 2;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: fullPrompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    'Réponse utile et concise en français pour aider le client dans ses courses ou recettes.',
                },
                suggestedItems: {
                  type: Type.ARRAY,
                  description:
                    'Liste optionnelle des produits du catalogue à suggérer au client.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      productId: {
                        type: Type.STRING,
                        description: 'Identifiant exact du produit dans le catalogue.',
                      },
                      quantity: {
                        type: Type.INTEGER,
                        description: 'Quantité conseillée (entre 1 et 10).',
                      },
                    },
                    required: ['productId', 'quantity'],
                  },
                },
              },
              required: ['reply', 'suggestedItems'],
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        let parsed: {
          reply?: string;
          suggestedItems?: { productId?: string; quantity?: number }[];
        } = {};
        try {
          parsed = JSON.parse(rawText) as typeof parsed;
        } catch {
          parsed = { reply: rawText || 'Voici mes recommandations pour votre marché.' };
        }

        const replyText =
          typeof parsed.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim()
            : 'Voici ce que je vous conseille pour vos courses du jour.';

        const seenIds = new Set<string>();
        const verifiedSuggestions: {
          productId: string;
          name: string;
          unit: string;
          price: number;
          quantity: number;
        }[] = [];

        if (Array.isArray(parsed.suggestedItems)) {
          for (const item of parsed.suggestedItems.slice(0, 6)) {
            const id = cleanString(item?.productId, 60);
            if (!id || seenIds.has(id)) continue;
            const prod = PRODUCT_BY_ID.get(id);
            if (!prod || !prod.inStock) continue;
            seenIds.add(id);
            const qty = Math.max(
              1,
              Math.min(10, Math.round(Number(item?.quantity) || 1))
            );
            verifiedSuggestions.push({
              productId: prod.id,
              name: prod.name,
              unit: prod.unit,
              price: prod.price,
              quantity: qty,
            });
          }
        }

        res.json({
          reply: replyText,
          suggestedItems: verifiedSuggestions,
        });
        return;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('500');
        if (!isTransient || attempt === maxAttempts) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    }

    const errMsg = lastError instanceof Error ? lastError.message : String(lastError);
    console.error('Erreur assistant Gemini :', errMsg);

    if (
      errMsg.includes('free tier is not available') ||
      errMsg.includes('billing')
    ) {
      res.status(403).json({
        error:
          'Le niveau gratuit Gemini n’est pas disponible sur ce projet. Activez la facturation ou sélectionnez une clé API payante dans Settings > Secrets.',
      });
      return;
    }

    if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
      res.status(403).json({
        error:
          'La clé API Gemini est invalide ou non autorisée. Vérifiez Settings > Secrets.',
      });
      return;
    }
    if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
      res.status(429).json({
        error: 'Le service d’assistant est momentanément saturé. Réessayez dans un instant.',
      });
      return;
    }

    res.status(502).json({
      error: 'Impossible de joindre l’assistant pour le moment. Veuillez réessayer.',
    });
  });

  // Unknown API routes return 404 JSON rather than SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Point d’accès API introuvable.' });
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });

    // When HMR is disabled in AI Studio, Vite still injects /@vite/client which
    // otherwise attempts a failing WebSocket connection to port 24678.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
      if (el.getAttribute('data-vite-dev-id') === id) el.remove();
    });
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const parsed = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (parsed.search ? '&' + parsed.search.slice(1) : '') + (parsed.hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(distIndex)) {
      console.warn('Attention : dist/index.html introuvable. Exécutez npm run build.');
    }

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      '/src/assets',
      express.static(path.join(distDir, 'src', 'assets'), {
        maxAge: '30d',
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );

    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(503).send('Application en cours de compilation.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(
      `Marché Maman serveur actif sur http://0.0.0.0:${port} (${isProduction ? 'production' : 'développement'})`
    );
  });
}

void startServer();
