const express = require('express');
const router = express.Router();
const db = require('../db/database');
const crypto = require("crypto");

const dbRun = (query, params = []) => new Promise((resolve, reject) => {
  db.run(query, params, function (err) {
    if (err) return reject(err);
    resolve({ lastID: this.lastID });
  });
});

const dbGet = (query, params = []) => new Promise((resolve, reject) => {
  db.get(query, params, (err, row) => {
    if (err) return reject(err);
    resolve(row);
  });
});

const dbAll = (query, params = []) => new Promise((resolve, reject) => {
  db.all(query, params, (err, rows) => {
    if (err) return reject(err);
    resolve(rows);
  });
});


module.exports = function (io) {

  router.get('/', (_, res) => {
    const query = `
      SELECT
      o.id AS order_id,
      o.created_at,
      o.status AS order_status,
      o.payment_status,
      mi.name AS item_name,
      isz.size AS item_size,
      oi.quantity,
      oi.kitchen_status,
      u.name AS customer_name
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN menu_items mi ON oi.item_id = mi.id
      LEFT JOIN item_sizes isz ON oi.size_id = isz.id
      LEFT JOIN users u ON o.user_id = u.id
      WHERE o.status IN ('confirmed', 'preparing', 'ready', 'served') 
      ORDER BY o.created_at DESC, o.id, oi.id;
    `;
    db.all(query, (err, rows) => {
      if (err) {
          console.error('Database error:', err.message);
          return res.status(500).json({ error:`${err.message}`, message: 'Internal server error', status: 'error', statusCode: 500 });
      }
      const ordersMap = {};

      rows.forEach(row => {
        if (!ordersMap[row.order_id]) {
          ordersMap[row.order_id] = {
              order_id: row.order_id,
              customer_name: row.customer_name,
              created_at: row.created_at,
              order_status: row.order_status,
              payment_status: row.payment_status,
              items: []
          };
        }

        ordersMap[row.order_id].items.push({
          item_name: row.item_name,
          item_size: row.item_size,
          quantity: row.quantity,
          kitchen_status: row.kitchen_status
        });
      });

      // const result = Object.values(ordersMap);
      const result = Object.values(ordersMap).sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at)
      );
      res.json({ data: result, message: 'Data fetched successfully', status: 'success', statusCode: 200 });

    });
    
  });

  router.get('/customer-orders', async (req, res) => {
    const customerToken = req.headers['x-customer-token'];
    if (typeof customerToken !== 'string' || !customerToken || customerToken.length > 200) {
      return res.status(400).json({
        message: 'Customer token is required',
        status: 'error',
        statusCode: 400
      });
    }

    try {
      const tokenHash = crypto.createHash('sha256').update(customerToken).digest('hex');
      const customerSession = await dbGet(
        `SELECT id FROM customer_sessions
         WHERE customer_token = ? AND status = 'active'`,
        [tokenHash]
      );

      if (!customerSession) {
        return res.json({
          data: [],
          message: 'No orders found',
          status: 'success',
          statusCode: 200
        });
      }

      const rows = await dbAll(
        `SELECT
           u.id AS userId,
           u.name,
           json_group_array(
             json_object(
               'order_id', o.id,
               'order_status', o.status,
               'items', json(COALESCE((
                 SELECT json_group_array(
                   json_object(
                     'id', oi.item_id,
                     'item_name', COALESCE(oi.product_name, mi.name),
                     'item_size', s.size,
                     'quantity', oi.quantity,
                     'item_price', COALESCE(oi.unit_price, mi.price)
                   )
                 )
                 FROM order_items oi
                 LEFT JOIN menu_items mi ON mi.id = oi.item_id
                 LEFT JOIN item_sizes s ON s.id = oi.size_id
                 WHERE oi.order_id = o.id
               ), '[]'))
             )
           ) AS orders
         FROM users u
         INNER JOIN orders o ON o.user_id = u.id
         WHERE o.customer_session_id = ?
         GROUP BY u.id, u.name
         ORDER BY MAX(o.created_at) DESC`,
        [customerSession.id]
      );

      return res.json({
        data: rows.map((row) => ({ ...row, orders: JSON.parse(row.orders) })),
        message: 'Customer orders fetched successfully',
        status: 'success',
        statusCode: 200
      });
    } catch (err) {
      console.error('Customer order fetch error:', err.message);
      return res.status(500).json({
        message: 'Failed to fetch customer orders',
        status: 'error',
        statusCode: 500
      });
    }
  });

  router.get('/counter-dashboard', async (_, res) => {
    try {
      const rows = await dbAll(
        `SELECT
           u.id AS userId,
           u.name,
           u.mobile,
           json_group_array(
             json_object(
               'order_id', o.id,
               'order_status', o.status,
               'payment_status', o.payment_status,
               'created_at', o.created_at,
               'items', json(COALESCE((
                 SELECT json_group_array(
                   json_object(
                     'id', oi.item_id,
                     'item_name', COALESCE(oi.product_name, mi.name),
                     'item_size', s.size,
                     'quantity', oi.quantity,
                     'item_price', COALESCE(oi.unit_price, mi.price)
                   )
                 )
                 FROM order_items oi
                 LEFT JOIN menu_items mi ON mi.id = oi.item_id
                 LEFT JOIN item_sizes s ON s.id = oi.size_id
                 WHERE oi.order_id = o.id
               ), '[]'))
             )
           ) AS orders
         FROM users u
         INNER JOIN orders o ON o.user_id = u.id
         GROUP BY u.id, u.name, u.mobile
         ORDER BY MAX(o.created_at) DESC`
      );

      return res.json({
        data: rows.map((row) => ({ ...row, orders: JSON.parse(row.orders) })),
        message: 'Counter dashboard orders fetched successfully',
        status: 'success',
        statusCode: 200
      });
    } catch (err) {
      console.error('Counter dashboard fetch error:', err.message);
      return res.status(500).json({
        message: 'Failed to fetch counter dashboard orders',
        status: 'error',
        statusCode: 500
      });
    }
  });
  
  router.post('/', async (req, res) => {
    let { name, mobile, items } = req.body;
    const customerToken = req.headers['x-customer-token'];
    if (typeof customerToken !== 'string' || !customerToken || customerToken.length > 200) {
      return res.status(400).json({ message: 'Customer token is required', status: 'error', statusCode: 400 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error:'Invalid order data', message: 'Invalid order data', status: 'error', statusCode: 400 });
    }
  
    const tokenHash = crypto.createHash('sha256').update(customerToken).digest('hex');

    try {
      let customerSession = await dbGet(`SELECT id, user_id FROM customer_sessions WHERE customer_token = ?
         AND status = 'active'`,
        [tokenHash]
      );

      if (!customerSession) {
        const sessionResult = await dbRun(`INSERT INTO customer_sessions
           (customer_token, status) VALUES (?, 'active')`, [tokenHash]
        );
        customerSession = { id: sessionResult.lastID };
      }

      await dbRun(
        `UPDATE customer_sessions SET last_activity = DATETIME('now', 'localtime') WHERE id = ?`,
        [customerSession.id]
      );

      let userId;
      if (!name) {
        let existingGuest = customerSession.user_id
          ? await dbGet(`SELECT id, name FROM users WHERE id = ?`, [customerSession.user_id])
          : null;

        if (!existingGuest) {
          existingGuest = await dbGet(
            `SELECT u.id, u.name FROM orders o
             JOIN users u ON u.id = o.user_id
             WHERE o.customer_session_id = ? ORDER BY o.id DESC LIMIT 1`,
            [customerSession.id]
          );
        }

        if (existingGuest) {
          userId = existingGuest.id;
          name = existingGuest.name;
        } else {
          name = 'Guest_' + Math.floor(1000 + Math.random() * 9000);
        }
      }

      if (!userId) {
        const userResult = await dbRun(
          `INSERT INTO users (name, mobile) VALUES (?, ?)`,
          [name, mobile]
        );
        userId = userResult.lastID;
      }

      await dbRun(
        `UPDATE customer_sessions SET user_id = ? WHERE id = ?`,
        [userId, customerSession.id]
      );

      const orderResult = await dbRun(
        `INSERT INTO orders (user_id, customer_session_id) VALUES (?, ?)`,
        [userId, customerSession.id]
      );
      const orderId = orderResult.lastID;

      for (const item of items) {
        await dbRun(
          `INSERT INTO order_items (order_id, item_id, quantity, size_id, unit_price, product_name) VALUES (?, ?, ?, ?, ?, ?)`,
          [orderId, item.id, item.quantity, item.sizeId || null, item.price || 0, item.name || null]
        );
      }

      return res.json({
        data: { orderId }, message: 'Order created successfully',
        status: 'success', statusCode: 200
      });

    } catch (err) {
      console.error('Order creation error:', err.message);
      return res.status(500).json({
        error: { code: err.code, message: err.message },
        message: 'Order insert error',
        status: 'error', statusCode: 500
      });
    }


  });

  router.put('/:orderId', (req, res) => {
      const { orderId } = req.params;
      const { status, payment_status } = req.body;

      if (!status || !payment_status) {
          return res.status(400).json({ error: 'Missing status or payment_status', message: 'Missing status or payment_status', status: 'error', statusCode: 400 });
      }

      const query = `UPDATE orders SET status = ?, payment_status = ? WHERE id = ?;`;
      db.run(query, [status, payment_status, orderId], function (err) {
        if (err) {
            console.error('Error updating order:', err.message);
            return res.status(500).json({ status: 'error', message: 'Database update failed' });
        }

        if (this.changes === 0) {
            return res.status(404).json({ status: 'error', message: 'Order not found' });
        }

        if (io && io.emit) { io.emit('order_update', { orderId, status, payment_status }); }
        return res.json({
          data: { orderId, status, payment_status },
          message: `Order ${orderId} updated successfully.`,
          status: 'success',
          statusCode: 200
        });
      });
  });

  router.put('/:orderId/cancel', (req, res) => {
    const { orderId } = req.params;
    const query = `
      UPDATE orders
      SET status = 'cancelled'
      WHERE id = ?
        AND status = 'confirmed'
        AND EXISTS (
          SELECT 1 FROM order_items WHERE order_id = orders.id
        )
        AND NOT EXISTS (
          SELECT 1 FROM order_items
          WHERE order_id = orders.id AND kitchen_status <> 'queued'
        )
    `;

    db.run(query, [orderId], function (err) {
      if (err) {
        console.error('Error cancelling order:', err.message);
        return res.status(500).json({
          status: 'error',
          message: 'Database update failed',
          statusCode: 500
        });
      }

      if (this.changes === 0) {
        return db.get('SELECT id FROM orders WHERE id = ?', [orderId], (lookupErr, order) => {
          if (lookupErr) {
            console.error('Error checking order for cancellation:', lookupErr.message);
            return res.status(500).json({
              status: 'error',
              message: 'Database lookup failed',
              statusCode: 500
            });
          }

          if (!order) {
            return res.status(404).json({
              status: 'error',
              message: 'Order not found',
              statusCode: 404
            });
          }

          return res.status(409).json({
            status: 'error',
            message: 'Only queued orders can be cancelled',
            statusCode: 409
          });
        });
      }

      if (io && io.emit) { io.emit('order_update', { orderId, status: 'cancelled' }); }
      return res.json({
        data: { orderId, status: 'cancelled' },
        message: `Order ${orderId} cancelled successfully.`,
        status: 'success',
        statusCode: 200
      });
    });
  });

  router.put('/:orderId/item/status', (req, res) => {
    const { orderId } = req.params;
    const { kitchen_status } = req.body;

    const validStatuses = ['queued', 'preparing', 'ready', 'served'];
    if (!validStatuses.includes(kitchen_status)) {
      return res.status(400).json({ error:`${err.message}`, message: 'Invalid kitchen_status value', status: 'error', statusCode: 400 });
    }

    const updateItemsQuery = `UPDATE order_items SET kitchen_status = ? WHERE order_id = ?`;

    db.run(updateItemsQuery, [kitchen_status, orderId], function (err) {
      if (err) {
        console.error('DB error (order_items):', err.message);
        return res.status(500).json({ error:`${err.message}`, message: 'Failed to update kitchen_status', status: 'error', statusCode: 500 });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error:`${err.message}`, message: 'No order_items found for the given order_id', status: 'error', statusCode: 404 });
      }

      let newOrderStatus;
      switch (kitchen_status) {
        case 'preparing':
          newOrderStatus = 'preparing';
          break;
        case 'ready':
          newOrderStatus = 'ready';
          break;
        case 'served':
          newOrderStatus = 'served';
          break;
        default:
          newOrderStatus = 'confirmed';
      }

      const updateOrderQuery = `UPDATE orders SET status = ? WHERE id = ?`;

      db.run(updateOrderQuery, [newOrderStatus, orderId], function (orderErr) {
        if (orderErr) {
          console.error('DB error (orders):', orderErr.message);
          return res.status(500).json({ 
            error:`DB error (orders): ${orderErr.message}`, message: 'Kitchen status updated, but failed to update order status',
            status: 'error', statusCode: 500
          });
        }

        const data = { order_id: orderId, kitchen_status, order_status: newOrderStatus };

        if (io && io.emit) { io.emit('order_update', data); }

        return res.status(200).json({ data: data, message: 'Kitchen and order status updated successfully', status: 'success', statusCode: 200 });
      });
    });
  });
  
