const { query } = require('../config/db');
const { success, error, paginated } = require('../utils/apiResponse');

// GET /api/products
const getProducts = async (req, res) => {
  try {
    const { categorie, search, min_price, max_price, sort = 'popular', page = 1, limit = 12 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = ['p.disponible = true'];

    if (categorie) { params.push(categorie); conditions.push(`p.categorie = $${params.length}`); }
    if (search)    { params.push(`%${search}%`); conditions.push(`p.nom ILIKE $${params.length}`); }
    if (min_price) { params.push(min_price); conditions.push(`p.prix >= $${params.length}`); }
    if (max_price) { params.push(max_price); conditions.push(`p.prix <= $${params.length}`); }

    const sortMap = {
      popular:    'p.nb_commandes DESC',
      'price-asc':  'p.prix ASC',
      'price-desc': 'p.prix DESC',
      rating:     'p.note_moyenne DESC',
      new:        'p.created_at DESC',
    };
    const orderBy = sortMap[sort] || 'p.nb_commandes DESC';

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    params.push(limit, offset);

    const dataQuery = `
      SELECT p.*, c.nom AS categorie_nom,
             COALESCE(p.note_moyenne, 0) AS note_moyenne
      FROM produits p
      LEFT JOIN categories c ON p.categorie_id = c.id
      ${where}
      ORDER BY ${orderBy}
      LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const countQuery = `SELECT COUNT(*) FROM produits p ${where}`;

    const [data, count] = await Promise.all([
      query(dataQuery, params),
      query(countQuery, params.slice(0, -2)),
    ]);

    return paginated(res, data.rows, parseInt(count.rows[0].count), page, limit);
  } catch (err) {
    return error(res, 'Erreur récupération produits');
  }
};

// GET /api/products/:id
const getProductById = async (req, res) => {
  try {
    const result = await query(
      `SELECT p.*, c.nom AS categorie_nom
       FROM produits p
       LEFT JOIN categories c ON p.categorie_id = c.id
       WHERE p.id = $1 AND p.disponible = true`,
      [req.params.id]
    );
    if (!result.rows[0]) return error(res, 'Produit introuvable', 404);
    return success(res, result.rows[0]);
  } catch (err) {
    return error(res);
  }
};

// POST /api/products  [admin]
const createProduct = async (req, res) => {
  try {
    const { nom, description, prix, prix_original, categorie_id, stock, image_url, badges, temps_livraison } = req.body;
    const { v4: uuidv4 } = require('uuid');
    const result = await query(
      `INSERT INTO produits (id, nom, description, prix, prix_original, categorie_id, stock, image_url, badges, temps_livraison)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [uuidv4(), nom, description, prix, prix_original, categorie_id, stock, image_url, badges, temps_livraison]
    );
    return success(res, result.rows[0], 'Produit créé', 201);
  } catch (err) {
    return error(res, 'Erreur création produit');
  }
};

// PUT /api/products/:id  [admin]
const updateProduct = async (req, res) => {
  try {
    const { nom, description, prix, prix_original, stock, image_url, disponible } = req.body;
    const result = await query(
      `UPDATE produits SET nom=$1, description=$2, prix=$3, prix_original=$4,
       stock=$5, image_url=$6, disponible=$7, updated_at=NOW()
       WHERE id=$8 RETURNING *`,
      [nom, description, prix, prix_original, stock, image_url, disponible, req.params.id]
    );
    if (!result.rows[0]) return error(res, 'Produit introuvable', 404);
    return success(res, result.rows[0], 'Produit mis à jour');
  } catch (err) {
    return error(res);
  }
};

// DELETE /api/products/:id  [admin]
const deleteProduct = async (req, res) => {
  try {
    await query('UPDATE produits SET disponible=false WHERE id=$1', [req.params.id]);
    return success(res, {}, 'Produit désactivé');
  } catch (err) {
    return error(res);
  }
};

module.exports = { getProducts, getProductById, createProduct, updateProduct, deleteProduct };
