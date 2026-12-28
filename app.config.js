/** La web se publica en una subcarpeta (usuario.github.io/Repositorio); la app no la necesita. */
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, ...(process.env.WEB_BASE_URL ? { baseUrl: process.env.WEB_BASE_URL } : {}) },
});
