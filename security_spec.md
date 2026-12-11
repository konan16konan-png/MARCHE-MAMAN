# Spécification de Sécurité Firestore — Marché Maman

## 1. Invariants de Données
1. **Isolation des données personnelles (PII)** : Le profil de livraison (`users/{userId}/private/profile`) et les commandes (`orders/{orderId}`) contiennent des numéros de téléphone et adresses. Aucun utilisateur autre que le propriétaire authentifié (`request.auth.uid`) ne peut lire, lister, créer ou modifier ces documents.
2. **Intégrité d'identité** : Tout document dans `marketLists` ou `orders` doit avoir `userId == request.auth.uid` à la création et `userId` immuable lors des mises à jour.
3. **Verrouillage d'état initial et terminal** : Une commande créée par un client doit démarrer strictement au statut `'confirmed'`. Une commande dans un état terminal (`'delivered'` ou `'cancelled'`) ne peut plus jamais être modifiée.
4. **Intégrité temporelle & bornes volumétriques** : Tous les champs `createdAt` et `updatedAt` doivent valoir `request.time`. Tous les identifiants de document respectent `^[a-zA-Z0-9_\-]+$` et `<= 128` caractères. Les listes d'articles sont bornées (`<= 40` pour `marketLists`, `<= 50` pour `orders`).

## 2. Les 12 Charges Offensives (« Dirty Dozen »)
1. **Lecture anonyme de commandes** : Un utilisateur non authentifié tente `get` ou `list` sur `/orders`. Attendu : `PERMISSION_DENIED`.
2. **Usurpation d'identité à la création** : Un utilisateur A tente de créer `/orders/ord_1` avec `userId: "user_B"`. Attendu : `PERMISSION_DENIED`.
3. **Fuite PII inter-utilisateurs** : L'utilisateur A tente de lire `/users/user_B/private/profile` ou `/orders/ord_B`. Attendu : `PERMISSION_DENIED`.
4. **Requête globale sans filtre propriétaire** : L'utilisateur A exécute `list` sur `/orders` sans clause `where('userId', '==', uid)`. Attendu : `PERMISSION_DENIED`.
5. **Injection de champ fantôme (« Shadow Update »)** : L'utilisateur A crée ou met à jour une liste avec un champ inconnu `isDiscounted: true`. Attendu : `PERMISSION_DENIED`.
6. **Contournement de statut initial** : L'utilisateur A crée une commande directement avec `status: "delivered"`. Attendu : `PERMISSION_DENIED`.
7. **Modification d'état terminal** : L'utilisateur A tente de modifier une commande déjà `'delivered'` ou `'cancelled'`. Attendu : `PERMISSION_DENIED`.
8. **Mutation du propriétaire ou de `createdAt`** : L'utilisateur A tente de changer `userId` ou `createdAt` sur une liste existante. Attendu : `PERMISSION_DENIED`.
9. **Falsification d'horodatage client** : L'utilisateur A crée une commande avec `createdAt` fixé dans le passé au lieu de `request.time`. Attendu : `PERMISSION_DENIED`.
10. **Empoisonnement d'identifiant (ID Poisoning)** : Création d'un document avec un ID contenant des caractères invalides (`../admin` ou > 128 caractères). Attendu : `PERMISSION_DENIED`.
11. **Déni de portefeuille par tableau illimité** : Création d'une liste avec 60 articles (> 40) ou chaîne `notes` de 5 000 caractères. Attendu : `PERMISSION_DENIED`.
12. **Suppression de commande** : Tentative de `delete` sur `/orders/{orderId}` pour effacer l'historique ou altérer la traçabilité. Attendu : `PERMISSION_DENIED`.
