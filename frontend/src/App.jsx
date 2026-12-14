import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import CatalogPage from './pages/CatalogPage';
import BookDetailPage from './pages/BookDetailPage';
import CartPage from './pages/CartPage';
import AuthPage from './pages/AuthPage';
import OrdersPage from './pages/OrdersPage';

function Navbar() {
  const { user, isAuthenticated, cartCount, logout } = useApp();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <nav className="nav-links">
          <Link to="/" className="brand-link">
            Book Rental System
          </Link>
          <Link to="/">Catalog</Link>
          <Link to="/cart">Cart ({cartCount})</Link>
          {isAuthenticated && <Link to="/orders">My Orders</Link>}
        </nav>

        <div className="nav-user">
          {isAuthenticated ? (
            <>
              <span>Signed in as {user?.name}</span>
              <button type="button" className="btn-secondary" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <Link to="/auth">Login / Register</Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Navbar />
        <main className="container">
          <Routes>
            <Route path="/" element={<CatalogPage />} />
            <Route path="/books/:id" element={<BookDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/orders" element={<OrdersPage />} />
          </Routes>
        </main>
      </BrowserRouter>
    </AppProvider>
  );
}