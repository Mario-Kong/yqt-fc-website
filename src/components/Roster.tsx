import { useState } from 'react';
import type { Player } from '../lib/content';
export default function Roster({ players }: { players: Player[] }) {
  const [query, setQuery] = useState('');
  const filtered = players.filter((player) =>
    `${player.name} ${player.english} ${player.number}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div>
      <div className="roster-tools">
        <label>
          <span className="sr-only">搜索队员姓名或球衣号码</span>
          <input
            type="search"
            placeholder="搜索队员姓名或球衣号码…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <p aria-live="polite">
          {query ? `找到 ${filtered.length} 位队友` : `${players.length} 位队友，一份共同的热爱`}
        </p>
      </div>
      <div className="roster-grid">
        {filtered.map((player) => {
          const contents = (
            <>
              {player.image ? (
                <img
                  className="portrait"
                  src={player.image}
                  alt={player.name}
                  loading="lazy"
                  width="400"
                  height="480"
                />
              ) : (
                <div className="portrait-placeholder" aria-hidden="true">
                  {player.name.slice(0, 1)}
                </div>
              )}
              <span
                className="player-number"
                aria-label={player.number ? `球衣号码 ${player.number}` : '一起踢队员'}
              >
                {player.number ? player.number.padStart(2, '0') : 'FC'}
              </span>
              <div className="player-info">
                <h3>{player.name}</h3>
                <p>{player.english || 'YQT FOOTBALL CAMP'}</p>
                {player.url && (
                  <span className="player-arrow" aria-hidden="true">
                    ↗
                  </span>
                )}
              </div>
            </>
          );
          return player.url ? (
            <a
              className="player-card"
              id={`player-${player.id}`}
              key={player.id}
              href={player.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`${player.name}的社交主页，在新窗口打开`}
            >
              {contents}
            </a>
          ) : (
            <article className="player-card static" id={`player-${player.id}`} key={player.id}>
              {contents}
            </article>
          );
        })}
      </div>
      {filtered.length === 0 && (
        <div className="empty-state">
          <h3>还没找到这位队友。</h3>
          <p>试试姓名、英文名或球衣号码。</p>
          <button className="btn dark" style={{ marginTop: 20 }} onClick={() => setQuery('')}>
            显示全部队员
          </button>
        </div>
      )}
    </div>
  );
}
