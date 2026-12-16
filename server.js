const express = require('express');
const multer = require('multer');
const path = require('path');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Configuración de almacenamiento con Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (file.fieldname === 'audio') {
            cb(null, 'uploads/audio/');
        } else if (file.fieldname === 'cover') {
            cb(null, 'uploads/covers/');
        }
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage });

// --- ENDPOINTS DE CANCIONES ---

// Obtener todas las canciones
app.get('/api/songs', (req, res) => {
    db.all('SELECT * FROM songs ORDER BY created_at DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Subir nueva canción + portada
app.post('/api/songs', upload.fields([{ name: 'audio', maxCount: 1 }, { name: 'cover', maxCount: 1 }]), (req, res) => {
    const { title, artist, album } = req.body;
    const audioFile = req.files['audio'] ? req.files['audio'][0] : null;
    const coverFile = req.files['cover'] ? req.files['cover'][0] : null;

    if (!audioFile || !title || !artist) {
        return res.status(400).json({ error: 'Faltan campos obligatorios (título, artista o audio).' });
    }

    const audioPath = `/uploads/audio/${audioFile.filename}`;
    const coverPath = coverFile ? `/uploads/covers/${coverFile.filename}` : 'https://placehold.co/300x300/181818/1db954?text=Music';

    db.run(
        'INSERT INTO songs (title, artist, album, audio_path, cover_path) VALUES (?, ?, ?, ?, ?)',
        [title, artist, album || 'Single', audioPath, coverPath],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, title, artist, album, audio_path: audioPath, cover_path: coverPath });
        }
    );
});

// --- ENDPOINTS DE PLAYLISTS ---

// Obtener todas las playlists
app.get('/api/playlists', (req, res) => {
    db.all('SELECT * FROM playlists ORDER BY created_at DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Crear una playlist
app.post('/api/playlists', (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'El nombre es obligatorio.' });

    db.run('INSERT INTO playlists (name) VALUES (?)', [name], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({ id: this.lastID, name });
    });
});

// Obtener canciones de una playlist
app.get('/api/playlists/:id/songs', (req, res) => {
    const sql = `
        SELECT s.* FROM songs s
        INNER JOIN playlist_songs ps ON s.id = ps.song_id
        WHERE ps.playlist_id = ?
    `;
    db.all(sql, [req.params.id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Agregar canción a una playlist
app.post('/api/playlists/:id/songs', (req, res) => {
    const { song_id } = req.body;
    db.run(
        'INSERT OR IGNORE INTO playlist_songs (playlist_id, song_id) VALUES (?, ?)',
        [req.params.id, song_id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ message: 'Canción agregada a la playlist' });
        }
    );
});

app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
