import { useState } from 'react'
import CharacterPreview from './CharacterPreview'
import { getCharacterById } from '../lib/characters'

// Layar sambutan sebelum peta 3D. Ditampilkan App.jsx begitu citizen sudah
// punya karakter (character_id terisi) -- baik itu abis milih karakter buat
// pertama kali, atau warga lama yang balik lagi lewat tab "Beranda".
//
// Isinya sengaja diringkas jadi cuma logo + sapaan + preview full-body
// karakter yang bisa diputar (geser kiri/kanan). Navigasi ke peta/rumah
// udah ditangani bottom nav & tab Profil, jadi gak perlu diduplikasi di sini.
//
// CATATAN: logo diambil dari /logo.png (folder public), BUKAN di-import dari
// src/assets. Import bikin build Vite gagal total kalau filenya gak ada di
// repo; dengan cara ini kalau logo belum keupload cuma tampil badge "RP".
export default function Landing({
  citizen,
  phase,
  statusLabel,
  residenceLabel,
  residenceSub,
  activeMap,
  onExplore,
  onOpenSettings,
}) {
  const character = getCharacterById(citizen?.character_id)
  const name = citizen?.display_name || citizen?.username || 'Warga'
  const [logoOk, setLogoOk] = useState(true)
  const avatarInitials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')

  return (
    <div className="landing">
      <div className="landing-topbar">
        {logoOk ? (
          <img
            src="/logo.png"
            alt="RP Town"
            className="landing-logo"
            onError={() => setLogoOk(false)}
          />
        ) : (
          <div className="landing-logo landing-logo-fallback">RP</div>
        )}
        <div className="landing-topbar-text">
          <p className="landing-greeting">Halo, {name} 👋</p>
          <div className="landing-phase">
            <span className="phase-dot" style={{ background: phase.dot, boxShadow: `0 0 10px 2px ${phase.dot}` }} />
            <span>{phase.label}</span>
          </div>
        </div>

        {/* ==== Elemen khusus LANDSCAPE (ls-only: disembunyikan di portrait,
            lihat landscape.css). Isinya data asli yang sama, bukan fitur baru. ==== */}
        <div className="ls-only ls-topbar-title">
          <p className="ls-topbar-name">RP Town</p>
          <p className="ls-topbar-phase">{phase.label}</p>
        </div>
        <div className="ls-only ls-player-chip">
          <span className="ls-player-avatar">
            {citizen?.avatar_url ? <img src={citizen.avatar_url} alt="" /> : avatarInitials}
          </span>
          <span className="ls-player-chip-text">
            <span className="ls-player-chip-name">{name}</span>
            <span className="ls-player-chip-online">
              <span className="profile-online-dot" /> online
            </span>
          </span>
        </div>
        <button
          type="button"
          className="ls-only ls-topbar-gear"
          aria-label="Pengaturan"
          onClick={onOpenSettings}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M12 3.5l1 2.2 2.4-.6.8 2.3 2.3.8-.6 2.4 2.2 1-2.2 1 .6 2.4-2.3.8-.8 2.3-2.4-.6-1 2.2-1-2.2-2.4.6-.8-2.3-2.3-.8.6-2.4-2.2-1 2.2-1-.6-2.4 2.3-.8.8-2.3 2.4.6 1-2.2z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="landing-hero">
        {character ? (
          <CharacterPreview
            modelUrl={character.modelUrl}
            spin={false}
            draggable
            className="landing-hero-canvas"
          />
        ) : (
          <div className="landing-hero-placeholder">🏮</div>
        )}
        {character && <p className="landing-hero-hint">↔ Geser buat muter karakter</p>}
        {/* Podium bercahaya di bawah karakter -- khusus landscape */}
        <div className="ls-only ls-podium" aria-hidden="true" />
      </div>

      {/* ==== Panel INFO KARAKTER khusus landscape. Semua barisnya data asli:
          username/status/tempat tinggal dari citizen & rumahnya, lokasi
          terakhir = peta aktif, tombolnya handler Jelajahi yang sama. ==== */}
      <aside className="ls-only ls-info-panel">
        <h2 className="ls-info-title">INFO KARAKTER</h2>
        {citizen?.username && (
          <div className="ls-info-row">
            <p className="ls-info-label">Username</p>
            <p className="ls-info-value">@{citizen.username}</p>
          </div>
        )}
        <div className="ls-info-row">
          <p className="ls-info-label">Status</p>
          <p className="ls-info-value">{statusLabel} | Online</p>
        </div>
        <div className="ls-info-row">
          <p className="ls-info-label">Tempat Tinggal</p>
          <p className="ls-info-value">{residenceLabel}</p>
          {residenceSub && <p className="ls-info-sub">{residenceSub}</p>}
        </div>
        <div className="ls-info-row">
          <p className="ls-info-label">Lokasi Terakhir</p>
          <p className="ls-info-value">{activeMap?.name}</p>
        </div>
        <div className="ls-info-map">
          {activeMap?.preview2d && <img src={activeMap.preview2d} alt="" />}
          <span className="ls-info-map-label">
            Peta:
            <strong>{activeMap?.name}</strong>
          </span>
        </div>
        <button type="button" className="ls-info-cta" onClick={onExplore}>
          <span aria-hidden="true">▶</span> MASUK KOTA / JELAJAHI <span aria-hidden="true">→</span>
        </button>
      </aside>
    </div>
  )
}
