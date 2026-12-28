const os = require('os');
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const http = require('http');
const app = express();
app.use(cors());
app.use(bodyParser.json());

const server = http.createServer(app);
const socketIO = require('socket.io');
const socket = require('./socket');
const io = socketIO(server, { cors: { origin: '*' } });
socket.init(io);

const menuRoutes = require('./routes/menu');
const orderRoutes = require('./routes/order');
const orderKitchenDashboardRoutes = require('./routes/kitchen-dashboard')


app.use('/api/menu', menuRoutes);
app.use('/api/order', orderRoutes(io));
app.use('/api/kitchen-dashboard', orderKitchenDashboardRoutes);

const paymentRoutes = require('./routes/payment');
const generateQr = require('./routes/generate-qr');

app.use('/api/payment-link', paymentRoutes);
app.use('/api/generate-qr', generateQr);
app.get("/", (req, res) => {
  res.send("Deployed version v2 🚀");
});

app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    statusCode: 404,
    message: 'Not Found'
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error('Request error:', error);
  const statusCode = Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 600
    ? error.statusCode
    : Number.isInteger(error.status) && error.status >= 400 && error.status < 600
      ? error.status
      : 500;

  res.status(statusCode).json({
    status: 'error',
    statusCode,
    message: statusCode >= 500 ? 'Internal server error' : error.message
  });
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception; exiting for process-manager restart:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection; exiting for process-manager restart:', reason);
  process.exit(1);
});

// process.env.PORT ||
const PORT =  3000; 

server.listen(PORT, '0.0.0.0', () => {
  const networkInterfaces = os.networkInterfaces();

  console.log(`Server running on port ${PORT}`);
  console.log(`Local URL: http://localhost:${PORT}`);

  Object.keys(networkInterfaces).forEach((interfaceName) => {
    networkInterfaces[interfaceName].forEach((network) => {
      if (network.family === 'IPv4' && !network.internal) {
        console.log(`Network URL (${interfaceName}): http://${network.address}:${PORT}`);
      }
    });
  });
});

