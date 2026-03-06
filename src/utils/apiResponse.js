const success = (res, data = {}, message = 'Succes', statusCode = 200) =>
  res.status(statusCode).json({ success: true, message, data });

const error = (res, message = 'Erreur serveur', statusCode = 500, errors = null) => {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
};

const paginated = (res, data, total, page, limit) =>
  res.json({
    success: true, data,
    pagination: {
      total, page: parseInt(page), limit: parseInt(limit),
      totalPages: Math.ceil(total / limit),
    },
  });

module.exports = { success, error, paginated };
