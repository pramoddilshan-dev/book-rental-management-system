import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest, getBookCoverUrl } from '../api/client';
import { useApp } from '../context/AppContext';

const ALL_FORMATS = ['Hardcover', 'Paperback', 'E-Book'];

/**
 * Displays full details for a single book, format selection, and add-to-cart action.
 */
export default function BookDetailPage() {
  const { id } = useParams();
  const { addItemToCart } = useApp();

  const [book, setBook] = useState(null);
  const [selectedFormat, setSelectedFormat] = useState('Paperback');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const loadBook = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await apiRequest(`/books/${id}`);
        setBook(data.book);
        if (data.book?.format) {
          setSelectedFormat(data.book.format);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadBook();
  }, [id]);

  const handleAdd = async () => {
    if (!book) return;
    setMessage('');
    setError('');
    try {
      await addItemToCart(book, selectedFormat, Number(quantity));
      setMessage(`Added ${quantity} x "${book.title}" (${selectedFormat}) to cart.`);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <p>Loading book details...</p>;
  if (error && !book) return <p style={{ color: 'red' }}>{error}</p>;
  if (!book) return <p>Book not found.</p>;

  return (
    <div>
      <Link to="/">← Back to Catalog</Link>
      <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', marginTop: '16px' }}>
        <img
          src={getBookCoverUrl(book._id)}
          alt={book.title}
          style={{ width: '240px', height: '320px', objectFit: 'cover', border: '1px solid #d1d5db' }}
        />
        <div style={{ maxWidth: '520px' }}>
          <h2>{book.title}</h2>
          <p><strong>Author:</strong> {book.author}</p>
          <p><strong>Category:</strong> {book.category}</p>
          <p><strong>Default Format:</strong> {book.format}</p>
          <p><strong>Available Copies:</strong> {book.availableCopies}</p>
          <p><strong>Rental Fee:</strong> LKR {book.rentalFee ?? 250} per copy</p>
          <p><strong>Description:</strong> {book.description}</p>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap' }}>
            <label>
              Format:{' '}
              <select
                value={selectedFormat}
                onChange={(e) => setSelectedFormat(e.target.value)}
              >
                {ALL_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Quantity:{' '}
              <input
                type="number"
                min={1}
                max={Math.max(book.availableCopies, 1)}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                style={{ width: '65px', padding: '4px' }}
              />
            </label>

            <button
              type="button"
              disabled={book.availableCopies < 1}
              onClick={handleAdd}
            >
              {book.availableCopies < 1 ? 'Out of Stock' : 'Add to Cart'}
            </button>
          </div>

          {message && <p style={{ color: 'green', marginTop: '10px' }}>{message}</p>}
          {error && <p style={{ color: 'red', marginTop: '10px' }}>{error}</p>}
        </div>
      </div>
    </div>
  );
}