return router;
};


// SELECT
//     u.id AS userId,
// 	u.name,
//     json_group_array(
//         json_object(
//             'order_id', o.id,
//             'order_status', o.status,
//             'items', (
//                 SELECT json_group_array(
//                     json_object(
//                         'id', oi.item_id,
//                         'item_name', COALESCE(oi.product_name, mi.name),
//                         'item_size', s.size,
//                         'quantity', oi.quantity,
//                         'item_price', COALESCE(oi.unit_price, mi.price)
//                     )
//                 )
//                 FROM order_items oi
//                 LEFT JOIN menu_items mi ON mi.id = oi.item_id
//                 LEFT JOIN item_sizes s ON s.id = oi.size_id
//                 WHERE oi.order_id = o.id
//             )
//         )
//     ) AS orders
// FROM users u
// INNER JOIN orders o ON o.user_id = u.id
// WHERE o.customer_session_id = 2
// GROUP BY u.id;




  
// Your order history calculation should then use the following SQL query to calculate the total amount for each order:
// SELECT
//     o.id AS order_id,
//     o.status,
//     o.payment_status,
//     o.created_at,
//     SUM(oi.quantity * oi.unit_price) AS total_amount
// FROM orders o
// LEFT JOIN order_items oi ON oi.order_id = o.id
// WHERE o.customer_session_id = ?
// GROUP BY o.id
// ORDER BY o.created_at DESC;


