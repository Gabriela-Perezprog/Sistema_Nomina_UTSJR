const mongoose = require('mongoose');

const empleadoSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  puesto: { type: String, required: true },
  departamento: { type: String, required: true },
  salarioBase: { type: Number, required: true },
  isr: Number,
  imss: String,
  neto: Number
});

module.exports = mongoose.model('Empleado', empleadoSchema);
