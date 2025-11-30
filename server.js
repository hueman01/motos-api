const express = require('express');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3001;
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017/Motos';

app.use(express.json({ limit: '10mb' }));
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

async function start() {
  try {
    await mongoose.connect(MONGO_URL, { 
      autoIndex: true,
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[db] Conectado a ${MONGO_URL}`);
  } catch (err) {
    console.error('[db] Error de conexion', err.message);
    process.exit(1);
  }
}

const motoSchema = new mongoose.Schema({
  patente: { type: String, required: true, trim: true, uppercase: true, unique: true },
  marca: { type: String, required: true, trim: true },
  modelo: { type: String, required: true, trim: true },
  color: { type: String, trim: true },
  anio: { type: Number, required: true },
  cilindraje: { type: Number },
  numeroChasis: { type: String, trim: true },
  numeroMotor: { type: String, trim: true },
  combustible: { type: String, trim: true },
  transmision: { type: String, trim: true },
  kilometraje: { type: Number },
  estado: { type: String, required: true, trim: true },
  imagenLink: { type: String, trim: true },
  imagenes: [
    {
      nombre: { type: String, trim: true },
      url: { type: String, trim: true },
      meta: { type: Object },
    },
  ],
  descripcion: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false, collection: 'moto' });

const Moto = mongoose.model('Moto', motoSchema);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/motos', async (req, res) => {
  try {
    const {
      patente,
      marca,
      modelo,
      color,
      estado,
      anio,
      cilindraje,
      numeroChasis,
      numeroMotor,
      combustible,
      transmision,
      kilometraje,
      imagenLink,
      imagenes,
      descripcion,
    } = req.body;

    if (!patente || !marca || !estado || !modelo || !anio) {
      return res.status(400).json({ message: 'patente, marca, modelo, anio y estado son obligatorios' });
    }

    const moto = new Moto({
      patente,
      marca,
      modelo,
      color,
      estado,
      anio,
      cilindraje,
      numeroChasis,
      numeroMotor,
      combustible,
      transmision,
      kilometraje,
      imagenLink,
      imagenes: Array.isArray(imagenes) ? imagenes : [],
      descripcion,
    });

    const saved = await moto.save();
    return res.status(201).json(saved);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'La patente ya existe' });
    }
    console.error('Error creando moto', err);
    return res.status(500).json({ message: 'Error interno' });
  }
});

app.get('/motos', async (req, res) => {
  try {
    const page = Number.parseInt(req.query.page || '1', 10);
    const limit = Number.parseInt(req.query.limit || '10', 10);
    const skip = (Math.max(page, 1) - 1) * Math.max(limit, 1);

    const filters = {};
    if (req.query.patente) filters.patente = req.query.patente.toUpperCase();
    if (req.query.marca) filters.marca = new RegExp(req.query.marca, 'i');
    if (req.query.estado) filters.estado = req.query.estado;

    const [total, motos] = await Promise.all([
      Moto.countDocuments(filters),
      Moto.find(filters).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ]);

    return res.json({
      data: motos,
      page: Math.max(page, 1),
      limit: Math.max(limit, 1),
      total,
      totalPages: Math.ceil(total / Math.max(limit, 1)),
    });
  } catch (err) {
    console.error('Error listando motos', err);
    return res.status(500).json({ message: 'Error interno' });
  }
});

app.get('/motos/:id', async (req, res) => {
  try {
    const moto = await Moto.findById(req.params.id);
    if (!moto) return res.status(404).json({ message: 'Moto no encontrada' });
    return res.json(moto);
  } catch (err) {
    console.error('Error consultando moto', err);
    return res.status(500).json({ message: 'Error interno' });
  }
});

start();

app.listen(PORT, () => {
  console.log(`[api] Servidor escuchando en http://localhost:${PORT}`);
});