// Retrieve all orders for a specific customer session
//   SELECT
//     o.id AS order_id,
//     o.status,
//     o.payment_status,
//     o.created_at,
//     SUM(oi.quantity * mi.price) AS total_amount
// FROM orders o
// LEFT JOIN order_items oi
//     ON oi.order_id = o.id
// LEFT JOIN menu_items mi
//     ON mi.id = oi.item_id
// WHERE o.customer_session_id = ?
// GROUP BY o.id
// ORDER BY o.created_at DESC;


  // router.put('/:orderId/item/:itemId/status', (req, res) => {
  //   const { orderId, itemId } = req.params;
  //   const { kitchen_status } = req.body;
  //   if (!['queued', 'preparing', 'ready', 'served'].includes(kitchen_status)) {
  //     return res.status(400).json({ error: 'Invalid kitchen_status value' });
  //   }
  //   const query = `UPDATE order_items SET kitchen_status = ? WHERE order_id = ? AND id = ?`;
  //   db.run(query, [kitchen_status, orderId, itemId], function (err) {
  //     if (err) {
  //       console.error('DB error:', err);
  //       return res.status(500).json({ error: 'Failed to update kitchen_status' });
  //     }
  //     if (this.changes === 0) {
  //       return res.status(404).json({ error: 'Order item not found' });
  //     }
  //     const data = { order_id: orderId, item_id: itemId, kitchen_status };
  //     io.emit('order_update', data);
  //     return res.json({ status: 'success', message: 'Kitchen status updated', data, statusCode: 200 });

  //   });
  // });





// router.post('/:orderId', (req, res) => {
//   console.log(req.params, req.body);
//   res.json({ status: 'success', data: 'test', statusCode: 200 });
// });

// router.post('/:orderId/confirm', (req, res) => {
//   const { orderId } = req.params;
//   db.run(`UPDATE orders SET status = 'paid' WHERE id = ?`, [orderId], function (err) {
//     if (err) return res.status(500).json({ error: 'Payment confirmation failed' });
//     res.json({ message: 'Payment confirmed' });
//   });
// });
