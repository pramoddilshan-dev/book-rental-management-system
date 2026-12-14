import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, getBookCoverUrl } from '../api/client';
import { useApp } from '../context/AppContext';

const CATEGORIES = ['All', 'Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const FORMATS = ['All', 'Hardcover', 'Paperback', 'E-Book'];

/**
 * Displays the searchable, filterable, and paginated book catalog.
 */
export default function CatalogPage() {
  const { addItemToCart } = useApp();

  const [books, setBooks] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [format, setFormat] = useState('All');
  const [availability, setAvailability] = useState('all');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
          availability,
        });
        if (search.trim()) params.set('search', search.trim());
        if (category !== 'All') params.set('category', category);
        if (format !== 'All') params.set('format', format);

        const data = await apiRequest(`/books?${params.toString()}`);
        setBooks(data.books || []);
        setPagination(
          data.pagination || { currentPage: page, totalPages: 1, totalItems: 0 }
        );
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchBooks();
  }, [search, category, format, availability, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  const handleQuickAdd = async (book) => {
    try {
      await addItemToCart(book, book.format, 1);
      setFeedback(`Added "${book.title}" (${book.format}) to rental cart.`);
      setTimeout(() => setFeedback(''), 2500);
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <div>
      <h2 className="page-title">Book Catalog</h2>

      <section className="filter-panel">
        <form onSubmit={handleSearchSubmit} className="search-row">
          <input
            type="text"
            className="search-input"
            placeholder="Search by title, author, or description..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit">Search</button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setSearchInput('');
              setSearch('');
              setCategory('All');
              setFormat('All');
              setAvailability('all');
              setPage(1);
            }}
          >
            Reset
          </button>
        </form>

        <div className="filters-row">
          <label className="filter-label">
            Category:
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="filter-label">
            Format:
            <select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setPage(1);
              }}
            >
              {FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
          </label>

          <label className="filter-label">
            Availability:
            <select
              value={availability}
              onChange={(e) => {
                setAvailability(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Books</option>
              <option value="available">Available Only</option>
            </select>
          </label>
        </div>
      </section>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p>Loading books...</p>}
      {!loading && books.length === 0 && <p>No books match the selected criteria.</p>}

      <div className="book-grid">
        {books.map((book) => (
          <article key={book._id} className="book-card">
            <div>
              <img
                src={getBookCoverUrl(book._id)}
                alt={book.title}
                className="book-cover"
              />
              <h3 className="book-title">
                <Link to={`/books/${book._id}`}>{book.title}</Link>
              </h3>
              <p className="book-meta">{book.author}</p>
              <p className="book-meta">
                <span className="badge">{book.category}</span>{' '}
                <span className="badge">{book.format}</span>
              </p>
              <p className="book-meta">
                Copies: <strong>{book.availableCopies}</strong> · Fee:{' '}
                <strong>LKR {book.rentalFee ?? 250}</strong>
              </p>
              <p className="book-desc">{book.description.slice(0, 95)}...</p>
            </div>

            <div className="card-actions">
              <Link to={`/books/${book._id}`}>Details</Link>
              <button
                type="button"
                disabled={book.availableCopies < 1}
                onClick={() => handleQuickAdd(book)}
              >
                {book.availableCopies < 1 ? 'Out of Stock' : 'Add to Cart'}
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className="pagination-bar">
        <button
          type="button"
          className="btn-secondary"
          disabled={pagination.currentPage <= 1}
          onClick={() => setPage((p) => Math.max(p - 1, 1))}
        >
          Previous
        </button>
        <span className="book-meta" style={{ margin: 0 }}>
          Page {pagination.currentPage} of {pagination.totalPages} ({pagination.totalItems} books)
        </span>
        <button
          type="button"
          className="btn-secondary"
          disabled={pagination.currentPage >= pagination.totalPages}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}