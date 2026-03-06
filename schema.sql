-- ════════════════════════════════════════
-- FreshDrop — Schéma PostgreSQL complet
-- ════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Utilisateurs ──────────────────────────
CREATE TABLE users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom             VARCHAR(100) NOT NULL,
  prenom          VARCHAR(100) NOT NULL,
  email           VARCHAR(255) UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  telephone       VARCHAR(20),
  role            VARCHAR(20) DEFAULT 'client' CHECK (role IN ('client','livreur','admin')),
  adresse         JSONB,
  refresh_token   TEXT,
  last_login      TIMESTAMP,
  created_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_users_email ON users(email);

-- ── Catégories ────────────────────────────
CREATE TABLE categories (
  id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom     VARCHAR(100) NOT NULL,
  emoji   VARCHAR(10),
  slug    VARCHAR(100) UNIQUE NOT NULL
);

-- ── Produits ──────────────────────────────
CREATE TABLE produits (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom             VARCHAR(200) NOT NULL,
  description     TEXT,
  prix            INTEGER NOT NULL,   -- en FCFA (entier)
  prix_original   INTEGER,
  categorie_id    UUID REFERENCES categories(id),
  categorie       VARCHAR(50),
  stock           INTEGER DEFAULT 0,
  image_url       TEXT,
  badges          TEXT[],
  temps_livraison VARCHAR(30),
  note_moyenne    DECIMAL(3,2) DEFAULT 0,
  nb_avis         INTEGER DEFAULT 0,
  nb_commandes    INTEGER DEFAULT 0,
  disponible      BOOLEAN DEFAULT true,
  created_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_produits_categorie ON produits(categorie_id);
CREATE INDEX idx_produits_prix ON produits(prix);

-- ── Codes promo ───────────────────────────
CREATE TABLE codes_promo (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        VARCHAR(30) UNIQUE NOT NULL,
  remise_pct  INTEGER NOT NULL CHECK (remise_pct BETWEEN 1 AND 100),
  actif       BOOLEAN DEFAULT true,
  expiration  TIMESTAMP,
  nb_max      INTEGER,
  nb_utilise  INTEGER DEFAULT 0
);
INSERT INTO codes_promo (code, remise_pct, expiration) VALUES
  ('FRESH20',    20, NOW() + INTERVAL '30 days'),
  ('FRESHDROP',  15, NOW() + INTERVAL '60 days'),
  ('BIENVENUE',  10, NOW() + INTERVAL '90 days');

-- ── Commandes ─────────────────────────────
CREATE TABLE commandes (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reference                 VARCHAR(20) UNIQUE NOT NULL,
  user_id                   UUID REFERENCES users(id),
  livreur_id                UUID REFERENCES users(id),
  statut                    VARCHAR(30) DEFAULT 'en_attente'
                              CHECK (statut IN ('en_attente','confirme','en_preparation',
                                'pris_en_charge','en_livraison','livre','annule','echec_paiement')),
  sous_total                INTEGER NOT NULL,
  remise                    INTEGER DEFAULT 0,
  frais_livraison           INTEGER DEFAULT 0,
  frais_service             INTEGER DEFAULT 150,
  total                     INTEGER NOT NULL,
  adresse_livraison         JSONB NOT NULL,
  mode_livraison            VARCHAR(30) DEFAULT 'express',
  code_promo                VARCHAR(30),
  instructions              TEXT,
  eta_minutes               INTEGER,
  stripe_payment_intent_id  TEXT,
  mobile_money_ref          TEXT,
  paye_le                   TIMESTAMP,
  livre_le                  TIMESTAMP,
  created_at                TIMESTAMP DEFAULT NOW(),
  updated_at                TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_commandes_user    ON commandes(user_id);
CREATE INDEX idx_commandes_livreur ON commandes(livreur_id);
CREATE INDEX idx_commandes_statut  ON commandes(statut);

-- ── Lignes de commande ────────────────────
CREATE TABLE commande_items (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  commande_id   UUID REFERENCES commandes(id) ON DELETE CASCADE,
  produit_id    UUID REFERENCES produits(id),
  nom_produit   VARCHAR(200),
  quantite      INTEGER NOT NULL,
  prix_unitaire INTEGER NOT NULL
);

-- ── Tracking livreurs ─────────────────────
CREATE TABLE tracking_livreurs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  livreur_id  UUID UNIQUE REFERENCES users(id),
  latitude    DECIMAL(10,8),
  longitude   DECIMAL(11,8),
  updated_at  TIMESTAMP DEFAULT NOW()
);

-- ── Avis & notes ──────────────────────────
CREATE TABLE avis (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id),
  commande_id UUID REFERENCES commandes(id),
  livreur_id  UUID REFERENCES users(id),
  note        INTEGER CHECK (note BETWEEN 1 AND 5),
  commentaire TEXT,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- ── Données de démo ───────────────────────
INSERT INTO categories (nom, emoji, slug) VALUES
  ('Fruits & Légumes', '🥦', 'legumes'),
  ('Repas cuisinés',   '🍱', 'repas'),
  ('Charcuterie',      '🥩', 'charcuterie'),
  ('Produits laitiers','🧀', 'laitier'),
  ('Boulangerie',      '🥐', 'boulangerie');
