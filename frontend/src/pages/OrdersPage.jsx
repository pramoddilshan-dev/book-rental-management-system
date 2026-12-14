import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';

/**
 * Displays confirmed rental orders for the logged-in user.
 */
export default function OrdersPage() {
  const { isAuthenticated } = useApp();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;

    const loadOrders = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await apiRequest('/orders');
        setOrders(data.orders || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadOrders();
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <p>
        Please <Link to="/auth?redirect=/orders">log in</Link> to view your rental orders.
      </p>
    );
  }

  return (
    <div>
      <h2>My Rental Orders</h2>
      {loading && <p>Loading orders...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {!loading && orders.length === 0 && <p>No rental orders found yet.</p>}

      {orders.map((order) => (
        <div
          key={order._id}
          style={{ border: '1px solid #d1d5db', padding: '12px', borderRadius: '6px', marginBottom: '12px' }}
        >
          <p style={{ margin: '0 0 6px 0' }}>
            <strong>Order ID:</strong> {order.orderCode} | <strong>Status:</strong> {order.status}
          </p>
          <p style={{ margin: '0 0 6px 0' }}>
            <strong>Rental Date:</strong> {new Date(order.orderDate).toLocaleDateString()} |{' '}
            <strong>Due Date:</strong> {new Date(order.dueDate).toLocaleDateString()}
          </p>
          <ul style={{ margin: '6px 0' }}>
            {order.items.map((item, idx) => (
              <li key={idx}>
                {item.title} — {item.format} × {item.quantity} (LKR {item.feePerBook * item.quantity})
              </li>
            ))}
          </ul>
          <p style={{ margin: 0 }}>
            <strong>Total Rental Fee:</strong> LKR {Number(order.totalRentalFee).toFixed(2)}
          </p>
        </div>
      ))}
    </div>
  );
}