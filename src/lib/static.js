// The site can be served from a base path (VITE_BASE in vite.config.js), so
// files in public/ are addressed through it.
export const asset = path => `${import.meta.env.BASE_URL}${path}`
