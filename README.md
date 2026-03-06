# 🥦 FreshDrop — Backend API REST

API Node.js/Express pour la plateforme de livraison FreshDrop.

## 🚀 Démarrage rapide

```bash
# 1. Installer les dépendances
npm install

# 2. Configurer l'environnement
cp .env.example .env
# Remplir les variables dans .env

# 3. Initialiser la base de données
psql -U postgres -d freshdrop -f schema.sql

# 4. Lancer le serveur (dev)
npm run dev
```

## 📡 Endpoints

### Auth
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/auth/register` | Inscription |
| POST | `/api/auth/login` | Connexion → JWT |
| POST | `/api/auth/refresh` | Renouveler le token |
| POST | `/api/auth/logout` | Déconnexion |
| GET  | `/api/auth/me` | Profil connecté 🔒 |

### Produits
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/products` | Liste + filtres + pagination |
| GET | `/api/products/:id` | Détail produit |
| POST | `/api/products` | Créer 🔒 admin |
| PUT | `/api/products/:id` | Modifier 🔒 admin |
| DELETE | `/api/products/:id` | Désactiver 🔒 admin |

### Commandes
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/orders` | Créer commande 🔒 |
| GET | `/api/orders` | Mes commandes 🔒 |
| GET | `/api/orders/:id` | Détail commande 🔒 |
| PATCH | `/api/orders/:id/status` | Changer statut 🔒 admin/livreur |
| DELETE | `/api/orders/:id` | Annuler 🔒 |

### Paiements
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/payments/intent` | Créer PaymentIntent Stripe 🔒 |
| POST | `/api/payments/webhook` | Webhook Stripe |
| POST | `/api/payments/mobile-money` | Paiement Mobile Money 🔒 |

### Livraison & Tracking
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/delivery/:orderId` | Statut + position livreur 🔒 |
| POST | `/api/delivery/update-position` | MAJ position 🔒 livreur |
| PATCH | `/api/delivery/:orderId/assign` | Assigner livreur 🔒 admin |

## ⚡ WebSocket (Socket.io)

Authentification : `{ auth: { token: "<JWT>" } }`

| Événement (client → serveur) | Description |
|------------------------------|-------------|
| `track_order` (orderId) | Rejoindre la room d'une commande |
| `position_update` ({lat,lng,orderId}) | Livreur envoie sa position |

| Événement (serveur → client) | Description |
|------------------------------|-------------|
| `livreur_position` | Nouvelle position du livreur |
| `order_status` | Changement de statut de commande |
| `new_order` | Nouvelle commande (admins) |

## 🗂 Structure du projet

```
src/
├── config/         # DB, Redis
├── controllers/    # Logique métier
├── middlewares/    # Auth JWT, validation, erreurs
├── routes/         # Définition des routes
├── services/       # WebSocket (Socket.io)
└── utils/          # Logger, réponses API
schema.sql          # Schéma PostgreSQL complet
tests/              # Tests Jest/Supertest
```

## 🛡 Sécurité
- Helmet (headers HTTP)
- CORS configuré
- Rate limiting (100 req/15min)
- Hash bcrypt (12 rounds)
- JWT Access (7j) + Refresh (30j)
- Validation express-validator
- Transactions SQL atomiques
