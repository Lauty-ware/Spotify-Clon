let currentQueue = [];
let currentIndex = -1;
let playlists = [];

const audio = document.getElementById('audio-element');
const btnPlay = document.getElementById('btn-play');
const seekBar = document.getElementById('seek-bar');

// Inicialización
async function init() {
    await loadPlaylists();
    await loadAllSongs();
}

async function loadAllSongs() {
    document.getElementById('view-title').textContent = 'Todas las canciones';
    const res = await fetch('/api/songs');
    const songs = await res.json();
    renderSongs(songs);
}

async function loadPlaylists() {
    const res = await fetch('/api/playlists');
    playlists = await res.json();
    const list = document.getElementById('playlist-list');
    list.innerHTML = '';

    playlists.forEach(pl => {
        const li = document.createElement('li');
        li.textContent = pl.name;
        li.onclick = () => loadPlaylistSongs(pl);
        list.appendChild(li);
    });
}

async function loadPlaylistSongs(playlist) {
    document.getElementById('view-title').textContent = `Playlist: ${playlist.name}`;
    const res = await fetch(`/api/playlists/${playlist.id}/songs`);
    const songs = await res.json();
    renderSongs(songs);
}

function renderSongs(songs) {
    const grid = document.getElementById('songs-grid');
    grid.innerHTML = '';

    songs.forEach((song, index) => {
        const card = document.createElement('div');
        card.className = 'song-card';
        card.innerHTML = `
            <img src="${song.cover_path}" alt="${song.title}">
            <h4>${song.title}</h4>
            <p>${song.artist}</p>
            <button class="add-pl-btn" data-id="${song.id}">+ Playlist</button>
        `;
        
        card.onclick = (e) => {
            if (e.target.classList.contains('add-pl-btn')) {
                promptAddToPlaylist(song.id);
                return;
            }
            currentQueue = songs;
            playSong(index);
        };
        grid.appendChild(card);
    });
}

function playSong(index) {
    if (index < 0 || index >= currentQueue.length) return;
    currentIndex = index;
    const song = currentQueue[currentIndex];

    audio.src = song.audio_path;
    audio.play();
    btnPlay.textContent = '⏸';

    document.getElementById('player-cover').src = song.cover_path;
    document.getElementById('player-title').textContent = song.title;
    document.getElementById('player-artist').textContent = song.artist;

    // Integración con controles multimedia del sistema operativo
    if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: song.title,
            artist: song.artist,
            album: song.album,
            artwork: [{ src: song.cover_path, sizes: '512x512', type: 'image/png' }]
        });
    }
}

// Controles del reproductor
btnPlay.onclick = () => {
    if (audio.paused) {
        audio.play();
        btnPlay.textContent = '⏸';
    } else {
        audio.pause();
        btnPlay.textContent = '▶';
    }
};

document.getElementById('btn-next').onclick = () => playSong((currentIndex + 1) % currentQueue.length);
document.getElementById('btn-prev').onclick = () => playSong((currentIndex - 1 + currentQueue.length) % currentQueue.length);
audio.onended = () => playSong((currentIndex + 1) % currentQueue.length);

audio.ontimeupdate = () => {
    if (audio.duration) {
        seekBar.value = (audio.currentTime / audio.duration) * 100;
    }
};

seekBar.oninput = () => {
    if (audio.duration) {
        audio.currentTime = (seekBar.value / 100) * audio.duration;
    }
};

// Subida de canciones
const modal = document.getElementById('upload-modal');
document.getElementById('btn-open-upload').onclick = () => modal.showModal();
document.getElementById('btn-close-modal').onclick = () => modal.close();
document.getElementById('btn-all-songs').onclick = loadAllSongs;

document.getElementById('upload-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    await fetch('/api/songs', { method: 'POST', body: formData });
    e.target.reset();
    modal.close();
    loadAllSongs();
};

// Playlists
document.getElementById('btn-new-playlist').onclick = async () => {
    const name = prompt('Nombre de la nueva playlist:');
    if (!name) return;
    await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
    });
    loadPlaylists();
};

async function promptAddToPlaylist(songId) {
    if (playlists.length === 0) return alert('Creá primero una playlist.');
    const names = playlists.map((p, i) => `${i + 1}. ${p.name}`).join('\n');
    const choice = prompt(`Elegí el número de playlist:\n${names}`);
    const selected = playlists[parseInt(choice) - 1];
    
    if (selected) {
        await fetch(`/api/playlists/${selected.id}/songs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ song_id: songId })
        });
        alert(`Agregada a ${selected.name}`);
    }
}

init();
