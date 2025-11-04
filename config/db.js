const mongoose = require('mongoose');

mongoose.connect('mongodb://localhost:27017/software_nomina')
  .then(() => console.log('✅ Conectado a MongoDB (software_nomina)'))
  .catch(err => console.error('❌ Error al conectar con MongoDB:', err));

module.exports = mongoose;
