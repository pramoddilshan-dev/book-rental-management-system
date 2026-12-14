const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Shared HTTP wrapper attaching JWT bearer token when present and parsing JSON responses.
 * @param {string} endpoint - Path starting with '/' (e.g., '/books', '/auth/login')
 * @param {Object} options - Fetch options (method, body, headers)
 */
export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data;
}

/**
 * Builds the direct GridFS cover image URL for a given book ID.
 * @param {string} bookId
 * @returns {string}
 */
export function getBookCoverUrl(bookId) {
  return `${API_BASE_URL}/books/${bookId}/cover`;
}