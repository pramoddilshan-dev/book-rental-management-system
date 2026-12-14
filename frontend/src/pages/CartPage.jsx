import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';

/**
 * Displays rental cart items (works for both guests and logged-in users)
 * and executes mock checkout when authenticated.
 */
export default function CartPage() {
  const {
    isAuthenticated,
    cartItems,
    cartTotal,
    updateCartQuantity,
    removeFromCart,
    fetchServerCart,
  } = useApp();

  const navigate = useNavigate();
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const handleCheckout = async () => {
    if (!isAuthenticated) {
      navigate('/auth?redirect=/cart');
      return;
    }

    setCheckingOut(true);
    setError('');
    try {
      const payload = {
        items: cartItems.map((item) => ({
          bookId: item.bookId,
          format: item.format,
          quantity: item.quantity,
        })),
      };

      const res = await apiRequest('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setConfirmedOrder(res.order);
      await fetchServerCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div>
      <h2>Rental Cart</h2>

      {confirmedOrder && (
        <div style={{ border: '1px solid green', padding: '14px', borderRadius: '6px', marginBottom: '16px' }}>
          <h3>Rental Confirmed — Order ID: {confirmedOrder.orderCode}</h3>
          <p>
            <strong>Rental Date:</strong>{' '}
            {new Date(confirmedOrder.orderDate).toLocaleDateString()} |{' '}
            <strong>Due Date:</strong>{' '}
            {new Date(confirmedOrder.dueDate).toLocaleDateString()}
          </p>
          <p>
            <strong>Total Rental Fee:</strong> LKR {Number(confirmedOrder.totalRentalFee).toFixed(2)}
          </p>
          <Link to="/orders">View Order History</Link>
        </div>
      )}

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {cartItems.length === 0 ? (
        <p>
          Your rental cart is empty. <Link to="/">Browse books</Link>
        </p>
      ) : (
        <>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px' }}>
            <thead>
              <tr>
                <th style={{ border: '1px solid #d1d5db', padding: '8px', textAlign: 'left' }}>Book</th>
                <th style={{ border: '1px solid #d1d5db', padding: '8px', textAlign: 'left' }}>Format</th>
                <th style={{ border: '1px solid #d1d5db', padding: '8px', textAlign: 'left' }}>Fee</th>
                <th style={{ border: '1px solid #d1d5db', padding: '8px', textAlign: 'left' }}>Quantity</th>
                <th style={{ border: '1px solid #d1d5db', padding: '8px', textAlign: 'left' }}>Subtotal</th>
                <th style={{ border: '1px solid #d1d5db', padding: '8px', textAlign: 'left' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {cartItems.map((item) => (
                <tr key={`${item.bookId}-${item.format}`}>
                  <td style={{ border: '1px solid #d1d5db', padding: '8px' }}>{item.title}</td>
                  <td style={{ border: '1px solid #d1d5db', padding: '8px' }}>{item.format}</td>
                  <td style={{ border: '1px solid #d1d5db', padding: '8px' }}>LKR {item.unitFee}</td>
                  <td style={{ border: '1px solid #d1d5db', padding: '8px' }}>
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        updateCartQuantity(item.bookId, item.format, Number(e.target.value))
                      }
                      style={{ width: '60px', padding: '4px' }}
                    />
                  </td>
                  <td style={{ border: '1px solid #d1d5db', padding: '8px' }}>LKR {item.subtotal}</td>
                  <td style={{ border: '1px solid #d1d5db', padding: '8px' }}>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.bookId, item.format)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3>Estimated Total: LKR {Number(cartTotal).toFixed(2)}</h3>
            <button type="button" disabled={checkingOut} onClick={handleCheckout}>
              {checkingOut
                ? 'Processing Checkout...'
                : isAuthenticated
                  ? 'Complete Mock Checkout'
                  : 'Login to Checkout'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}