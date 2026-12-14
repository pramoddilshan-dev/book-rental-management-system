import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

const GUEST_CART_KEY = 'guest_rental_cart_v1';
const AppContext = createContext(null);

/**
 * Reads guest cart items from localStorage for unauthenticated visitors.
 */
function loadGuestCartFromStorage() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Provides authentication state and unified cart actions (guest localStorage cart
 * when logged out, and MongoDB-persisted cart when logged in).
 */
export function AppProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [guestItems, setGuestItems] = useState(loadGuestCartFromStorage);
  const [serverCart, setServerCart] = useState({
    items: [],
    totalItems: 0,
    estimatedTotal: 0,
  });
  const [cartLoading, setCartLoading] = useState(false);

  // Persist guest cart locally whenever it changes
  useEffect(() => {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestItems));
  }, [guestItems]);

  const fetchServerCart = useCallback(async () => {
    if (!token) return;
    setCartLoading(true);
    try {
      const data = await apiRequest('/cart');
      setServerCart({
        items: data.items || [],
        totalItems: data.totalItems || 0,
        estimatedTotal: data.estimatedTotal || 0,
      });
    } catch (err) {
      console.error('Failed to fetch cart:', err.message);
    } finally {
      setCartLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchServerCart();
    } else {
      setServerCart({ items: [], totalItems: 0, estimatedTotal: 0 });
    }
  }, [token, fetchServerCart]);

  /**
   * Authenticates user, stores JWT token, and merges any local guest cart items
   * into the user's server-side MongoDB cart.
   */
  const handleAuthSuccess = async (authPayload) => {
    localStorage.setItem('token', authPayload.token);
    localStorage.setItem('user', JSON.stringify(authPayload.user));
    setToken(authPayload.token);
    setUser(authPayload.user);

    const pendingGuest = loadGuestCartFromStorage();
    if (pendingGuest.length > 0) {
      try {
        const synced = await apiRequest('/cart/sync', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authPayload.token}` },
          body: JSON.stringify({ items: pendingGuest }),
        });
        setServerCart({
          items: synced.items || [],
          totalItems: synced.totalItems || 0,
          estimatedTotal: synced.estimatedTotal || 0,
        });
        localStorage.removeItem(GUEST_CART_KEY);
        setGuestItems([]);
      } catch (err) {
        console.error('Guest cart sync failed:', err.message);
      }
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
  };

  /**
   * Adds a book with chosen format and quantity to either server cart or guest cart.
   */
  const addItemToCart = async (book, selectedFormat, quantity = 1) => {
    const formatToUse = selectedFormat || book.format;

    if (token) {
      const updated = await apiRequest('/cart/items', {
        method: 'POST',
        body: JSON.stringify({
          bookId: book._id,
          format: formatToUse,
          quantity,
        }),
      });
      setServerCart({
        items: updated.items || [],
        totalItems: updated.totalItems || 0,
        estimatedTotal: updated.estimatedTotal || 0,
      });
      return;
    }

    // Guest cart path (stored in localStorage until login)
    setGuestItems((prev) => {
      const idx = prev.findIndex(
        (item) => item.bookId === book._id && item.format === formatToUse
      );
      if (idx > -1) {
        const copy = [...prev];
        const nextQty = Math.min(copy[idx].quantity + quantity, book.availableCopies);
        copy[idx] = { ...copy[idx], quantity: nextQty };
        return copy;
      }
      return [
        ...prev,
        {
          bookId: book._id,
          title: book.title,
          author: book.author,
          format: formatToUse,
          quantity: Math.min(quantity, book.availableCopies),
          unitFee: book.rentalFee ?? 250,
          availableCopies: book.availableCopies,
        },
      ];
    });
  };

  const updateCartQuantity = async (bookId, format, quantity) => {
    if (token) {
      const updated = await apiRequest('/cart/items', {
        method: 'PATCH',
        body: JSON.stringify({ bookId, format, quantity }),
      });
      setServerCart({
        items: updated.items || [],
        totalItems: updated.totalItems || 0,
        estimatedTotal: updated.estimatedTotal || 0,
      });
      return;
    }

    setGuestItems((prev) =>
      quantity <= 0
        ? prev.filter((item) => !(item.bookId === bookId && item.format === format))
        : prev.map((item) =>
            item.bookId === bookId && item.format === format
              ? { ...item, quantity: Math.min(quantity, item.availableCopies || quantity) }
              : item
          )
    );
  };

  const removeFromCart = async (bookId, format) => {
    if (token) {
      const query = format ? `?format=${encodeURIComponent(format)}` : '';
      const updated = await apiRequest(`/cart/items/${bookId}${query}`, {
        method: 'DELETE',
      });
      setServerCart({
        items: updated.items || [],
        totalItems: updated.totalItems || 0,
        estimatedTotal: updated.estimatedTotal || 0,
      });
      return;
    }

    setGuestItems((prev) =>
      prev.filter((item) => !(item.bookId === bookId && item.format === format))
    );
  };

  // Normalize cart items for consistent UI rendering across guest and logged-in states
  const normalizedCartItems = token
    ? serverCart.items.map((item) => ({
        bookId: item.book._id,
        title: item.book.title,
        author: item.book.author,
        format: item.format,
        quantity: item.quantity,
        unitFee: item.unitFee,
        subtotal: item.subtotal,
        availableCopies: item.book.availableCopies,
      }))
    : guestItems.map((item) => ({
        ...item,
        subtotal: (item.unitFee || 250) * item.quantity,
      }));

  const cartCount = token
    ? serverCart.totalItems
    : guestItems.reduce((sum, item) => sum + item.quantity, 0);

  const cartTotal = token
    ? serverCart.estimatedTotal
    : normalizedCartItems.reduce((sum, item) => sum + item.subtotal, 0);

  return (
    <AppContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token),
        cartItems: normalizedCartItems,
        cartCount,
        cartTotal,
        cartLoading,
        handleAuthSuccess,
        logout,
        addItemToCart,
        updateCartQuantity,
        removeFromCart,
        fetchServerCart,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}