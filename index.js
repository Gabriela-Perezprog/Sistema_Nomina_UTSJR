/**
 * Sistema de Nómina conectado a MongoDB Compass
 * Autor: Luis Arturo Reséndiz Aranda
 * Tecnología: Node.js + Express + EJS + Mongoose + PDFKit
 */

const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const PDFDocument = require('pdfkit');

// Conexión a MongoDB y modelo
require('./config/db');
const Empleado = require('./models/empleadoModel');

const app = express();
app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({ secret: 'nomina_key', resave: false, saveUninitialized: true }));

// -------------------------
// Usuarios del sistema
// -------------------------
const usuarios = {
  admin: { password: '1234', rol: 'administrador' },
  empleado: { password: 'abcd', rol: 'empleado' }
};

// -------------------------
// Función para cálculo ISR / IMSS / Neto
// -------------------------
function calcularNomina(salarioBase) {
  const imss = 'IMSS-' + Math.floor(1000000 + Math.random() * 9000000);
  const isr = salarioBase * 0.16;
  const neto = salarioBase - isr;
  return { isr, imss, neto };
}

// -------------------------
// Login
// -------------------------
app.get('/', (req, res) => res.render('login', { error: null }));

app.post('/login', (req, res) => {
  const { usuario, password } = req.body;
  if (usuarios[usuario] && usuarios[usuario].password === password) {
    req.session.usuario = usuario;
    req.session.rol = usuarios[usuario].rol;
    return req.session.rol === 'administrador' ? res.redirect('/admin') : res.redirect('/empleado');
  }
  res.render('login', { error: 'Usuario o contraseña incorrectos' });
});

// -------------------------
// Menús
// -------------------------
app.get('/admin', (req, res) => {
  if (req.session.rol !== 'administrador') return res.redirect('/');
  res.render('admin');
});

app.get('/empleado', (req, res) => {
  if (req.session.rol !== 'empleado') return res.redirect('/');
  res.render('empleado');
});

// -------------------------
// Registrar empleado (CREATE)
// -------------------------
app.get('/registro', (req, res) => {
  if (req.session.rol !== 'administrador') return res.redirect('/');
  res.render('registro');
});

app.post('/registro', async (req, res) => {
  try {
    const { nombre, puesto, salario, departamento } = req.body;
    const salarioBase = parseFloat(salario);
    const { isr, imss, neto } = calcularNomina(salarioBase);

    const nuevo = new Empleado({ nombre, puesto, departamento, salarioBase, isr, imss, neto });
    await nuevo.save();
    res.redirect('/reporte');
  } catch (error) {
    console.error('Error al registrar:', error);
    res.send('Error al registrar empleado.');
  }
});

// -------------------------
// Reporte general (READ)
// -------------------------
app.get('/reporte', async (req, res) => {
  if (!req.session.usuario) return res.redirect('/');
  const empleados = await Empleado.find();
  res.render('reporte', { empleados, rol: req.session.rol });
});

// -------------------------
// Buscar empleado (SEARCH)
// -------------------------
app.get('/buscar', async (req, res) => {
  if (req.session.rol !== 'administrador') return res.redirect('/');
  const query = req.query.nombre ? req.query.nombre.toLowerCase().trim() : '';

  let resultados = [];
  if (query) {
    resultados = await Empleado.find({
      nombre: { $regex: query, $options: 'i' } // Búsqueda parcial, sin distinción de mayúsculas
    });
  }

  res.render('buscar', { resultados, query });
});

// -------------------------
// Editar empleado (UPDATE)
// -------------------------
app.get('/editar/:id', async (req, res) => {
  if (req.session.rol !== 'administrador') return res.redirect('/');
  const empleado = await Empleado.findById(req.params.id);
  res.render('editar', { empleado });
});

app.post('/editar/:id', async (req, res) => {
  try {
    const { nombre, puesto, salario, departamento } = req.body;
    await Empleado.findByIdAndUpdate(req.params.id, {
      nombre,
      puesto,
      salarioBase: parseFloat(salario),
      departamento
    });
    res.redirect('/reporte');
  } catch (err) {
    console.error('Error al editar:', err);
    res.send('Error al actualizar empleado.');
  }
});

// -------------------------
// Eliminar empleado (DELETE)
// -------------------------
app.get('/eliminar/:id', async (req, res) => {
  if (req.session.rol !== 'administrador') return res.redirect('/');
  await Empleado.findByIdAndDelete(req.params.id);
  res.redirect('/reporte');
});

// -------------------------
// Generar PDF (Recibo)
// -------------------------
app.get('/recibo/:id', async (req, res) => {
  const emp = await Empleado.findById(req.params.id);
  if (!emp) return res.send('Empleado no encontrado');

  const doc = new PDFDocument();
  res.setHeader('Content-Disposition', `attachment; filename="${emp.nombre}_recibo.pdf"`);
  res.setHeader('Content-Type', 'application/pdf');
  doc.pipe(res);

  doc.fontSize(18).text('Recibo de Nómina', { align: 'center' });
  doc.moveDown();
  doc.fontSize(14).text(`Empleado: ${emp.nombre}`);
  doc.text(`Puesto: ${emp.puesto}`);
  doc.text(`Departamento: ${emp.departamento}`);
  doc.text(`Salario Base: $${emp.salarioBase}`);
  doc.text(`ISR: $${emp.isr.toFixed(2)}`);
  doc.text(`IMSS: ${emp.imss}`);
  doc.text(`Neto: $${emp.neto.toFixed(2)}`);
  doc.end();
});

// -------------------------
// Logout
// -------------------------
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

// -------------------------
// Servidor
// -------------------------
app.listen(4000, () => console.log('🚀 Servidor ejecutándose en http://localhost:4000'));
