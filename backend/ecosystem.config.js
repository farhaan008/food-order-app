module.exports = {
  apps: [{
    name: 'food-order-backend',
    script: './server.js',
    autorestart: true,
    restart_delay: 1000
  }]
};
